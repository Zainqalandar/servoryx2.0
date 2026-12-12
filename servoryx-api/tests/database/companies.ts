import { createHash, randomUUID } from 'node:crypto';
import { Router } from 'express';
import { hashPassword } from '../../src/modules/auth/password';
import { createAuthService } from '../../src/modules/auth/service';
import { createCompanyService } from '../../src/modules/companies/service';
import { companyRoutes } from '../../src/modules/companies/routes';
import { createMediaService } from '../../src/modules/media/service';
import { mediaRoutes } from '../../src/modules/media/routes';
import { databaseFixture } from './fixture';
import { fixture } from '../helpers';

export const fixtureProfile = {
  name: 'Fixture Plumbing Company',
  description: 'Synthetic company for verification tests.',
  contactEmail: 'dispatch@example.test',
  contactPhone: '+92211234567',
  address: 'Test street, Karachi',
  employeeCount: 7,
};

export async function verificationFixture() {
  const db = await databaseFixture();
  try {
    const routes = Router();
    const { config, app, logger } = fixture(routes, { RATE_LIMIT_MAX: 1000 });
    const password = randomUUID();
    const credentialHash = await hashPassword(password);
    const auth = createAuthService(db.connection, db.models, config);
    const media = createMediaService(
      db.models,
      {
        async upload() {
          return { assetId: randomUUID() };
        },
        async destroy() {},
        signedDownload(object, expiresAt) {
          return `https://api.cloudinary.com/v1_1/fixture/${
            object.resourceType
          }/download?expires_at=${expiresAt.getTime() / 1000}`;
        },
      },
      logger,
    );
    const companies = createCompanyService(db.connection, db.models, media);
    routes.use(mediaRoutes(media, auth.authenticate, logger));
    routes.use(companyRoutes(companies, auth.authenticate));

    async function account(
      label: string,
      role: 'OWNER' | 'ADMIN' | 'MANAGER' | 'CUSTOMER' = 'OWNER',
    ) {
      const email = label + '@example.test';
      const actor = await db.models.accounts.create({
        name: 'Fixture account',
        normalizedEmail: email,
        role,
        credentialHash,
      });
      const loggedIn = await auth.login({
        email,
        password,
        audience: role === 'CUSTOMER' ? 'CUSTOMER' : 'COMPANY',
      });
      return {
        actor,
        headers: { Authorization: 'Bearer ' + loggedIn.accessToken },
      };
    }

    async function stage(
      owner: Awaited<ReturnType<typeof account>>,
      label: string,
      purpose:
        | 'VERIFICATION_DOCUMENT'
        | 'COMPANY_LOGO'
        | 'COMPANY_COVER' = 'VERIFICATION_DOCUMENT',
    ) {
      const raw = purpose === 'VERIFICATION_DOCUMENT';
      const fingerprint = createHash('sha256').update(label).digest('hex');
      return db.models.mediaAssets.create({
        assetId: label,
        providerPublicId:
          'servoryx_' + fingerprint.slice(0, 32) + (raw ? '.pdf' : ''),
        fingerprint,
        uploadKey: randomUUID(),
        uploaderId: owner.actor._id,
        purpose,
        resourceType: raw ? 'raw' : 'image',
        visibility: raw ? 'RESTRICTED' : 'PUBLIC',
        mimeType: raw ? 'application/pdf' : 'image/webp',
        bytes: 128,
      });
    }

    const admin = await account('reviewer', 'ADMIN');
    async function company(label: 'verified' | 'pending', approve: boolean) {
      const owner = await account(label + '-owner');
      const name =
        label === 'verified'
          ? 'Verified Fixture Company'
          : 'Pending Fixture Company';
      const draft = await companies.updateProfile(
        owner.actor,
        { ...fixtureProfile, name },
        true,
      );
      const document = await stage(owner, label + '-document');
      const result = await companies.submit(
        owner.actor,
        {
          requestKey: randomUUID(),
          documentAssetIds: [document.assetId],
        },
        randomUUID(),
      );
      if (approve)
        await companies.decide(
          admin.actor,
          result.data.id,
          {
            expectedStatus: 'PENDING_REVIEW',
            action: 'APPROVE',
            note: 'Synthetic evidence accepted.',
          },
          randomUUID(),
        );
      return {
        owner,
        companyId: draft.id,
        submissionId: result.data.id,
        document,
      };
    }
    const verified = await company('verified', true);
    const pending = await company('pending', false);
    return {
      db,
      app,
      routes,
      auth,
      account,
      stage,
      admin,
      verified,
      pending,
      companies,
      media,
    };
  } catch (error) {
    await db.close();
    throw error;
  }
}
