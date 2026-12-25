import { Router, type Request, type RequestHandler } from 'express';
import { z } from 'zod';
import { success } from '../../shared/contracts';
import { paginationSchema } from '../../shared/pagination';
import {
  branchCoverageQuery,
  branchParams,
  branchServiceQuery,
  businessParams,
  companyParams,
  companyBranchQuery,
  exploreAreasQuery,
  exploreCitiesQuery,
  parseDirectory,
  parseExploreListing,
  parseSearch,
  scopedPage,
  serviceParams,
} from './contracts';
import { findCoverageAreas } from './branchCoverage';
import { findExploreCities } from './exploreCities';
import { parseExploreFeed } from './exploreFeed';
import type { RecordView } from '../analytics/activity';
import type { createDiscoveryService } from './service';

const empty = z.strictObject({});
const branches = '/public/branches';
const businesses = '/public/businesses';

export function discoveryRoutes(
  service: ReturnType<typeof createDiscoveryService>,
  recordView?: RecordView,
) {
  const router = Router();
  function endpoint<T>(
    work: (req: Request) => Promise<T> | T,
    query = false,
    activity?: (data: T) => Parameters<RecordView>,
  ): RequestHandler {
    return async (req, res) => {
      if (!query) empty.parse(req.query);
      if (req.body !== undefined) empty.parse(req.body);
      const data = await work(req);
      if (req.method === 'GET' && activity && recordView)
        await recordView(...activity(data));
      res.json(success(req, data));
    };
  }

  router.get(
    branches,
    endpoint(req => service.search(parseSearch(req.query)), true),
  );
  router.get(
    '/public/branch-directory',
    endpoint(req => service.directory(parseDirectory(req.query)), true),
  );
  router.get(
    '/public/explore/cities',
    endpoint(req => findExploreCities(exploreCitiesQuery.parse(req.query).q), true),
  );
  router.get(
    '/public/explore/areas',
    endpoint(req => service.cityAreas(exploreAreasQuery.parse(req.query)), true),
  );
  router.get(
    '/public/branch-coverage-areas',
    endpoint(req => {
      const { cityKey, q } = branchCoverageQuery.parse(req.query);
      return findCoverageAreas(cityKey, q);
    }, true),
  );
  router.get(
    '/public/explore/branches',
    endpoint(req => service.cityBranches(parseExploreListing(req.query, 'branches')), true),
  );
  router.get(
    '/public/explore/services',
    endpoint(req => service.cityServices(parseExploreListing(req.query, 'services')), true),
  );
  router.get(
    '/public/explore/feed/branches',
    endpoint(req => service.feedBranches(parseExploreFeed(req.query, 'branches')), true),
  );
  router.get(
    '/public/explore/feed/services',
    endpoint(req => service.feedServices(parseExploreFeed(req.query, 'services')), true),
  );
  router.get(
    '/public/companies/:companyId',
    endpoint(
      req => service.company(companyParams.parse(req.params).companyId),
      false,
      data => ['COMPANY_VIEW', data.id],
    ),
  );
  router.get(
    '/public/companies/:companyId/branches',
    endpoint(req => {
      const { companyId } = companyParams.parse(req.params);
      const { businessType, selectedBranchId, ...pagination } =
        companyBranchQuery.parse(req.query);
      return service.companyBranches(
        companyId,
        scopedPage(pagination, ['company branches', companyId, businessType]),
        businessType,
        selectedBranchId,
      );
    }, true),
  );
  router.get(
    businesses + '/:businessId',
    endpoint(
      req => service.business(businessParams.parse(req.params).businessId),
      false,
      data => ['BUSINESS_VIEW', data.id],
    ),
  );
  router.get(
    businesses + '/:businessId/branches',
    endpoint(req => {
      const { businessId } = businessParams.parse(req.params);
      return service.branches(
        businessId,
        scopedPage(paginationSchema.parse(req.query), [
          'business branches',
          businessId,
        ]),
      );
    }, true),
  );
  router.get(
    branches + '/:branchId',
    endpoint(
      req => service.branch(branchParams.parse(req.params).branchId),
      false,
      data => ['BRANCH_VIEW', data.id],
    ),
  );
  router.get(
    branches + '/:branchId/services',
    endpoint(req => {
      const { branchId } = branchParams.parse(req.params);
      const { search, ...pagination } = branchServiceQuery.parse(req.query);
      return service.services(
        branchId,
        scopedPage(pagination, [
          'branch services',
          branchId,
          ...(search ? [search] : []),
        ]),
        search,
      );
    }, true),
  );
  router.get(
    branches + '/:branchId/services/:serviceId',
    endpoint(
      req => {
        const { branchId, serviceId } = serviceParams.parse(req.params);
        return service.service(branchId, serviceId);
      },
      false,
      data => ['BRANCH_SERVICE_VIEW', data.branchServiceId],
    ),
  );
  return router;
}
