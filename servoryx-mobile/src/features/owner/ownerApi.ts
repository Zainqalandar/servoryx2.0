import { z } from 'zod';
import { ApiError } from '../../services/http';
import { authorized } from '../../services/session';
import {
  branch,
  business,
  category,
  company,
  offering,
  pageSchema,
  recordId,
  revision,
  revisionDetail,
  service,
  type ProfileInput,
  type SubmissionInput,
  type BusinessInput,
  type BranchInput,
  type ServiceInput,
  type OfferingInput,
} from './contracts';

const companyPath = '/owner/company';
const revisionsPath = companyPath + '/verification-submissions';
export const missingRecord = (error: unknown) =>
  error instanceof ApiError &&
  error.status === 404 &&
  error.code === 'NOT_FOUND';

async function optional<T>(work: Promise<T>) {
  try {
    return await work;
  } catch (error) {
    if (missingRecord(error)) return null;
    throw error;
  }
}

function list<T>(
  item: z.ZodType<T>,
  url: string,
  cursor: string | null,
  signal: AbortSignal,
) {
  return authorized(pageSchema(item), {
    url,
    signal,
    params: cursor ? { cursor } : undefined,
  });
}

export function createCatalogueClient(
  role: 'owner' | 'manager',
  mutationSignal?: AbortSignal,
) {
  const businessesPath = '/' + role + '/businesses';
  const businessPath = (id: string) =>
    businessesPath + '/' + recordId.parse(id);
  const branchPath = (businessId: string, branchId: string) =>
    businessPath(businessId) + '/branches/' + recordId.parse(branchId);
  const servicePath = (businessId: string, serviceId: string) =>
    businessPath(businessId) + '/services/' + recordId.parse(serviceId);
  const offeringPath = (
    businessId: string,
    branchId: string,
    serviceId: string,
  ) =>
    branchPath(businessId, branchId) + '/services/' + recordId.parse(serviceId);

  return {
    branches: (id: string, cursor: string | null, signal: AbortSignal) =>
      list(branch, businessPath(id) + '/branches', cursor, signal),
    branch: (id: string, branchId: string, signal: AbortSignal) =>
      authorized(branch, { url: branchPath(id, branchId), signal }),
    saveBranch: (id: string, input: BranchInput, branchId?: string) =>
      authorized(branch, {
        method: branchId ? 'PATCH' : 'POST',
        url: branchId
          ? branchPath(id, branchId)
          : businessPath(id) + '/branches',
        data: branchId
          ? input
          : { ...input, countryCode: 'PK', priceCurrencyCode: 'PKR' },
        signal: mutationSignal,
      }),
    services: (id: string, cursor: string | null, signal: AbortSignal) =>
      list(service, businessPath(id) + '/services', cursor, signal),
    service: (id: string, serviceId: string, signal: AbortSignal) =>
      authorized(service, { url: servicePath(id, serviceId), signal }),
    saveService: (id: string, input: ServiceInput, serviceId?: string) =>
      authorized(service, {
        method: serviceId ? 'PATCH' : 'POST',
        url: serviceId
          ? servicePath(id, serviceId)
          : businessPath(id) + '/services',
        data: input,
        signal: mutationSignal,
      }),
    deactivateService: (id: string, serviceId: string) =>
      authorized(z.undefined(), {
        method: 'DELETE',
        url: servicePath(id, serviceId),
        signal: mutationSignal,
      }),
    categories: (id: string, cursor: string | null, signal: AbortSignal) =>
      list(category, businessPath(id) + '/service-categories', cursor, signal),
    offerings: (
      id: string,
      branchId: string,
      cursor: string | null,
      signal: AbortSignal,
    ) => list(offering, branchPath(id, branchId) + '/services', cursor, signal),
    offering: (
      id: string,
      branchId: string,
      serviceId: string,
      signal: AbortSignal,
    ) =>
      optional(
        authorized(offering, {
          url: offeringPath(id, branchId, serviceId),
          signal,
        }),
      ),
    saveOffering: (
      id: string,
      branchId: string,
      serviceId: string,
      input: OfferingInput,
    ) =>
      authorized(offering, {
        method: 'PUT',
        url: offeringPath(id, branchId, serviceId),
        data: input,
        signal: mutationSignal,
      }),
  };
}

const businessesPath = '/owner/businesses';
const businessPath = (id: string) => businessesPath + '/' + recordId.parse(id);
const branchPath = (id: string, branchId: string) =>
  businessPath(id) + '/branches/' + recordId.parse(branchId);

export const ownerApi = {
  company: (signal: AbortSignal) =>
    optional(authorized(company, { url: companyPath, signal })),
  saveCompany: (input: ProfileInput, editing: boolean) =>
    authorized(company, {
      method: editing ? 'PATCH' : 'POST',
      url: companyPath,
      data: input,
    }),
  revisions: (cursor: string | null, signal: AbortSignal) =>
    list(revision, revisionsPath, cursor, signal),
  revision: (id: string, signal: AbortSignal) =>
    authorized(revisionDetail, {
      url: revisionsPath + '/' + recordId.parse(id),
      signal,
    }),
  submit: (input: SubmissionInput) =>
    authorized(revisionDetail, {
      method: 'POST',
      url: revisionsPath,
      data: input,
    }),
  businesses: (cursor: string | null, signal: AbortSignal) =>
    list(business, businessesPath, cursor, signal),
  business: (id: string, signal: AbortSignal) =>
    authorized(business, { url: businessPath(id), signal }),
  saveBusiness: (input: BusinessInput, id?: string) => {
    const { type, ...fields } = input;
    return authorized(business, {
      method: id ? 'PATCH' : 'POST',
      url: id ? businessPath(id) : businessesPath,
      data: id ? fields : { ...fields, type },
    });
  },
  deactivateBusiness: (id: string) =>
    authorized(z.undefined(), {
      method: 'DELETE',
      url: businessPath(id),
    }),
  deactivateBranch: (id: string, branchId: string) =>
    authorized(z.undefined(), {
      method: 'DELETE',
      url: branchPath(id, branchId),
    }),
  ...createCatalogueClient('owner'),
};
