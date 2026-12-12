import { createHash } from 'node:crypto';
import mongoose, {
  type ClientSession,
  type Connection,
  type Types,
} from 'mongoose';
import type { z } from 'zod';
import { AppError } from '../../shared/errors';
import { toUtcDate } from '../../shared/contracts';
import { cursorPage, type parsePagination } from '../../shared/pagination';
import {
  inTransaction,
  type Models,
  type Records,
} from '../../shared/persistence/models';
import type { MediaRef } from '../../shared/persistence/values';
import { containsRef, type Actor } from '../media/access';
import type { createMediaService } from '../media/service';
import { isCompanyDiscoverable } from './eligibility';
import {
  draftInput,
  type decisionInput,
  type profileInput,
  type submitInput,
} from './contracts';

type Company = Records['companies'] & { _id: Types.ObjectId };
type Submission = Records['verificationSubmissions'] & { _id: Types.ObjectId };
type Profile = Pick<
  Company,
  | 'name'
  | 'description'
  | 'contactEmail'
  | 'contactPhone'
  | 'address'
  | 'employeeCount'
>;
type Role = 'OWNER' | 'ADMIN';

const notFound = () =>
  new AppError(
    404,
    'NOT_FOUND',
    'Company or verification submission was not found.',
  );
const denied = () =>
  new AppError(
    403,
    'FORBIDDEN',
    'This company verification operation is not permitted.',
  );
const unavailableEvidence = () =>
  new AppError(
    400,
    'VALIDATION_ERROR',
    'One or more media assets cannot be used for this operation.',
  );
const conflict = (message: string) => new AppError(409, 'CONFLICT', message);
const pending = 'PENDING_REVIEW' as const;

function profileFields(company: Profile): Profile {
  const {
    name,
    description,
    contactEmail,
    contactPhone,
    address,
    employeeCount,
  } = company;
  return {
    name,
    description,
    contactEmail,
    contactPhone,
    address,
    employeeCount,
  };
}

function mediaRef(asset: MediaRef): MediaRef {
  return {
    assetId: asset.assetId,
    resourceType: asset.resourceType,
    visibility: asset.visibility,
  };
}

function companyDto(company: Company) {
  return {
    id: String(company._id),
    ...profileFields(company),
    logo: company.logo ? mediaRef(company.logo) : null,
    cover: company.cover ? mediaRef(company.cover) : null,
    active: company.active,
    verificationStatus: company.verificationStatus,
    discoverable: isCompanyDiscoverable(company),
    updatedAt: toUtcDate(company.updatedAt),
  };
}

function summary(row: Submission) {
  return {
    id: String(row._id),
    companyId: String(row.companyId),
    companyName: row.profileSnapshot?.name ?? null,
    revision: row.revision ?? null,
    status: row.status,
    submittedAt: toUtcDate(row.submittedAt),
    documentCount: row.documents.length,
  };
}

function detail(row: Submission) {
  return {
    ...summary(row),
    previousSubmissionId: row.previousSubmissionId
      ? String(row.previousSubmissionId)
      : null,
    profile: row.profileSnapshot ? profileFields(row.profileSnapshot) : null,
    documents: row.documents.map(mediaRef),
    reviewedAt: row.reviewedAt ? toUtcDate(row.reviewedAt) : null,
    decisionNote: row.decisionNote ?? null,
  };
}
const outcomes = {
  APPROVE: ['APPROVED', 'VERIFIED'],
  REJECT: ['REJECTED', 'REJECTED'],
  REQUEST_CORRECTION: ['CORRECTION_REQUIRED', 'CORRECTION_REQUIRED'],
} as const;

export function createCompanyService(
  connection: Connection,
  models: Models,
  media: Pick<ReturnType<typeof createMediaService>, 'attach'>,
) {
  function requireRole(actor: Actor, role: Role) {
    if (actor.status !== 'ACTIVE' || actor.role !== role) throw denied();
  }

  async function recheckRole(actor: Actor, role: Role, session: ClientSession) {
    requireRole(actor, role);
    if (
      !(await models.accounts
        .exists({ _id: actor._id, role, status: 'ACTIVE' })
        .session(session))
    )
      throw denied();
  }

  async function ownCompany(
    actor: Actor,
    session: ClientSession | null = null,
  ) {
    requireRole(actor, 'OWNER');
    const company = await models.companies
      .findOne({ ownerId: actor._id })
      .session(session);
    if (!company) throw notFound();
    return company;
  }

  async function updateProfile(
    actor: Actor,
    input: z.infer<typeof draftInput> | z.infer<typeof profileInput>,
    creating: boolean,
  ) {
    return inTransaction(connection, async session => {
      await recheckRole(actor, 'OWNER', session);
      const { logoAssetId, coverAssetId, ...fields } = input;
      const company = creating
        ? new models.companies({ ownerId: actor._id, ...fields })
        : await ownCompany(actor, session);
      if (!company.active) throw denied();
      if (
        company.verificationStatus === pending ||
        company.verificationStatus === 'REJECTED'
      )
        throw conflict(
          'The company profile cannot be edited in its current state.',
        );
      if (!creating) company.set(fields);
      company.$locals.mediaActorId = actor._id;

      const staged: {
        id: string;
        purpose: 'COMPANY_LOGO' | 'COMPANY_COVER';
      }[] = [];
      for (const [field, assetId, purpose] of [
        ['logo', logoAssetId, 'COMPANY_LOGO'],
        ['cover', coverAssetId, 'COMPANY_COVER'],
      ] as const) {
        if (assetId === undefined) continue;
        if (assetId === null) {
          company.set(field, undefined);
          continue;
        }
        if (company[field]?.assetId === assetId) continue;
        const asset = await models.mediaAssets
          .findOne({
            assetId,
            purpose,
            uploaderId: actor._id,
            status: 'UPLOADED',
            providerPublicId: { $type: 'string' },
            $or: [
              { companyId: company._id },
              { companyId: { $exists: false } },
            ],
          })
          .session(session);
        if (!asset) throw unavailableEvidence();
        company.set(field, mediaRef(asset));
        staged.push({ id: assetId, purpose });
      }
      await company.save({ session });
      for (const image of staged)
        await media.attach(
          actor._id,
          image.id,
          image.purpose,
          company._id,
          session,
        );
      return companyDto(company);
    });
  }

  async function get(actor: Actor) {
    return companyDto(await ownCompany(actor));
  }

  async function page(
    filters: mongoose.QueryFilter<Records['verificationSubmissions']>,
    input: ReturnType<typeof parsePagination>,
  ) {
    const cursor = input.cursor;
    const rows = await models.verificationSubmissions
      .find({
        ...filters,
        ...(cursor
          ? {
              $or: [
                { createdAt: { $lt: new Date(cursor.createdAt) } },
                {
                  createdAt: new Date(cursor.createdAt),
                  _id: { $lt: cursor.id },
                },
              ],
            }
          : {}),
      })
      .sort({ createdAt: -1, _id: -1 })
      .limit(input.limit + 1);
    const result = cursorPage(rows, input.limit, row => ({
      v: 1,
      id: String(row._id),
      createdAt: toUtcDate(row.createdAt),
    }));
    return { items: result.items.map(summary), page: result.page };
  }

  async function history(
    actor: Actor,
    input: ReturnType<typeof parsePagination>,
  ) {
    const company = await ownCompany(actor);
    return page({ companyId: company._id }, input);
  }

  async function queue(
    actor: Actor,
    input: ReturnType<typeof parsePagination>,
  ) {
    requireRole(actor, 'ADMIN');
    return page({ status: pending, revision: { $exists: true } }, input);
  }

  async function submission(actor: Actor, id: string, admin: boolean) {
    if (admin) requireRole(actor, 'ADMIN');
    const company = admin ? null : await ownCompany(actor);
    const row = await models.verificationSubmissions.findOne({
      _id: id,
      ...(company ? { companyId: company._id } : {}),
    });
    if (!row) throw notFound();
    return detail(row);
  }

  async function submit(
    actor: Actor,
    input: z.infer<typeof submitInput>,
    requestId: string,
  ) {
    const requestFingerprint = createHash('sha256')
      .update(
        JSON.stringify([
          input.previousSubmissionId ?? null,
          [...input.documentAssetIds].sort(),
        ]),
      )
      .digest('hex');
    const replay = (row: Submission) => {
      if (row.requestFingerprint !== requestFingerprint)
        throw conflict(
          'This submission key is already used for different evidence.',
        );
      return { created: false, data: detail(row) };
    };
    try {
      return await inTransaction(connection, async session => {
        await recheckRole(actor, 'OWNER', session);
        const company = await ownCompany(actor, session);
        if (!company.active) throw denied();
        const key = { companyId: company._id, requestKey: input.requestKey };
        const existing = await models.verificationSubmissions
          .findOne(key)
          .session(session);
        if (existing) return replay(existing);

        const previousState = company.verificationStatus;
        let predecessor: Submission | null = null;
        if (
          previousState === 'CORRECTION_REQUIRED' &&
          input.previousSubmissionId
        ) {
          predecessor = await models.verificationSubmissions
            .findOne({
              companyId: company._id,
              status: 'CORRECTION_REQUIRED',
              revision: { $exists: true },
            })
            .sort({ revision: -1 })
            .session(session);
          if (
            !predecessor ||
            String(predecessor._id) !== input.previousSubmissionId
          )
            throw conflict('Resubmit against the latest correction request.');
        } else if (previousState !== 'DRAFT' || input.previousSubmissionId) {
          throw conflict(
            'A new submission requires a draft or the latest correction request.',
          );
        }

        const assets = await models.mediaAssets
          .find({
            assetId: { $in: input.documentAssetIds },
            uploaderId: actor._id,
            purpose: 'VERIFICATION_DOCUMENT',
            visibility: 'RESTRICTED',
            providerPublicId: { $type: 'string' },
            $or: [
              { companyId: company._id },
              { companyId: { $exists: false } },
            ],
          })
          .session(session);
        const documents: MediaRef[] = [];
        const staged: string[] = [];
        for (const id of input.documentAssetIds) {
          const asset = assets.find(candidate => candidate.assetId === id);
          if (!asset) throw unavailableEvidence();
          if (asset.status === 'UPLOADED') staged.push(id);
          else if (
            asset.status !== 'ATTACHED' ||
            asset.targetType !== 'VERIFICATION' ||
            !predecessor ||
            !containsRef(predecessor.documents, id)
          )
            throw unavailableEvidence();
          documents.push(mediaRef(asset));
        }
        const snapshot = profileFields(
          draftInput.parse(profileFields(company)),
        );
        // Updating the company serializes profile edits, resubmissions and decisions.
        company.set(snapshot);
        company.verificationStatus = pending;
        await company.save({ session });

        const row = new models.verificationSubmissions({
          ...key,
          companyId: company._id,
          submittedBy: actor._id,
          documents,
          profileSnapshot: snapshot,
          requestFingerprint,
          revision: (predecessor?.revision ?? 0) + 1,
          ...(predecessor ? { previousSubmissionId: predecessor._id } : {}),
        });
        row.$locals.mediaActorId = actor._id;
        await row.save({ session });
        for (const id of staged)
          await media.attach(
            actor._id,
            id,
            'VERIFICATION_DOCUMENT',
            row._id,
            session,
          );
        await new models.auditLogs({
          actorId: actor._id,
          action: 'COMPANY_SUBMITTED',
          targetType: 'VERIFICATION',
          targetId: row._id,
          previousState,
          newState: pending,
          requestId,
        }).save({ session });
        return { created: true, data: detail(row) };
      });
    } catch (error) {
      if (
        error instanceof mongoose.mongo.MongoServerError &&
        error.code === 11000
      ) {
        const company = await ownCompany(actor);
        const winner = await models.verificationSubmissions.findOne({
          companyId: company._id,
          requestKey: input.requestKey,
        });
        if (company.active && winner) return replay(winner);
        throw conflict(
          'A verification request already exists for this revision.',
        );
      }
      throw error;
    }
  }

  async function decide(
    actor: Actor,
    id: string,
    input: z.infer<typeof decisionInput>,
    requestId: string,
  ) {
    return inTransaction(connection, async session => {
      await recheckRole(actor, 'ADMIN', session);
      const row = await models.verificationSubmissions
        .findById(id)
        .session(session);
      if (!row) throw notFound();
      const company = await models.companies
        .findById(row.companyId)
        .session(session);
      if (
        !company ||
        !company.active ||
        company.verificationStatus !== pending ||
        row.status !== input.expectedStatus ||
        !row.revision
      ) {
        throw conflict(
          'The company and submission must still be pending review.',
        );
      }
      if (input.action === 'APPROVE') {
        const retained = await models.mediaAssets
          .countDocuments({
            assetId: { $in: row.documents.map(document => document.assetId) },
            companyId: company._id,
            uploaderId: row.submittedBy,
            status: 'ATTACHED',
            targetType: 'VERIFICATION',
            purpose: 'VERIFICATION_DOCUMENT',
            visibility: 'RESTRICTED',
            providerPublicId: { $type: 'string' },
          })
          .session(session);
        if (retained !== row.documents.length)
          throw conflict(
            'All submitted evidence must be available before approval.',
          );
      }
      const [submissionStatus, companyStatus] = outcomes[input.action];
      company.verificationStatus = companyStatus;
      await company.save({ session });
      row.status = submissionStatus;
      row.reviewedBy = actor._id;
      row.reviewedAt = new Date();
      row.decisionNote = input.note;
      await row.save({ session });
      await new models.auditLogs({
        actorId: actor._id,
        action: 'COMPANY_DECIDED',
        targetType: 'VERIFICATION',
        targetId: row._id,
        previousState: pending,
        newState: submissionStatus,
        requestId,
      }).save({ session });
      return { company: companyDto(company), submission: detail(row) };
    });
  }

  return { get, updateProfile, history, queue, submission, submit, decide };
}
