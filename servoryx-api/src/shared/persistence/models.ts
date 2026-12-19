import {
  Schema,
  type Document,
  type Connection,
  type Model,
  type ClientSession,
} from 'mongoose';
import { type z } from 'zod';
import { account } from '../../modules/accounts/schemas';
import {
  company,
  business,
  verification,
} from '../../modules/companies/schemas';
import {
  branch,
  service,
  branchService,
  category,
} from '../../modules/catalogues/schemas';
import { membership, grant, invitation } from '../../modules/access/schemas';
import {
  inquiry,
  inquiryRead,
  message,
  pendingEvent,
  notification,
} from '../../modules/inquiries/schemas';
import {
  review,
  product,
  portfolio,
  activity,
  report,
} from '../../modules/engagement/schemas';
import {
  authSession,
  device,
  mediaAsset,
  audit,
} from '../../modules/infrastructure/schemas';
import {
  validateReferences,
  type IntegrityModels,
  type Row,
} from './integrity';
import { pushDelivery } from '../../modules/notifications/schema';
import { immutableFields, integrity, transitions } from './states';

export const definitions = {
  accounts: account,
  companies: company,
  verificationSubmissions: verification,
  businesses: business,
  branches: branch,
  services: service,
  branchServices: branchService,
  companyMemberships: membership,
  accessGrants: grant,
  managerInvitations: invitation,
  inquiries: inquiry,
  inquiryReads: inquiryRead,
  messages: message,
  pendingEvents: pendingEvent,
  notifications: notification,
  pushDeliveries: pushDelivery,
  reviews: review,
  productListings: product,
  portfolioPosts: portfolio,
  activityEvents: activity,
  reports: report,
  serviceCategories: category,
  authSessions: authSession,
  deviceRegistrations: device,
  mediaAssets: mediaAsset,
  auditLogs: audit,
} as const;
export type CollectionName = keyof typeof definitions;
export type Records = {
  [K in CollectionName]: z.output<(typeof definitions)[K]['validation']> & {
    createdAt: Date;
    updatedAt: Date;
  };
};
export type Models = { [K in CollectionName]: Model<Records[K]> };

/** Models bind only to the supplied connection. Importing this module does not connect. */
export function createModels(connection: Connection): Models {
  const models: IntegrityModels = {};
  for (const [name, definition] of Object.entries(definitions)) {
    if (connection.models[name])
      throw new Error('Models already registered for this connection.');
    const schema = definition.schema.clone() as unknown as Schema<Row>;
    schema.pre('validate', async function (this: Document) {
      await validateReferences(models, name, this);
      const raw = this.toObject({ depopulate: true, transform: false }) as Row;
      for (const key of ['_id', '__v', 'createdAt', 'updatedAt'])
        delete raw[key];
      // Required private fields may be excluded from a normal read. Validate them from
      // storage without copying them onto a public/default-projection document.
      if (
        !this.isNew &&
        [
          'accounts',
          'managerInvitations',
          'authSessions',
          'deviceRegistrations',
        ].includes(name)
      ) {
        const stored = await models[name]!.findById(this._id)
          .select('+credentialHash +tokenHash +pushToken')
          .session(this.$session())
          .lean<Row>();
        if (!stored) integrity('_id', 'record_not_found');
        for (const key of ['credentialHash', 'tokenHash', 'pushToken'])
          if (raw[key] === undefined && stored[key] !== undefined)
            raw[key] = stored[key];
      }
      definition.validation.parse(raw);
      const machine = transitions[name];
      if (this.isNew && machine && this.get(machine.field) !== machine.initial)
        integrity(machine.field, 'initial_state_invalid');
    });
    schema.pre('save', async function (this: Document) {
      if (this.isNew) {
        if (name === 'accounts' && this.get('authVersion') !== 0)
          integrity('authVersion', 'initial_version_invalid');
        return;
      }
      if (['auditLogs', 'activityEvents'].includes(name))
        integrity('_id', 'append_only');
      const stored = await models[name]!.findById(this._id)
        .select('+credentialHash +tokenHash +pushToken')
        .session(this.$session())
        .lean<Row>();
      if (!stored) integrity('_id', 'record_not_found');
      if (name === 'accounts') {
        const version = Number(stored.authVersion ?? 0);
        if (this.get('authVersion') !== version)
          integrity('authVersion', 'server_managed_field');
        if (
          (stored.status !== 'BLOCKED' && this.get('status') === 'BLOCKED') ||
          (this.isModified('credentialHash') &&
            this.get('credentialHash') !== stored.credentialHash)
        )
          this.set('authVersion', version + 1);
      }
      for (const field of immutableFields[name] ?? []) {
        // A provisional upload may bind its company once, through its real attachment.
        if (
          name === 'mediaAssets' &&
          field === 'companyId' &&
          stored[field] === undefined &&
          this.get('status') === 'ATTACHED'
        )
          continue;
        if (
          this.isModified(field) &&
          JSON.stringify(this.get(field)) !== JSON.stringify(stored[field])
        )
          integrity(field, 'immutable_field');
      }
      if (
        name === 'authSessions' &&
        stored.replacedBySessionId &&
        (String(this.get('replacedBySessionId')) !==
          String(stored.replacedBySessionId) ||
          String(this.get('rotatedAt')) !== String(stored.rotatedAt))
      )
        integrity('replacedBySessionId', 'rotation_history_immutable');
      if (
        name === 'mediaAssets' &&
        stored.targetId &&
        (String(this.get('targetId')) !== String(stored.targetId) ||
          this.get('targetType') !== stored.targetType)
      )
        integrity('targetId', 'media_attachment_immutable');
      if (
        name === 'verificationSubmissions' &&
        stored.status !== 'PENDING_REVIEW' &&
        ['reviewedBy', 'reviewedAt', 'decisionNote'].some(field =>
          this.isModified(field),
        )
      )
        integrity('status', 'verification_decision_immutable');
      const machine = transitions[name];
      if (
        machine &&
        this.get(machine.field) !== stored[machine.field] &&
        !machine.edges[String(stored[machine.field])]?.includes(
          String(this.get(machine.field)),
        )
      )
        integrity(machine.field, 'state_transition_invalid');
    });
    // Whole-document validators, integrity checks, state checks and version CAS must
    // not be bypassed by query updates, bulk writes, replacement or hard deletion.
    for (const operation of [
      'updateOne',
      'updateMany',
      'findOneAndUpdate',
      'replaceOne',
      'findOneAndReplace',
      'deleteMany',
      'findOneAndDelete',
    ] as const)
      schema.pre(operation, function () {
        integrity('_id', 'validated_document_save_required');
      });
    schema.pre('deleteOne', { document: true, query: true }, function () {
      integrity('_id', 'hard_delete_forbidden');
    });
    schema.pre('insertMany', function () {
      integrity('_id', 'validated_document_save_required');
    });
    schema.pre('bulkWrite', function () {
      integrity('_id', 'validated_document_save_required');
    });
    models[name] = connection.model(
      name,
      schema,
      name,
    ) as unknown as Model<Row>;
  }
  return models as unknown as Models;
}

/** Additive only: never drop indexes, collections or data; run explicitly before transactions. */
export async function createDatabaseIndexes(models: Models): Promise<void> {
  for (const model of Object.values(models)) {
    await model.createCollection();
    await model.createIndexes();
  }
}
export function inTransaction<T>(
  connection: Connection,
  work: (session: ClientSession) => Promise<T>,
): Promise<T> {
  return connection.transaction(work, {
    readPreference: 'primary',
    readConcern: { level: 'snapshot' },
    writeConcern: { w: 'majority' },
    maxCommitTimeMS: 5000,
  });
}
