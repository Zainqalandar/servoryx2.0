import { Types } from 'mongoose';
import { AppError } from '../../shared/errors';
import type { Models } from '../../shared/persistence/models';
import {
  branchDto,
  businessDto,
  companyDto,
  serviceDto,
  type BranchContext,
  type BranchProfile,
  type BusinessProfile,
  type BusinessSummary,
  type CompanyProfile,
  type CompanySummary,
  type PublicOffering,
} from './dto';
import {
  publicPageResult,
  type parseSearch,
  type PublicPage,
} from './contracts';
import {
  branchProfile,
  businessProfile,
  companyProfile,
  discoveryQuery,
} from './pipelines';

const missing = () =>
  new AppError(404, 'NOT_FOUND', 'This public listing is unavailable.');
const maxTimeMS = 8000;
export function createDiscoveryService(models: Models) {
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
  async function services(id: string, page: PublicPage) {
    const [row] = await models.branches
      .aggregate<BranchContext & { offerings: PublicOffering[] }>(
        branchProfile(new Types.ObjectId(id), page),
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
  return { search, company, business, branches, branch, services, service };
}
