import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { cpus, platform, release } from 'node:os';
import { performance } from 'node:perf_hooks';
import { z } from 'zod';
import { startAcceptanceDemo } from '../tests/acceptance/demo';

const id = z.object({ id: z.string().min(1) });
const page = <T extends z.ZodType>(item: T) =>
  z.object({ items: z.array(item) });
const offering = z.object({ branchServiceId: z.string().min(1) });
const inquiry = z.object({ inquiry: id });
const dayMs = 86_400_000;
const parallelism = 20;

type Sample = {
  label: string;
  elapsedMs: number;
  status: number | null;
  correct: boolean;
};

function report(
  criterion: string,
  samples: Sample[],
  limitMs: number,
  required: number,
) {
  const times = samples.map((sample) => sample.elapsedMs).sort((a, b) => a - b);
  const correct = samples.filter((sample) => sample.correct);
  const onTime = correct.filter((sample) => sample.elapsedMs < limitMs);
  const passed = onTime.length >= required;
  console.log(
    JSON.stringify({
      criterion,
      passed,
      samples: samples.length,
      correct: correct.length,
      belowLimit: onTime.length,
      required,
      limitMs,
      p95Ms: Math.round(times[Math.ceil(times.length * 0.95) - 1]!),
      maxMs: Math.round(times.at(-1)!),
      missed: samples
        .filter((sample) => !sample.correct || sample.elapsedMs >= limitMs)
        .map(({ label, status, elapsedMs }) => ({
          label,
          status,
          elapsedMs: Math.round(elapsedMs),
        })),
    }),
  );
  if (!passed) process.exitCode = 1;
}

// Fixed simultaneous waves make the peak number of in-flight requests explicit.
async function waves<T>(work: Array<() => Promise<T>>, width: number) {
  const results: T[] = [];
  for (let offset = 0; offset < work.length; offset += width)
    results.push(
      ...(await Promise.all(
        work.slice(offset, offset + width).map((run) => run()),
      )),
    );
  return results;
}

async function main() {
  const demo = await startAcceptanceDemo();
  try {
    async function request(path: string, token?: string, body?: object) {
      return fetch(demo.origin + '/api/v1' + path, {
        method: body ? 'POST' : 'GET',
        headers: {
          ...(token ? { Authorization: 'Bearer ' + token } : {}),
          ...(body ? { 'Content-Type': 'application/json' } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
        signal: AbortSignal.timeout(12_000),
      });
    }

    async function measure<T extends z.ZodType>(
      label: string,
      path: string,
      expectedStatus: number,
      schema: T,
      options: {
        token?: string | undefined;
        body?: object;
        matches?: (data: z.output<T>) => boolean;
      } = {},
    ): Promise<{ sample: Sample; data: z.output<T> | undefined }> {
      const start = performance.now();
      let status: number | null = null;
      try {
        const response = await request(path, options.token, options.body);
        status = response.status;
        const payload: unknown = await response.json();
        const elapsedMs = performance.now() - start;
        const envelope = z
          .object({ data: z.unknown().optional(), error: z.unknown().optional() })
          .safeParse(payload);
        const parsed = schema.safeParse(
          expectedStatus < 400 ? envelope.data?.data : envelope.data?.error,
        );
        const correct =
          envelope.success &&
          status === expectedStatus &&
          parsed.success &&
          (options.matches?.(parsed.data) ?? true);
        return {
          sample: { label, status, elapsedMs, correct },
          data: correct && parsed.success ? parsed.data : undefined,
        };
      } catch {
        return {
          data: undefined,
          sample: {
            label,
            status,
            elapsedMs: performance.now() - start,
            correct: false,
          },
        };
      }
    }

    async function signIn(key: string, audience: 'CUSTOMER' | 'COMPANY') {
      const response = await request('/auth/login', undefined, {
        email: key + '@demo.servoryx.test',
        password: demo.password,
        audience,
      });
      assert.equal(response.status, 200, 'Synthetic login');
      return z
        .object({ data: z.object({ accessToken: z.string() }) })
        .parse(await response.json()).data.accessToken;
    }

    const { models } = demo;
    const [clifton, saddar, f10, harbor, meridian, firstCustomer] =
      await Promise.all([
        models.branches.findOne({ name: 'Karachi Clifton' }).orFail(),
        models.branches.findOne({ name: 'Karachi Saddar' }).orFail(),
        models.branches.findOne({ name: 'Islamabad F-10' }).orFail(),
        models.companies.findOne({ name: 'Demo Harbor Plumbing' }).orFail(),
        models.companies.findOne({ name: 'Demo Meridian Electrical' }).orFail(),
        models.accounts
          .findOne({ normalizedEmail: 'customer@demo.servoryx.test' })
          .orFail(),
      ]);
    const [plumbing, electrical, existing] = await Promise.all([
      models.branchServices.findOne({ branchId: clifton._id }).orFail(),
      models.branchServices.findOne({ branchId: saddar._id }).orFail(),
      models.inquiries
        .findOne({ branchId: clifton._id, customerId: firstCustomer._id })
        .orFail(),
    ]);
    const customers = [
      await signIn('customer', 'CUSTOMER'),
      await signIn('customer-two', 'CUSTOMER'),
    ];
    const owner = await signIn('owner-plumbing', 'COMPANY');
    const otherOwner = await signIn('owner-electrical', 'COMPANY');
    const manager = await signIn('manager', 'COMPANY');
    const admin = await signIn('admin', 'COMPANY');
    console.log(
      JSON.stringify({
        environment: {
          node: process.version,
          host: platform() + ' ' + release(),
          cpu: cpus()[0]?.model,
          logicalCpus: cpus().length,
          network:
            'HTTP loopback with real Express, single-node MongoDB replica set',
          rateLimit: '1,000 requests/minute on the shared test IP',
        },
        datasetBeforeTimedRequests: {
          accounts: await models.accounts.countDocuments(),
          companies: await models.companies.countDocuments(),
          businesses: await models.businesses.countDocuments(),
          branches: await models.branches.countDocuments(),
          services: await models.services.countDocuments(),
          branchServices: await models.branchServices.countDocuments(),
          inquiries: await models.inquiries.countDocuments(),
          messages: await models.messages.countDocuments(),
          reviews: await models.reviews.countDocuments(),
        },
      }),
    );

    const search =
      '/public/branches?countryCode=PK&city=Karachi&businessType=PLUMBING';
    const profile = '/public/companies/' + harbor.id;
    const catalogue = `/public/branches/${clifton.id}/services`;
    const reads: Array<() => Promise<{ sample: Sample }>> = [
      () =>
        measure('search', search, 200, page(id), {
          matches: (data) =>
            data.items.some((branch) => branch.id === clifton.id),
        }),
      () =>
        measure('profile', profile, 200, id, {
          matches: (data) => data.id === harbor.id,
        }),
      () =>
        measure('catalogue', catalogue, 200, page(offering), {
          matches: (data) =>
            data.items.some(
              (service) => service.branchServiceId === plumbing.id,
            ),
        }),
    ];
    // Warm each read once outside the sample; the load itself is 34/33/33.
    const warmup = await Promise.all(reads.map((read) => read()));
    for (const { sample } of warmup)
      assert.ok(sample.correct, `Warmup ${sample.label} failed (HTTP ${sample.status}).`);
    const discovery = await waves(
      Array.from({ length: 100 }, (_, i) => reads[i % reads.length]!),
      parallelism,
    );
    report(
      'PER-01 search/profile/catalogue, 20 concurrent',
      discovery.map((result) => result.sample),
      2000,
      95,
    );

    const until = (Math.floor(Date.now() / dayMs) + 1) * dayMs;
    const from = new Date(until - 30 * dayMs);
    const to = new Date(until);
    const period = `?from=${from.toISOString().slice(0, 10)}&to=${to
      .toISOString()
      .slice(0, 10)}`;
    const analytics = '/company/analytics/';
    const dashboard = analytics + 'COMPANY/' + harbor.id + period;
    const expectedInquiries = await models.inquiries.countDocuments({
      companyId: harbor._id,
      createdAt: { $gte: from, $lt: to },
    });
    const dashboardSchema = z.object({
      scope: id,
      inquiries: z.number(),
      enabledServices: z.number(),
      trend: z.array(z.object({ inquiries: z.number() })).length(30),
    });
    const metrics = await waves(
      Array.from(
        { length: 20 },
        () => () =>
          measure('company dashboard', dashboard, 200, dashboardSchema, {
            token: owner,
            matches: (data) =>
              data.scope.id === harbor.id &&
              data.inquiries === expectedInquiries &&
              data.enabledServices === 2 &&
              data.trend.reduce((total, day) => total + day.inquiries, 0) ===
                expectedInquiries,
          }),
      ),
      1,
    );
    report(
      'PER-03 API leg only (not screen render)',
      metrics.map((result) => result.sample),
      3000,
      19,
    );

    const openings = await waves(
      Array.from(
        { length: 50 },
        (_, i) => () =>
          measure('open inquiry', '/inquiries', 201, inquiry, {
            token: customers[i % 2],
            body: {
              branchServiceId: i % 2 === 0 ? plumbing.id : electrical.id,
              requestKey: randomUUID(),
              body: 'Synthetic performance inquiry.',
            },
          }),
      ),
      parallelism,
    );
    // Still attempt 50 text writes if a creation fails; the fallback is a seeded
    // conversation belonging to the same synthetic Customer.
    const messages = await waves(
      openings.map(
        (result, i) => () =>
          measure(
            'post text',
          `/inquiries/${result.data?.inquiry.id ?? existing.id}/messages`,
            201,
            id,
            {
              token: result.data ? customers[i % 2] : customers[0],
              body: {
                kind: 'TEXT',
                requestKey: randomUUID(),
                body: 'Synthetic performance message.',
              },
            },
          ),
      ),
      parallelism,
    );
    assert.equal(
      new Set(
        openings.flatMap((entry) =>
          entry.data ? [entry.data.inquiry.id] : [],
        ),
      ).size,
      openings.filter((entry) => entry.data).length,
      'New inquiry IDs must be unique',
    );
    assert.equal(
      new Set(messages.flatMap((entry) => (entry.data ? [entry.data.id] : [])))
        .size,
      messages.filter((entry) => entry.data).length,
      'New message IDs must be unique',
    );
    report(
      'PER-02 50 inquiries + 50 text messages, peak 20 concurrent, no uploads',
      [...openings, ...messages].map((result) => result.sample),
      3000,
      95,
    );

    const cliftonPath = `/businesses/${clifton.businessId}/branches/${clifton.id}`;
    const saddarPath = `/businesses/${saddar.businessId}/branches/${saddar.id}`;
    const f10Path = `/businesses/${f10.businessId}/branches/${f10.id}`;
    const history = '/inquiries/' + existing.id + '/messages';
    const cases = [
      ['Customer own account', '/me', customers[0], 200],
      ['Customer own history', history, customers[0], 200],
      ['Other Customer history denied', history, customers[1], 404],
      ['Owner own history', history, owner, 200],
      ['Other Owner history denied', history, otherOwner, 404],
      ['Admin cannot browse private history', history, admin, 404],
      ['Owner own company', '/owner/company', owner, 200],
      ['Owner own branch', '/owner' + cliftonPath, owner, 200],
      ['Owner cross-tenant branch denied', '/owner' + saddarPath, owner, 404],
      ['Other Owner own branch', '/owner' + saddarPath, otherOwner, 200],
      [
        'Manager assigned business branch',
        '/manager' + cliftonPath,
        manager,
        200,
      ],
      ['Manager assigned single branch', '/manager' + saddarPath, manager, 200],
      ['Manager unassigned branch denied', '/manager' + f10Path, manager, 404],
      ['Manager scoped inquiry history', history, manager, 200],
      [
        'Manager inherited analytics',
        analytics + 'BRANCH/' + clifton.id + period,
        manager,
        200,
      ],
      ['Manager company analytics denied', dashboard, manager, 403],
      ['Non-Admin overview denied', '/admin/overview', owner, 403],
      ['Admin overview', '/admin/overview', admin, 200],
      ['Admin reports', '/admin/reports', admin, 200],
      ['Anonymous protected request denied', '/me', undefined, 401],
    ] as const;
    const protectedRequests = await waves(
      cases.map(
        ([label, path, token, status]) =>
          () =>
            measure(
              label,
              path,
              status,
              status >= 400 ? z.object({ code: z.string() }) : z.object({}),
              { token },
            ),
      ),
      1,
    );
    report(
      'PER-04 role/scope decisions',
      protectedRequests.map((result) => result.sample),
      2000,
      20,
    );
  } finally {
    await demo.close();
  }
}

void main().catch((error) => {
  if (error instanceof assert.AssertionError) console.error(error.message);
  else console.error('Acceptance measurement could not complete.');
  process.exitCode = 1;
});
