import { Types, type ClientSession, type PipelineStage } from 'mongoose';
import { AppError } from '../../shared/errors';
import type { Models } from '../../shared/persistence/models';
import {
  branchDto,
  businessDto,
  companyBranchDto,
  companyDto,
  cityBranchDto,
  cityServiceDto,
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
  type CityBranchRow,
  type CityServiceRow,
  type DirectoryRow,
  type DirectoryMarkerRow,
  type PublicOffering,
} from './dto';
import {
  publicPageResult,
  scopedPage,
  type parseDirectory,
  type parseSearch,
  type parseExploreListing,
  type PublicPage,
} from './contracts';
import {
  branchProfile,
  businessProfile,
  companyProfile,
  companyBranches as companyBranchesPipeline,
  discoveryQuery,
  directoryQuery,
  cityAreaQuery,
  cityBranchCandidates,
  cityExploreQuery,
  cityServiceQuery,
  exploreFeedBranchesQuery,
  exploreFeedCandidates,
  exploreFeedServicesQuery,
} from './pipelines';
import type { LocationFilters } from './contracts';
import { exploreCity } from './exploreCities';
import { blendExploreFeed, type ExploreFeedInput } from './exploreFeed';

const missing = () =>
  new AppError(404, 'NOT_FOUND', 'This public listing is unavailable.');
const maxTimeMS = 8000;
export function createDiscoveryService(models: Models) {
  function readBranches<Row>(
    { pipeline, hint }: { pipeline: PipelineStage[]; hint: string },
    session?: ClientSession,
  ) {
    const query = models.branches
      .aggregate<Row>(pipeline)
      .hint(hint)
      .option({ maxTimeMS });
    return (session ? query.session(session) : query.readConcern('snapshot')).exec();
  }
  async function directory(input: ReturnType<typeof parseDirectory>) {
    if (input.mode === 'feed') {
      const page = scopedPage(input, [
        'PK directory feed',
        input.seed,
        input.businessType,
      ]);
      const rows = await readBranches<DirectoryRow>(
        directoryQuery(input, page),
      );
      return {
        mode: 'feed' as const,
        ...publicPageResult(rows, page, directoryBranchDto),
      };
    }

    const [city] =
      input.match === undefined
        ? await readBranches<{ city: string }>(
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
      const rows = await readBranches<DirectoryMarkerRow>(query);
      return {
        mode: 'markers' as const,
        ...publicPageResult(rows, page, directoryMarkerDto),
      };
    }
    const rows = await readBranches<DirectoryRow>(query);
    return {
      mode: 'search' as const,
      ...publicPageResult(rows, page, directoryBranchDto),
      match,
      city: match === 'city' ? city?.city ?? rows[0]?.city ?? null : null,
    };
  }
  async function cityAreas({ cityKey, q }: { cityKey: string; q: string }) {
    const rows = await readBranches<{ key: string; name: string }>(
      cityAreaQuery(exploreCity(cityKey)!.branchKeys, q),
    );
    return { items: rows.slice(0, 30), truncated: rows.length > 30 };
  }
  async function cityBranches(input: ReturnType<typeof parseExploreListing>) {
    const rows = await readBranches<CityBranchRow>(cityExploreQuery(input));
    return anchoredPage(rows, input, cityBranchDto);
  }
  async function cityServices(input: ReturnType<typeof parseExploreListing>) {
    // Resolve candidate IDs and recheck complete eligibility in the same read snapshot.
    const session = await models.branches.db.startSession({ snapshot: true });
    try {
      const candidates = cityBranchCandidates(input.filters);
      const branches = await models.branches
        .aggregate<{ _id: Types.ObjectId }>(candidates.pipeline)
        .hint(candidates.hint)
        .option({ maxTimeMS })
        .session(session)
        .exec();
      if (!branches.length) return anchoredPage([], input, cityServiceDto);
      const query = cityServiceQuery(input, branches.map(branch => branch._id));
      const rows = await models.branchServices
        .aggregate<CityServiceRow>(query.pipeline)
        .hint(query.hint)
        .option({ maxTimeMS })
        .session(session)
        .exec();
      return anchoredPage(rows, input, cityServiceDto);
    } finally {
      await session.endSession();
    }
  }
  async function inExploreSnapshot<T>(read: (session: ClientSession) => Promise<T>) {
    const session = await models.branches.db.startSession({ snapshot: true });
    try {
      return await read(session);
    } finally {
      await session.endSession();
    }
  }
  function feedBranches(input: ExploreFeedInput) {
    return inExploreSnapshot(session =>
      blendExploreFeed(input, (band, afterId) =>
        readBranches<CityBranchRow>(exploreFeedBranchesQuery(input, band, afterId), session),
      cityBranchDto),
    );
  }
  function feedServices(input: ExploreFeedInput) {
    return inExploreSnapshot(session =>
      blendExploreFeed(input, async (band, afterId) => {
        const candidates = await readBranches<{ _id: Types.ObjectId }>(
          exploreFeedCandidates(band), session,
        );
        if (!candidates.length) return [];
        const query = exploreFeedServicesQuery(input, band, candidates.map(({ _id }) => _id), afterId);
        return models.branchServices
          .aggregate<CityServiceRow>(query.pipeline)
          .hint(query.hint)
          .option({ maxTimeMS })
          .session(session)
          .exec();
      }, cityServiceDto),
    );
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
    cityAreas,
    cityBranches,
    cityServices,
    feedBranches,
    feedServices,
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

function anchoredPage<
  Row extends CityBranchRow | CityServiceRow,
  Dto extends { company: { id: string } },
>(
  rows: Row[],
  input: ReturnType<typeof parseExploreListing>,
  dto: (row: Row) => Dto,
) {
  const result = publicPageResult(rows, input.page, dto);
  // Mix companies within a bounded page without moving the keyset cursor.
  const groups = new Map<string, Dto[]>();
  for (const item of result.items) {
    const group = groups.get(item.company.id) ?? [];
    group.push(item);
    groups.set(item.company.id, group);
  }
  const items: Dto[] = [];
  for (let index = 0; items.length < result.items.length; index++) {
    for (const group of groups.values()) {
      const item = group[index];
      if (item) items.push(item);
    }
  }
  const cursor = result.page.nextCursor;
  return {
    items,
    page: { ...result.page, nextCursor: cursor ? input.stamp + cursor : null },
  };
}
