import { Router, type Request, type RequestHandler } from 'express';
import { z } from 'zod';
import { success } from '../../shared/contracts';
import { parsePagination } from '../../shared/pagination';
import { accessDenied, type Actor } from '../access/policy';
import {
  branchInput,
  branchParams,
  branchPatch,
  businessInput,
  businessParams,
  businessPatch,
  offeringInput,
  offeringParams,
  serviceInput,
  serviceParams,
  servicePatch,
} from './contracts';
import type { createCatalogueService } from './service';

const empty = z.strictObject({});

export function catalogueRoutes(
  catalogue: ReturnType<typeof createCatalogueService>,
  authenticate: (header: string | undefined) => Promise<Actor>,
  role: 'OWNER' | 'MANAGER' = 'OWNER',
) {
  const router = Router();
  const businesses = '/' + role.toLowerCase() + '/businesses';
  const business = businesses + '/:businessId';
  const branches = business + '/branches';
  const branch = branches + '/:branchId';
  const services = business + '/services';
  const service = services + '/:serviceId';
  const offerings = branch + '/services';
  const offering = offerings + '/:serviceId';
  const categories = business + '/service-categories';
  const serviceOptions = branch + '/service-options';

  function endpoint(
    work: (actor: Actor, req: Request) => Promise<unknown>,
    status = 200,
    paged = false,
  ): RequestHandler {
    return async (req, res) => {
      const actor = await authenticate(req.get('authorization'));
      if (actor.role !== role) throw accessDenied();
      if (!paged) empty.parse(req.query);
      if (
        ['GET', 'HEAD', 'DELETE'].includes(req.method) &&
        req.body !== undefined
      )
        empty.parse(req.body);
      const data = await work(actor, req);
      if (status === 204) res.status(status).end();
      else res.status(status).json(success(req, data));
    };
  }

  if (role === 'OWNER') {
    router.get(
      businesses,
      endpoint(
        (actor, req) =>
          catalogue.listBusinesses(actor, parsePagination(req.query)),
        200,
        true,
      ),
    );
    router.post(
      businesses,
      endpoint(
        (actor, req) =>
          catalogue.createBusiness(actor, businessInput.parse(req.body)),
        201,
      ),
    );
    router.get(
      business,
      endpoint((actor, req) =>
        catalogue.getBusiness(actor, businessParams.parse(req.params)),
      ),
    );
    router.patch(
      business,
      endpoint((actor, req) =>
        catalogue.updateBusiness(
          actor,
          businessParams.parse(req.params),
          businessPatch.parse(req.body),
        ),
      ),
    );
    router.delete(
      business,
      endpoint(
        (actor, req) =>
          catalogue.deactivateBusiness(actor, businessParams.parse(req.params)),
        204,
      ),
    );
  }

  router.get(
    branches,
    endpoint(
      (actor, req) =>
        catalogue.listBranches(
          actor,
          businessParams.parse(req.params),
          parsePagination(req.query),
        ),
      200,
      true,
    ),
  );
  if (role === 'OWNER')
    router.post(
      branches,
      endpoint(
        (actor, req) =>
          catalogue.createBranch(
            actor,
            businessParams.parse(req.params),
            branchInput.parse(req.body),
          ),
        201,
      ),
    );
  router.get(
    branch,
    endpoint((actor, req) =>
      catalogue.getBranch(actor, branchParams.parse(req.params)),
    ),
  );
  router.patch(
    branch,
    endpoint((actor, req) =>
      catalogue.updateBranch(
        actor,
        branchParams.parse(req.params),
        branchPatch.parse(req.body),
      ),
    ),
  );
  if (role === 'OWNER')
    router.delete(
      branch,
      endpoint(
        (actor, req) =>
          catalogue.deactivateBranch(actor, branchParams.parse(req.params)),
        204,
      ),
    );

  router.get(
    services,
    endpoint(
      (actor, req) =>
        catalogue.listServices(
          actor,
          businessParams.parse(req.params),
          parsePagination(req.query),
        ),
      200,
      true,
    ),
  );
  router.post(
    services,
    endpoint(
      (actor, req) =>
        catalogue.saveService(
          actor,
          businessParams.parse(req.params),
          serviceInput.parse(req.body),
        ),
      201,
    ),
  );
  router.get(
    service,
    endpoint((actor, req) =>
      catalogue.getService(actor, serviceParams.parse(req.params)),
    ),
  );
  router.patch(
    service,
    endpoint((actor, req) => {
      const params = serviceParams.parse(req.params);
      return catalogue.saveService(
        actor,
        params,
        servicePatch.parse(req.body),
        params.serviceId,
      );
    }),
  );
  router.delete(
    service,
    endpoint(
      (actor, req) =>
        catalogue.deactivateService(actor, serviceParams.parse(req.params)),
      204,
    ),
  );

  router.get(
    categories,
    endpoint(
      (actor, req) =>
        catalogue.listCategories(
          actor,
          businessParams.parse(req.params),
          parsePagination(req.query),
        ),
      200,
      true,
    ),
  );
  router.get(
    offerings,
    endpoint(
      (actor, req) =>
        catalogue.listOfferings(
          actor,
          branchParams.parse(req.params),
          parsePagination(req.query),
        ),
      200,
      true,
    ),
  );
  if (role === 'MANAGER') {
    router.get(
      serviceOptions,
      endpoint(
        (actor, req) =>
          catalogue.listBranchServiceOptions(
            actor,
            branchParams.parse(req.params),
            parsePagination(req.query),
          ),
        200,
        true,
      ),
    );
    router.get(
      serviceOptions + '/:serviceId',
      endpoint((actor, req) =>
        catalogue.getBranchServiceOption(
          actor,
          offeringParams.parse(req.params),
        ),
      ),
    );
  }
  router.get(
    offering,
    endpoint((actor, req) =>
      catalogue.getOffering(actor, offeringParams.parse(req.params)),
    ),
  );
  router.put(offering, async (req, res) => {
    const actor = await authenticate(req.get('authorization'));
    if (actor.role !== role) throw accessDenied();
    empty.parse(req.query);
    const result = await catalogue.saveOffering(
      actor,
      offeringParams.parse(req.params),
      offeringInput.parse(req.body),
    );
    res.status(result.created ? 201 : 200).json(success(req, result.data));
  });
  return router;
}
