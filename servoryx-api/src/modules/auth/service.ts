import { createHash, randomBytes, randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { Types, type ClientSession, type Connection } from 'mongoose';
import { z } from 'zod';
import type { Environment } from '../../configs/environment';
import { AppError } from '../../shared/errors';
import { toUtcDate } from '../../shared/contracts';
import {
  inTransaction,
  type Models,
  type Records,
} from '../../shared/persistence/models';
import { sessionRetentionMs } from '../infrastructure/schemas';
import { mediaAccess } from '../media/access';
import {
  type AccountDto,
  type Audience,
  changePasswordInput,
  loginInput,
  registerInput,
  refreshInput,
  roleAudience,
} from './contracts';
import { hashPassword, verifyPassword } from './password';

type Account = Records['accounts'] & { _id: Types.ObjectId };
type Device = Pick<z.infer<typeof refreshInput>, 'audience' | 'installationId'>;
const badCredentials = () =>
  new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
const invalidSession = () =>
  new AppError(401, 'SESSION_INVALID', 'Sign in to continue.');
const blocked = () =>
  new AppError(403, 'ACCOUNT_BLOCKED', 'This account is blocked.');
const wrongAudience = () =>
  new AppError(403, 'AUDIENCE_MISMATCH', 'Use the app for your account type.');
const digest = (value: string) =>
  createHash('sha256').update(value).digest('hex');
const claimsShape = z.object({
  sub: z.string().regex(/^[a-f0-9]{24}$/),
  sid: z.string().regex(/^[a-f0-9]{24}$/),
  iat: z.number().int(),
  exp: z.number().int(),
});
export function accountDto(account: Account): AccountDto {
  return {
    id: String(account._id),
    name: account.name,
    email: account.normalizedEmail,
    role: account.role,
    createdAt: toUtcDate(account.createdAt),
    ...(account.photo && {
      photo: {
        assetId: account.photo.assetId,
        resourceType: account.photo.resourceType,
        visibility: account.photo.visibility,
      },
    }),
  };
}

export function createAuthService(
  connection: Connection,
  models: Models,
  config: Environment,
  sessionRevoked?: (familyId: string) => void,
) {
  const secret = config.AUTH_JWT_SECRET
    ? Buffer.from(config.AUTH_JWT_SECRET, 'hex')
    : randomBytes(32);
  const photos = mediaAccess(models);
  function issue(
    account: Account,
    familyId: Types.ObjectId,
    installationId: string,
    refreshToken: string,
    expiresAt: Date,
  ) {
    const iat = Math.floor(Date.now() / 1000);
    const exp = Math.min(
      iat + config.AUTH_ACCESS_TTL_SECONDS,
      Math.floor(expiresAt.getTime() / 1000),
    );
    return {
      account: accountDto(account),
      installationId,
      accessToken: jwt.sign({ sid: String(familyId), iat, exp }, secret, {
        algorithm: 'HS256',
        issuer: config.AUTH_JWT_ISSUER,
        audience: config.AUTH_JWT_AUDIENCE,
        subject: String(account._id),
      }),
      accessExpiresAt: toUtcDate(new Date(exp * 1000)),
      refreshToken,
      refreshExpiresAt: toUtcDate(expiresAt),
    };
  }

  async function newSession(
    account: Account,
    device: Device,
    familyId: Types.ObjectId,
    expiresAt: Date,
    session: ClientSession,
  ) {
    const refreshToken = randomBytes(32).toString('base64url');
    const row = await new models.authSessions({
      accountId: account._id,
      authVersion: account.authVersion,
      installationId: device.installationId,
      familyId,
      expiresAt,
      purgeAt: new Date(expiresAt.getTime() + sessionRetentionMs),
      tokenHash: digest(refreshToken),
    }).save({ session });
    return { row, refreshToken };
  }

  async function openSession(
    account: Account,
    device: Device,
    session: ClientSession,
  ) {
    if (account.status !== 'ACTIVE') throw blocked();
    if (roleAudience(account.role) !== device.audience) throw wrongAudience();
    const expiresAt = new Date(
      Date.now() + config.AUTH_REFRESH_TTL_SECONDS * 1000,
    );
    const familyId = new Types.ObjectId();
    const next = await newSession(
      account,
      device,
      familyId,
      expiresAt,
      session,
    );
    return issue(
      account,
      familyId,
      device.installationId,
      next.refreshToken,
      expiresAt,
    );
  }

  async function revokeSessions(
    accountId: Types.ObjectId,
    session: ClientSession,
    familyId?: Types.ObjectId,
  ) {
    // Use the same validated document saves as rotation. Conflicting writers retry
    // under MongoDB's transaction rules and see the latest active family member.
    const active = await models.authSessions
      .find({ accountId, status: 'ACTIVE', ...(familyId && { familyId }) })
      .session(session);
    for (const row of active) {
      row.status = 'REVOKED';
      row.revokedAt = new Date();
      await row.save({ session });
      const devices = await models.deviceRegistrations.find({ sessionId: row._id, revokedAt: { $exists: false } }).session(session);
      for (const device of devices) {
        device.revokedAt = row.revokedAt;
        await device.save({ session });
      }
    }
    return new Set(active.map(row => String(row.familyId)));
  }

  async function register(input: z.infer<typeof registerInput>) {
    if (roleAudience(input.role) !== input.audience) throw wrongAudience();
    const credentialHash = await hashPassword(input.password);
    return inTransaction(connection, async session => {
      const account = await new models.accounts({
        name: input.name,
        normalizedEmail: input.email,
        role: input.role,
        credentialHash,
      }).save({ session });
      return openSession(
        account,
        {
          audience: input.audience,
          installationId: input.installationId ?? randomUUID(),
        },
        session,
      );
    });
  }

  async function login(input: z.infer<typeof loginInput>) {
    const candidate = await models.accounts
      .findOne({ normalizedEmail: input.email })
      .select('+credentialHash');
    const matches = await verifyPassword(
      input.password,
      candidate?.credentialHash,
    );
    if (!candidate || !matches) throw badCredentials();
    return inTransaction(connection, async session => {
      const current = await models.accounts
        .findById(candidate._id)
        .select('+credentialHash')
        .session(session);
      if (!current || current.credentialHash !== candidate.credentialHash)
        throw badCredentials();
      return openSession(
        current,
        {
          audience: input.audience,
          installationId: input.installationId ?? randomUUID(),
        },
        session,
      );
    });
  }

  async function refresh(input: z.infer<typeof refreshInput>) {
    const result = await inTransaction(connection, async session => {
      const row = await models.authSessions
        .findOne({
          tokenHash: digest(input.refreshToken),
          installationId: input.installationId,
        })
        .session(session);
      if (!row || row.expiresAt.getTime() < Date.now() + 1000)
        throw invalidSession();
      const account = await models.accounts
        .findById(row.accountId)
        .session(session);
      if (!account) throw invalidSession();
      if (roleAudience(account.role) !== input.audience) throw wrongAudience();
      if (account.status !== 'ACTIVE') {
        await revokeSessions(row.accountId, session, row.familyId);
        return { error: blocked(), revokedFamily: String(row.familyId) };
      }
      if (row.authVersion !== account.authVersion) throw invalidSession();
      if (row.status === 'ROTATED' || row.replacedBySessionId) {
        await revokeSessions(row.accountId, session, row.familyId);
        return {
          revokedFamily: String(row.familyId),
          error: new AppError(
            401,
            'REFRESH_REPLAY',
            'This session ended. Sign in again.',
          ),
        };
      }
      if (row.status !== 'ACTIVE') throw invalidSession();
      const next = await newSession(
        account,
        input,
        row.familyId,
        row.expiresAt,
        session,
      );
      row.status = 'ROTATED';
      row.rotatedAt = new Date();
      row.replacedBySessionId = next.row._id;
      await row.save({ session });
      const devices = await models.deviceRegistrations.find({ sessionId: row._id, revokedAt: { $exists: false } }).session(session);
      for (const device of devices) {
        device.sessionId = next.row._id;
        await device.save({ session });
      }
      return {
        data: issue(
          account,
          row.familyId,
          row.installationId,
          next.refreshToken,
          row.expiresAt,
        ),
      };
    });
    // Throw after commit so replay/blocked-account revocation survives.
    if (result.error) {
      sessionRevoked?.(result.revokedFamily);
      throw result.error;
    }
    return result.data!;
  }

  async function logout(input: z.infer<typeof refreshInput>) {
    const family = await inTransaction(connection, async session => {
      const row = await models.authSessions
        .findOne({
          tokenHash: digest(input.refreshToken),
          installationId: input.installationId,
        })
        .session(session);
      if (!row || row.expiresAt <= new Date()) return;
      const account = await models.accounts
        .findById(row.accountId)
        .session(session);
      if (!account || roleAudience(account.role) !== input.audience) return;
      await revokeSessions(row.accountId, session, row.familyId);
      return String(row.familyId);
    });
    if (family) sessionRevoked?.(family);
  }

  async function authenticateSession(
    header?: string,
    session: ClientSession | null = null,
  ) {
    const match = header?.match(/^Bearer ([A-Za-z0-9_.-]+)$/i);
    if (!match?.[1]) throw invalidSession();
    let claims: z.infer<typeof claimsShape>;
    try {
      claims = claimsShape.parse(
        jwt.verify(match[1], secret, {
          algorithms: ['HS256'],
          issuer: config.AUTH_JWT_ISSUER,
          audience: config.AUTH_JWT_AUDIENCE,
          maxAge: config.AUTH_ACCESS_TTL_SECONDS,
        }),
      );
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError)
        throw new AppError(401, 'ACCESS_EXPIRED', 'Access token expired.');
      throw invalidSession();
    }
    const account = await models.accounts.findById(claims.sub).session(session);
    if (!account) throw invalidSession();
    if (account.status !== 'ACTIVE') throw blocked();
    const active = await models.authSessions.findOne({
      accountId: account._id,
      familyId: claims.sid,
      authVersion: account.authVersion,
      status: 'ACTIVE',
      expiresAt: { $gt: new Date() },
    }).select('_id installationId').session(session);
    if (!active) throw invalidSession();
    return { account, expiresAt: claims.exp * 1000, familyId: claims.sid, sessionId: active._id, installationId: active.installationId };
  }

  async function authenticate(header?: string) {
    return (await authenticateSession(header)).account;
  }
  async function patchProfile(header: string | undefined, name: string) {
    const account = await authenticate(header);
    account.name = name;
    await account.save();
    return accountDto(account);
  }

  function requireCustomer(account: Account) {
    if (account.role !== 'CUSTOMER')
      throw new AppError(403, 'FORBIDDEN', 'Use a Customer account.');
  }

  async function setPhoto(header: string | undefined, assetId: string) {
    return inTransaction(connection, async session => {
      const { account } = await authenticateSession(header, session);
      requireCustomer(account);
      const previousId = account.photo?.assetId;
      if (previousId === assetId) return accountDto(account);

      const staged = await models.mediaAssets
        .exists({
          assetId,
          uploaderId: account._id,
          purpose: 'ACCOUNT_PHOTO',
          status: 'UPLOADED',
          visibility: 'RESTRICTED',
          resourceType: 'image',
          providerPublicId: { $type: 'string' },
        })
        .session(session);
      if (!staged)
        throw new AppError(409, 'CONFLICT', 'Choose and upload the photo again.');

      if (previousId) {
        const previous = await models.mediaAssets
          .findOne({
            assetId: previousId,
            purpose: 'ACCOUNT_PHOTO',
            targetType: 'ACCOUNT',
            targetId: account._id,
            uploaderId: account._id,
            status: 'ATTACHED',
          })
          .session(session);
        if (previous) {
          previous.status = 'REVOKED';
          await previous.save({ session });
        }
      }

      account.$locals.mediaActorId = account._id;
      account.photo = {
        assetId,
        resourceType: 'image',
        visibility: 'RESTRICTED',
      };
      await account.save({ session });
      await photos.attach(
        account._id,
        assetId,
        'ACCOUNT_PHOTO',
        account._id,
        session,
      );
      return accountDto(account);
    });
  }

  async function changePassword(
    header: string | undefined,
    input: z.infer<typeof changePasswordInput>,
  ) {
    const account = await authenticate(header);
    requireCustomer(account);
    const verified = await models.accounts
      .findById(account._id)
      .select('+credentialHash');
    if (!verified || verified.authVersion !== account.authVersion)
      throw invalidSession();
    if (!(await verifyPassword(input.currentPassword, verified.credentialHash)))
      throw new AppError(
        400,
        'CURRENT_PASSWORD_INCORRECT',
        'Current password is incorrect.',
      );
    const nextHash = await hashPassword(input.newPassword);
    const families = await inTransaction(connection, async session => {
      const { account: authorized } = await authenticateSession(header, session);
      requireCustomer(authorized);
      if (authorized.authVersion !== verified.authVersion)
        throw invalidSession();
      authorized.credentialHash = nextHash;
      await authorized.save({ session });
      return revokeSessions(authorized._id, session);
    });
    for (const familyId of families) sessionRevoked?.(familyId);
  }

  return {
    register,
    login,
    refresh,
    logout,
    authenticate,
    authenticateSession,
    patchProfile,
    setPhoto,
    changePassword,
  };
}
