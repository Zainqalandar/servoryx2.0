import { Types } from 'mongoose';
import { AppError } from '../../shared/errors';
import type { Models } from '../../shared/persistence/models';
import {
  branchDto,
  businessDto,
  companyBranchDto,
  companyDto,
  directoryBranchDto,
  directoryMarkerDto,
  serviceDto,
  type BranchContext,
  type BranchProfile,
  type BusinessProfile,
  type BusinessSummary,
  type CompanyProfile,
  type CompanyBranch,
  type CompanySummary,
  type DirectoryRow,
  type DirectoryMarkerRow,
  type PublicOffering,
} from './dto';
import {
  publicPageResult,
  scopedPage,
  type parseDirectory,
  type parseSearch,
  type PublicPage,
} from './contracts';
import {
  branchProfile,
  businessProfile,
  companyProfile,
  companyBranches as companyBranchesPipeline,
  discoveryQuery,
  directoryQuery,
} from './pipelines';
import type { LocationFilters } from './contracts';

const missing = () =>
  new AppError(404, 'NOT_FOUND', 'This public listing is unavailable.');
const maxTimeMS = 8000;
export function createDiscoveryService(models: Models) {
  function readDirectory<Row>({
    pipeline,
    hint,
  }: ReturnType<typeof directoryQuery>) {
    return models.branches
      .aggregate<Row>(pipeline)
      .hint(hint)
      .readConcern('snapshot')
      .option({ maxTimeMS })
      .exec();
  }
  async function directory(input: ReturnType<typeof parseDirectory>) {
    if (input.mode === 'feed') {
      const page = scopedPage(input, [
        'PK directory feed',
        input.seed,
        input.businessType,
      ]);
      const rows = await readDirectory<DirectoryRow>(
        directoryQuery(input, page),
      );
      return {
        mode: 'feed' as const,
        ...publicPageResult(rows, page, directoryBranchDto),
      };
    }

    const [city] =
      input.match === undefined
        ? await readDirectory<{ city: string }>(
            directoryQuery(
              { mode: 'resolveCity', q: input.q },
              { limit: 1, cursor: undefined },
            ),
          )
        : [];
    const match = input.match ?? (city ? 'city' : 'text');
    const page = scopedPage(input, [
      'PK directory',
      input.mode,
      input.q,
      match,
    ]);
    const query = directoryQuery({ ...input, match }, page);
    if (input.mode === 'markers') {
      const rows = await readDirectory<DirectoryMarkerRow>(query);
      return {
        mode: 'markers' as const,
        ...publicPageResult(rows, page, directoryMarkerDto),
      };
    }
    const rows = await readDirectory<DirectoryRow>(query);
    return {
      mode: 'search' as const,
      ...publicPageResult(rows, page, directoryBranchDto),
      match,
      city: match === 'city' ? city?.city ?? rows[0]?.city ?? null : null,
    };
  }
  async function search(input: ReturnType<typeof parseSearch>) {
    const query = discoveryQuery(input.filters, input.page);
    const rows = await models.branches
      .aggregate<BranchProfile>(query.pipeline)
      .hint(query.hint)
      .readConcern('snapshot')
      .option({ maxTimeMS })
      .exec();
    return publicPageResult(rows, input.page, row => branchDto(row));
  }
  async function company(id: string) {
    const [row] = await models.companies
      .aggregate<CompanyProfile>(companyProfile(new Types.ObjectId(id)))
      .readConcern('snapshot')
      .option({ maxTimeMS })
      .exec();
    if (!row) throw missing();
    return companyDto(row);
  }
  async function business(id: string) {
    const [row] = await models.businesses
      .aggregate<BusinessProfile>(businessProfile(new Types.ObjectId(id)))
      .readConcern('snapshot')
      .option({ maxTimeMS })
      .exec();
    if (!row) throw missing();
    return businessDto(row);
  }
  async function companyBranches(
    id: string,
    page: PublicPage,
    type?: LocationFilters['businessType'],
    selectedId?: string,
  ) {
    const [row] = await models.companies
      .aggregate<{
        items: CompanyBranch[];
        selected: CompanyBranch[];
        byType: { _id: LocationFilters['businessType']; count: number }[];
        cities: { count: number }[];
      }>(
        companyBranchesPipeline(
          new Types.ObjectId(id),
          page,
          type,
          selectedId ? new Types.ObjectId(selectedId) : undefined,
        ),
      )
      .readConcern('snapshot')
      .option({ maxTimeMS })
      .exec();
    if (!row) throw missing();
    const electrical =
      row.byType.find(group => group._id === 'ELECTRICAL')?.count ?? 0;
    const plumbing =
      row.byType.find(group => group._id === 'PLUMBING')?.count ?? 0;
    return {
      ...publicPageResult(row.items, page, companyBranchDto),
      selected: row.selected[0] ? companyBranchDto(row.selected[0]) : null,
      summary: {
        total: electrical + plumbing,
        electrical,
        plumbing,
        cities: row.cities[0]?.count ?? 0,
      },
    };
  }
  async function branches(id: string, page: PublicPage) {
    const [row] = await models.businesses
      .aggregate<
        BusinessSummary & { company: CompanySummary; branches: BranchProfile[] }
      >(businessProfile(new Types.ObjectId(id), page))
      .readConcern('snapshot')
      .option({ maxTimeMS })
      .exec();
    if (!row) throw missing();
    return publicPageResult(row.branches, page, branch =>
      branchDto(branch, { company: row.company, business: row }),
    );
  }
  async function branch(id: string) {
    const [row] = await models.branches
      .aggregate<BranchProfile>(branchProfile(new Types.ObjectId(id)))
      .readConcern('snapshot')
      .option({ maxTimeMS })
      .exec();
    if (!row) throw missing();
    return branchDto(row);
  }
  async function services(id: string, page: PublicPage, search?: string) {
    const [row] = await models.branches
      .aggregate<BranchContext & { offerings: PublicOffering[] }>(
        branchProfile(new Types.ObjectId(id), page, undefined, search),
      )
      .readConcern('snapshot')
      .option({ maxTimeMS })
      .exec();
    if (!row) throw missing();
    return publicPageResult(row.offerings, page, link => serviceDto(row, link));
  }
  async function service(id: string, serviceId: string) {
    const [row] = await models.branches
      .aggregate<BranchContext & { preview: PublicOffering[] }>(
        branchProfile(
          new Types.ObjectId(id),
          undefined,
          new Types.ObjectId(serviceId),
        ),
      )
      .readConcern('snapshot')
      .option({ maxTimeMS })
      .exec();
    if (!row?.preview[0]) throw missing();
    return serviceDto(row, row.preview[0]);
  }
  return {
    directory,
    search,
    company,
    companyBranches,
    business,
    branches,
    branch,
    services,
    service,
  };
}
