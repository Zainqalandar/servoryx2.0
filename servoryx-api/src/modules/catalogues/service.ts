import {
  Types,
  type ClientSession,
  type Connection,
  type HydratedDocument,
} from 'mongoose';
import type { z } from 'zod';
import { accessDenied, createAccessPolicy, type Actor } from '../access/policy';
import type { createMediaService } from '../media/service';
import { AppError } from '../../shared/errors';
import { cursorPage, type parsePagination } from '../../shared/pagination';
import {
  inTransaction,
  type Models,
  type Records,
} from '../../shared/persistence/models';
import { integrity } from '../../shared/persistence/states';
import { moneyValue } from '../../shared/persistence/values';
import {
  branchDto,
  branchServiceOption,
  businessDto,
  categoryDto,
  offeringDto,
  serviceDto,
  type Row,
} from './dto';
import type {
  branchInput,
  branchPatch,
  businessInput,
  businessPatch,
  offeringInput,
  serviceInput,
  servicePatch,
} from './contracts';

type Page = ReturnType<typeof parsePagination>;
type Business = HydratedDocument<Records['businesses']>;
type BusinessAction = 'OWNER_ONLY' | 'CATALOGUE_MANAGE';
type BranchAction =
  | 'OWNER_ONLY'
  | 'BRANCH_READ'
  | 'BRANCH_UPDATE'
  | 'BRANCH_SERVICE_MANAGE';
type BusinessParams = { businessId: string };
type BranchParams = BusinessParams & { branchId: string };
type ServiceParams = BusinessParams & { serviceId: string };
type OfferingParams = BranchParams & ServiceParams;

const newest = { createdAt: -1, _id: -1 } as const;
const missing = () =>
  new AppError(404, 'NOT_FOUND', 'This catalogue record was not found.');
const unavailable = () =>
  new AppError(409, 'CONFLICT', 'This catalogue record is inactive.');
function after(page: Page) {
  if (!page.cursor) return {};
  const createdAt = new Date(page.cursor.createdAt);
  return {
    $or: [
      { createdAt: { $lt: createdAt } },
      { createdAt, _id: { $lt: new Types.ObjectId(page.cursor.id) } },
    ],
  };
}
function pageResult<T extends { createdAt: Date; _id: Types.ObjectId }, D>(
  rows: T[],
  page: Page,
  dto: (row: T) => D,
) {
  const result = cursorPage(rows, page.limit, row => ({
    v: 1,
    id: String(row._id),
    createdAt: row.createdAt.toISOString(),
  }));
  return { items: result.items.map(dto), page: result.page };
}

export function createCatalogueService(
  connection: Connection,
  models: Models,
  media: Pick<ReturnType<typeof createMediaService>, 'attach'>,
) {
  const policy = createAccessPolicy(models);

  async function companyFor(actor: Actor, session: ClientSession | null) {
    const company = await policy.ownedCompany(actor, {
      session,
      verified: true,
    });
    if (!company) throw accessDenied();
    return company;
  }

  async function resolveBusiness(
    actor: Actor,
    params: BusinessParams,
    session: ClientSession | null,
  ) {
    const owner =
      actor.role === 'OWNER' ? await companyFor(actor, session) : null;
    const business = await models.businesses
      .findOne({
        _id: params.businessId,
        ...(owner ? { companyId: owner._id } : {}),
      })
      .session(session);
    if (!business) throw missing();
    return business;
  }

  async function businessFor(
    actor: Actor,
    params: BusinessParams,
    action: BusinessAction,
    session: ClientSession | null = null,
    write = false,
  ) {
    const business = await resolveBusiness(actor, params, session);
    if (
      !(await policy.allows(
        actor,
        { scope: 'BUSINESS', targetId: business._id },
        action === 'OWNER_ONLY' ? action : [action],
        {
          session,
          verified: true,
          activeTarget: actor.role !== 'OWNER',
          write,
        },
      ))
    )
      throw missing();
    return { business };
  }

  async function branchFor(
    actor: Actor,
    params: BranchParams,
    action: BranchAction,
    session: ClientSession | null = null,
    write = action === 'BRANCH_UPDATE' || action === 'BRANCH_SERVICE_MANAGE',
  ) {
    const business = await resolveBusiness(actor, params, session);
    const branch = await models.branches
      .findOne({
        _id: params.branchId,
        businessId: business._id,
        companyId: business.companyId,
      })
      .session(session);
    if (
      !branch ||
      !(await policy.allows(
        actor,
        { scope: 'BRANCH', targetId: branch._id },
        action === 'OWNER_ONLY' ? action : [action],
        {
          session,
          verified: true,
          activeTarget: actor.role !== 'OWNER',
          write,
        },
      ))
    )
      throw missing();
    return { business, branch };
  }

  async function findService(
    business: Business,
    id: string,
    session: ClientSession | null = null,
  ) {
    const service = await models.services
      .findOne({
        _id: id,
        businessId: business._id,
        companyId: business.companyId,
      })
      .session(session);
    if (!service) throw missing();
    return service;
  }

  async function serializeWrites(business: Business, session: ClientSession) {
    if (!business.active) throw unavailable();
    // Conflicting writes to this parent force a transaction retry with current branches, services and links.
    business.catalogueRevision = (business.catalogueRevision ?? 0) + 1;
    await business.save({ session, timestamps: false });
  }

  async function listBusinesses(actor: Actor, page: Page) {
    const company = await companyFor(actor, null);
    const rows = await models.businesses
      .find({ companyId: company._id, ...after(page) })
      .sort(newest)
      .limit(page.limit + 1);
    return pageResult(rows, page, businessDto);
  }

  async function createBusiness(
    actor: Actor,
    input: z.infer<typeof businessInput>,
  ) {
    return inTransaction(connection, async session => {
      const company = await companyFor(actor, session);
      return businessDto(
        await new models.businesses({ ...input, companyId: company._id }).save({
          session,
        }),
      );
    });
  }

  async function getBusiness(actor: Actor, params: BusinessParams) {
    return businessDto(
      (await businessFor(actor, params, 'OWNER_ONLY')).business,
    );
  }

  async function updateBusiness(
    actor: Actor,
    params: BusinessParams,
    input: z.infer<typeof businessPatch>,
  ) {
    return inTransaction(connection, async session => {
      const { business } = await businessFor(
        actor,
        params,
        'OWNER_ONLY',
        session,
      );
      if (!business.active) throw unavailable();
      business.set(input);
      return businessDto(await business.save({ session }));
    });
  }

  async function deactivateBusiness(actor: Actor, params: BusinessParams) {
    return inTransaction(connection, async session => {
      const { business } = await businessFor(
        actor,
        params,
        'OWNER_ONLY',
        session,
      );
      if (!business.active) return;
      business.active = false;
      await business.save({ session });
    });
  }

  async function listBranches(
    actor: Actor,
    params: BusinessParams,
    page: Page,
  ) {
    return inTransaction(connection, async session => {
      const business = await resolveBusiness(actor, params, session);
      const filter = await policy.branchFilter(
        actor,
        business._id,
        'BRANCH_READ',
        {
          session,
          verified: true,
          activeTarget: actor.role === 'MANAGER',
        },
      );
      const rows = await models.branches
        .find({ ...filter, ...after(page) })
        .sort(newest)
        .limit(page.limit + 1)
        .session(session);
      return pageResult(rows, page, branchDto);
    });
  }

  async function createBranch(
    actor: Actor,
    params: BusinessParams,
    input: z.infer<typeof branchInput>,
  ) {
    return inTransaction(connection, async session => {
      const { business } = await businessFor(
        actor,
        params,
        'OWNER_ONLY',
        session,
      );
      await serializeWrites(business, session);
      return branchDto(
        await new models.branches({ ...input, businessId: business._id }).save({
          session,
        }),
      );
    });
  }

  async function getBranch(actor: Actor, params: BranchParams) {
    return branchDto((await branchFor(actor, params, 'BRANCH_READ')).branch);
  }

  async function updateBranch(
    actor: Actor,
    params: BranchParams,
    input: z.infer<typeof branchPatch>,
  ) {
    return inTransaction(connection, async session => {
      const { business, branch } = await branchFor(
        actor,
        params,
        'BRANCH_UPDATE',
        session,
      );
      if (!branch.active) throw unavailable();
      await serializeWrites(business, session);
      branch.set(input);
      return branchDto(await branch.save({ session }));
    });
  }

  async function deactivateBranch(actor: Actor, params: BranchParams) {
    return inTransaction(connection, async session => {
      const { business, branch } = await branchFor(
        actor,
        params,
        'OWNER_ONLY',
        session,
      );
      if (!branch.active) return;
      await serializeWrites(business, session);
      branch.active = false;
      await branch.save({ session });
    });
  }

  async function listServices(
    actor: Actor,
    params: BusinessParams,
    page: Page,
  ) {
    const { business } = await businessFor(actor, params, 'CATALOGUE_MANAGE');
    const rows = await models.services
      .find({
        companyId: business.companyId,
        businessId: business._id,
        ...after(page),
      })
      .sort(newest)
      .limit(page.limit + 1);
    return pageResult(rows, page, serviceDto);
  }

  async function getService(actor: Actor, params: ServiceParams) {
    const { business } = await businessFor(actor, params, 'CATALOGUE_MANAGE');
    return serviceDto(await findService(business, params.serviceId));
  }

  async function listCategories(
    actor: Actor,
    params: BusinessParams,
    page: Page,
  ) {
    const { business } = await businessFor(actor, params, 'CATALOGUE_MANAGE');
    const rows = await models.serviceCategories
      .find({ businessType: business.type, active: true, ...after(page) })
      .sort(newest)
      .limit(page.limit + 1);
    return pageResult(rows, page, categoryDto);
  }

  async function saveService(
    actor: Actor,
    params: BusinessParams,
    input: z.infer<typeof serviceInput> | z.infer<typeof servicePatch>,
    id?: string,
  ) {
    return inTransaction(connection, async session => {
      const { business } = await businessFor(
        actor,
        params,
        'CATALOGUE_MANAGE',
        session,
        true,
      );
      const { categoryId, imageAssetId, basePrice, ...fields } = input;
      const row = id
        ? await findService(business, id, session)
        : new models.services({ businessId: business._id });
      if (!row.active) throw unavailable();
      await serializeWrites(business, session);
      if (
        categoryId !== undefined &&
        (categoryId === null || categoryId !== String(row.categoryId))
      ) {
        if (categoryId) {
          const category = await models.serviceCategories
            .findOne({
              _id: categoryId,
              active: true,
              businessType: business.type,
            })
            .session(session);
          if (!category)
            throw new AppError(
              400,
              'VALIDATION_ERROR',
              'Select an active category for this business type.',
            );
          // A write to the category makes concurrent deletion retry against the latest assignments.
          category.assignmentRevision = (category.assignmentRevision ?? 0) + 1;
          await category.save({ session, timestamps: false });
        }
        row.set(
          'categoryId',
          categoryId ? new Types.ObjectId(categoryId) : undefined,
        );
      }
      const replacing =
        imageAssetId !== undefined && imageAssetId !== row.image?.assetId;
      if (replacing) {
        const asset = await models.mediaAssets
          .findOne({
            assetId: imageAssetId,
            status: 'UPLOADED',
            purpose: 'SERVICE_IMAGE',
            resourceType: 'image',
            visibility: 'PUBLIC',
            companyId: business.companyId,
            businessId: business._id,
            uploaderId: actor._id,
            providerPublicId: { $type: 'string' },
          })
          .session(session);
        if (!asset)
          throw new AppError(
            400,
            'VALIDATION_ERROR',
            'Select a staged image uploaded for this business.',
          );
        row.image = {
          assetId: asset.assetId,
          resourceType: asset.resourceType,
          visibility: asset.visibility,
        };
        row.$locals.mediaActorId = actor._id;
      }
      row.set(fields);
      if (basePrice) row.basePrice = moneyValue.parse(basePrice);
      await row.save({ session });
      if (replacing)
        await media.attach(
          actor._id,
          imageAssetId,
          'SERVICE_IMAGE',
          row._id,
          session,
        );
      return serviceDto(row);
    });
  }

  async function deactivateService(actor: Actor, params: ServiceParams) {
    return inTransaction(connection, async session => {
      const { business } = await businessFor(
        actor,
        params,
        'CATALOGUE_MANAGE',
        session,
        true,
      );
      const service = await findService(business, params.serviceId, session);
      if (!service.active) return;
      await serializeWrites(business, session);
      service.active = false;
      await service.save({ session });
    });
  }

  async function listOfferings(actor: Actor, params: BranchParams, page: Page) {
    return inTransaction(connection, async session => {
      const { branch, business } = await branchFor(
        actor,
        params,
        'BRANCH_READ',
        session,
      );
      const rows = await models.branchServices
        .find({
          branchId: branch._id,
          businessId: business._id,
          companyId: business.companyId,
          ...after(page),
        })
        .sort(newest)
        .limit(page.limit + 1)
        .session(session);
      const services = await models.services
        .find({
          _id: { $in: rows.map(row => row.serviceId) },
          businessId: business._id,
          companyId: business.companyId,
        })
        .session(session);
      const byId = new Map<string, Row<'services'>>(
        services.map(row => [String(row._id), row]),
      );
      return pageResult(rows, page, row => {
        const service = byId.get(String(row.serviceId));
        if (!service) throw missing();
        return offeringDto(row, branch, service, business.active);
      });
    });
  }

  async function getOffering(actor: Actor, params: OfferingParams) {
    return inTransaction(connection, async session => {
      const { business, branch } = await branchFor(
        actor,
        params,
        'BRANCH_READ',
        session,
      );
      const service = await findService(business, params.serviceId, session);
      const row = await models.branchServices
        .findOne({
          branchId: branch._id,
          serviceId: service._id,
          businessId: business._id,
          companyId: business.companyId,
        })
        .session(session);
      if (!row) throw missing();
      return offeringDto(row, branch, service, business.active);
    });
  }

  async function listBranchServiceOptions(
    actor: Actor,
    params: BranchParams,
    page: Page,
  ) {
    return inTransaction(connection, async session => {
      const { branch, business } = await branchFor(
        actor,
        params,
        'BRANCH_SERVICE_MANAGE',
        session,
        false,
      );
      const scope = { businessId: business._id, companyId: business.companyId };
      const rows = await models.services
        .find({ ...scope, active: true, ...after(page) })
        .sort(newest)
        .limit(page.limit + 1)
        .session(session);
      const links = await models.branchServices
        .find({
          ...scope,
          branchId: branch._id,
          serviceId: { $in: rows.map(service => service._id) },
        })
        .session(session);
      const byService = new Map(
        links.map(link => [String(link.serviceId), link]),
      );
      return pageResult(rows, page, service =>
        branchServiceOption(
          service,
          branch,
          business.active,
          byService.get(String(service._id)),
        ),
      );
    });
  }

  async function getBranchServiceOption(actor: Actor, params: OfferingParams) {
    return inTransaction(connection, async session => {
      const { branch, business } = await branchFor(
        actor,
        params,
        'BRANCH_SERVICE_MANAGE',
        session,
        false,
      );
      const service = await findService(business, params.serviceId, session);
      const link = await models.branchServices
        .findOne({
          companyId: business.companyId,
          businessId: business._id,
          branchId: branch._id,
          serviceId: service._id,
        })
        .session(session);
      if (!service.active && !link) throw missing();
      return branchServiceOption(
        service,
        branch,
        business.active,
        link ?? undefined,
      );
    });
  }

  async function saveOffering(
    actor: Actor,
    params: OfferingParams,
    input: z.infer<typeof offeringInput>,
  ) {
    return inTransaction(connection, async session => {
      const { business, branch } = await branchFor(
        actor,
        params,
        'BRANCH_SERVICE_MANAGE',
        session,
      );
      const service = await findService(business, params.serviceId, session);
      if (
        input.overridePrice &&
        input.overridePrice.currencyCode !== branch.priceCurrencyCode
      )
        integrity('overridePrice', 'currency_mismatch');
      if (input.enabled && (!branch.active || !service.active))
        throw unavailable();
      await serializeWrites(business, session);
      const key = {
        branchId: branch._id,
        serviceId: service._id,
        businessId: business._id,
        companyId: business.companyId,
      };
      const row =
        (await models.branchServices.findOne(key).session(session)) ??
        new models.branchServices(key);
      const created = row.isNew;
      row.enabled = input.enabled;
      if (input.overridePrice !== undefined)
        row.set(
          'overridePrice',
          input.overridePrice
            ? moneyValue.parse(input.overridePrice)
            : undefined,
        );
      if (created || row.isModified() || input.enabled)
        await row.save({ session });
      return {
        created,
        data: offeringDto(row, branch, service, business.active),
      };
    });
  }

  return {
    createBusiness,
    getBusiness,
    updateBusiness,
    deactivateBusiness,
    listBusinesses,
    createBranch,
    getBranch,
    updateBranch,
    deactivateBranch,
    listBranches,
    listServices,
    getService,
    saveService,
    deactivateService,
    listCategories,
    listOfferings,
    listBranchServiceOptions,
    getBranchServiceOption,
    getOffering,
    saveOffering,
  };
}
