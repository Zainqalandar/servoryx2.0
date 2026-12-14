import { createHash } from 'node:crypto';
import mongoose, {
  Types,
  type ClientSession,
  type Connection,
  type Model,
} from 'mongoose';
import { AppError } from '../../shared/errors';
import {
  inTransaction,
  type Models,
  type Records,
} from '../../shared/persistence/models';
import {
  moneyDto,
  moneyValue,
  type MediaRef,
} from '../../shared/persistence/values';
import {
  accessDenied,
  createAccessPolicy,
  type Actor,
  type Target,
} from '../access/policy';
import { publicPageResult, type PublicPage } from '../discovery/contracts';
import type { createMediaService } from '../media/service';
import type { ContentInput } from './contracts';
import {
  publicShowcaseScope,
  showcaseAction,
  type ShowcaseScope,
} from './scope';

type Content = (Records['productListings'] | Records['portfolioPosts']) & {
  _id: Types.ObjectId;
};
const missing = () =>
  new AppError(404, 'NOT_FOUND', 'This content is unavailable.');
const conflict = () =>
  new AppError(
    409,
    'CONFLICT',
    'This save key was used for different content.',
  );
const invalidMedia = (path: string) =>
  new AppError(
    400,
    'VALIDATION_ERROR',
    'Select photos uploaded for this scope.',
    [{ path, code: 'invalid_media' }],
  );
const published = { status: 'ACTIVE', active: { $ne: false } } as const;
const notRemoved = { status: { $ne: 'REMOVED' } } as const;
function image(ref: MediaRef) {
  return {
    assetId: ref.assetId,
    resourceType: 'image' as const,
    visibility: 'PUBLIC' as const,
  };
}
function dto(row: Content, privateView: boolean) {
  const common = {
    id: String(row._id),
    createdAt: row.createdAt.toISOString(),
  };
  const safe =
    'image' in row
      ? {
          ...common,
          name: row.name,
          description: row.description,
          image: image(row.image),
          price: row.price ? moneyDto(row.price) : null,
        }
      : { ...common, caption: row.caption, media: row.media.map(image) };
  return privateView
    ? { ...safe, active: row.active !== false, status: row.status }
    : safe;
}

export function createShowcaseService(
  connection: Connection,
  models: Models,
  media: Pick<ReturnType<typeof createMediaService>, 'attach'>,
) {
  const policy = createAccessPolicy(models);
  function targetFor(scope: ShowcaseScope): Target {
    return { scope: scope.scope, targetId: new Types.ObjectId(scope.targetId) };
  }
  async function authorized(
    actor: Actor,
    scope: ShowcaseScope,
    session: ClientSession,
    write = false,
    activeTarget = write,
  ) {
    const target = targetFor(scope);
    if (
      !(await policy.allows(actor, target, [showcaseAction(scope.kind)], {
        session,
        ...(write ? { verified: true, write: true } : {}),
        activeTarget,
      }))
    )
      throw accessDenied();
    const result = await policy.resolve(target, session);
    if (!result) throw accessDenied();
    const parents = {
      COMPANY: models.companies,
      BUSINESS: models.businesses,
      BRANCH: models.branches,
    };
    const [parent] = await parents[scope.scope]
      .aggregate<{ name: string }>([
        { $match: { _id: target.targetId } },
        { $project: { name: 1 } },
      ])
      .session(session);
    if (!parent) throw accessDenied();
    return { target, companyId: result.companyId, name: parent.name };
  }
  function collection(scope: ShowcaseScope) {
    // Both models provide the same operations and state fields. The scope and
    // strict route input choose the concrete model before any fields are saved.
    return (scope.kind === 'products'
      ? models.productListings
      : models.portfolioPosts) as unknown as Model<Content>;
  }
  function where(scope: ShowcaseScope, companyId: Types.ObjectId) {
    return scope.kind === 'products'
      ? { companyId, businessId: scope.targetId }
      : { companyId, scope: scope.scope, targetId: scope.targetId };
  }
  async function browse(
    scope: ShowcaseScope,
    actor: Actor | null,
    page: PublicPage,
    id?: string,
  ) {
    return inTransaction(connection, async session => {
      const target = targetFor(scope);
      const context = actor
        ? await authorized(actor, scope, session)
        : (await publicShowcaseScope(models, target, session))[0];
      if (!context) throw missing();
      const model = collection(scope);
      const filter = {
        ...where(scope, context.companyId),
        ...(actor ? notRemoved : published),
      };
      if (id) {
        const row = await model
          .findOne({ ...filter, _id: id })
          .session(session)
          .lean<Content>();
        if (!row) throw missing();
        return { scopeName: context.name, item: dto(row, !!actor) };
      }
      const cursor = page.cursor;
      const rows = await model
        .find({
          ...filter,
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
        .limit(page.limit + 1)
        .session(session)
        .lean<Content[]>();
      return {
        scopeName: context.name,
        ...publicPageResult(rows, page, row => dto(row, !!actor)),
      };
    });
  }

  async function update(
    actor: Actor,
    scope: ShowcaseScope,
    input: ContentInput,
    operation: { id: string } | { requestKey: string },
  ) {
    const fingerprint =
      'requestKey' in operation
        ? createHash('sha256')
            .update(
              JSON.stringify([scope.kind, scope.scope, scope.targetId, input]),
            )
            .digest('hex')
        : undefined;
    const priorKey =
      'requestKey' in operation
        ? { createdBy: actor._id, requestKey: operation.requestKey }
        : null;
    const model = collection(scope);
    function replay(row: Content) {
      if (row.requestFingerprint !== fingerprint) throw conflict();
      if (row.status === 'REMOVED') throw missing();
      return { item: dto(row, true), created: false };
    }
    async function save(session: ClientSession) {
      const context = await authorized(actor, scope, session, true);
      const filter = where(scope, context.companyId);
      if (priorKey) {
        const prior = await model.findOne(priorKey).session(session).lean();
        if (prior) return replay(prior);
      }
      const old =
        'id' in operation
          ? await model
              .findOne({
                ...filter,
                _id: operation.id,
                status: { $ne: 'REMOVED' },
              })
              .session(session)
          : null;
      if ('id' in operation && !old) throw missing();
      const retained = old ? ('image' in old ? [old.image] : old.media) : [];
      const purpose =
        'imageAssetId' in input ? 'PRODUCT_IMAGE' : 'PORTFOLIO_MEDIA';
      const ids =
        'imageAssetId' in input ? [input.imageAssetId] : input.mediaAssetIds;
      const toAttach: string[] = [];
      const images: MediaRef[] = [];
      for (const id of ids) {
        const previous = retained.find(ref => ref.assetId === id);
        if (previous) {
          images.push(previous);
          continue;
        }
        const asset = await models.mediaAssets
          .findOne({
            assetId: id,
            companyId: context.companyId,
            purpose,
            uploaderId: actor._id,
            visibility: 'PUBLIC',
            resourceType: 'image',
            status: 'UPLOADED',
            providerPublicId: { $type: 'string' },
            ...(scope.kind === 'products'
              ? { businessId: scope.targetId }
              : {
                  $or: [
                    {
                      portfolioScope: scope.scope,
                      portfolioTargetId: scope.targetId,
                    },
                    ...(scope.scope === 'BUSINESS'
                      ? [
                          {
                            portfolioScope: { $exists: false },
                            businessId: scope.targetId,
                          },
                        ]
                      : []),
                  ],
                }),
          })
          .session(session);
        if (!asset)
          throw invalidMedia(
            scope.kind === 'products' ? 'imageAssetId' : 'mediaAssetIds',
          );
        images.push({
          assetId: asset.assetId,
          resourceType: 'image',
          visibility: 'PUBLIC',
        });
        toAttach.push(id);
      }
      const row =
        old ??
        new model({ ...filter, ...priorKey, requestFingerprint: fingerprint });
      row.$locals.mediaActorId = actor._id;
      if ('imageAssetId' in input) {
        row.set({
          name: input.name,
          description: input.description,
          image: images[0],
          price: input.price ? moneyValue.parse(input.price) : undefined,
        });
      } else {
        row.set({ caption: input.caption, media: images });
      }
      await row.save({ session });
      for (const id of toAttach)
        await media.attach(actor._id, id, purpose, row._id, session);
      return { item: dto(row.toObject(), true), created: !old };
    }
    try {
      return await inTransaction(connection, save);
    } catch (error) {
      if (
        !priorKey ||
        !(error instanceof mongoose.mongo.MongoServerError) ||
        error.code !== 11000 ||
        error.keyPattern?.requestKey !== 1
      )
        throw error;
      return inTransaction(connection, async session => {
        await authorized(actor, scope, session);
        const winner = await model.findOne(priorKey).session(session).lean();
        if (!winner) throw error;
        return replay(winner);
      });
    }
  }

  async function publication(
    actor: Actor,
    scope: ShowcaseScope,
    id: string,
    active: boolean | null,
  ) {
    return inTransaction(connection, async session => {
      const { companyId } = await authorized(
        actor,
        scope,
        session,
        true,
        active === true,
      );
      const row = await collection(scope)
        .findOne({ ...where(scope, companyId), _id: id })
        .session(session);
      if (!row) throw missing();
      if (active === null) row.status = 'REMOVED';
      else {
        if (row.status === 'REMOVED') throw missing();
        row.active = active;
      }
      await row.save({ session });
    });
  }
  return { browse, update, publication };
}
