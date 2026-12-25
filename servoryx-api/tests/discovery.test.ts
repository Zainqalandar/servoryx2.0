import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, describe, test } from 'node:test';
import { Router } from 'express';
import { Types } from 'mongoose';
import request from 'supertest';
import { parseSearch } from '../src/modules/discovery/contracts';
import { cityBranchDto, cityServiceDto } from '../src/modules/discovery/dto';
import { directoryQuery, discoveryQuery } from '../src/modules/discovery/pipelines';
import { discoveryRoutes } from '../src/modules/discovery/routes';
import { createDiscoveryService } from '../src/modules/discovery/service';
import { moneyValue, normalizedKey } from '../src/shared/persistence/values';
import { databaseFixture } from './database/fixture';
import { fingerprint, graph } from './database/records';
import { fixture } from './helpers';

const root = '/api/v1/public';
const branches = root + '/branches';
const money = (amount: string, currencyCode = 'PKR') => ({
  amount,
  currencyCode,
});

test('Explore shuffles nationwide and boosts coverage, city and nearby cities without excluding the rest', async () => {
  const db = await databaseFixture();
  try {
    const app = fixture(
      Router().use(discoveryRoutes(createDiscoveryService(db.models))),
      { RATE_LIMIT_MAX: 1000 },
    ).app;
    const feed = (stream: 'branches' | 'services', params: object = {}) =>
      request(app).get(root + '/explore/feed/' + stream).query({ seed: 'feed-one', ...params });

    async function place(city: string, area: string, electrical = false) {
      const entry = await graph(db.models);
      entry.branch.city = city;
      entry.branch.serviceAreas = [area];
      await entry.branch.save();
      if (electrical) {
        await db.connection.collection('businesses').updateOne(
          { _id: entry.business._id }, { $set: { type: 'ELECTRICAL' } },
        );
      }
      return entry;
    }

    const homeArea = await place('Islamabad', 'F-10');
    const homeCity = await place('Islamabad', 'G-11');
    const nearby = await place('Rawalpindi', 'Satellite Town');
    const distant = await place('Karachi', 'Clifton');
    const legacy = await place('Unmapped Market City', 'Town Centre');
    const localElectrical = await place('Islamabad', 'F-10', true);
    const remoteElectrical = await place('Gwadar', 'Port Road', true);
    const foreign = await place('Islamabad', 'F-10');
    foreign.branch.countryCode = 'GB';
    await foreign.branch.save();
    const hidden = await place('Islamabad', 'F-10');
    hidden.offering.enabled = false;
    await hidden.offering.save();

    const mixed = [homeArea, homeCity, nearby, distant, legacy, localElectrical, remoteElectrical];
    for (const entry of [homeArea, homeCity, localElectrical, hidden]) {
      entry.service.name = 'Tap leak (indoor)';
      await entry.service.save();
    }
    const search = { issue: 'leaks', q: 'LEAK (indoor)', limit: 1 };
    const matches = (await feed('services', search).expect(200)).body.data;
    assert.deepEqual(matches.items[0].branchRating, { average: null, count: 0 });
    const nextSearch = { ...search, cursor: matches.page.nextCursor };
    assert.ok(nextSearch.cursor);
    const more = (await feed('services', nextSearch).expect(200)).body.data;
    assert.equal(more.page.hasMore, false);
    assert.deepEqual(new Set([matches.items[0].branchId, more.items[0].branchId]),
      new Set([homeArea.branch.id, homeCity.branch.id]));
    await feed('services', { ...nextSearch, q: 'tap' }).expect(400);
    await feed('services', { ...nextSearch, issue: 'drains' }).expect(400);
    await feed('services', { issue: 'unknown' }).expect(400);
    await feed('branches', search).expect(400);
    assert.deepEqual((await feed('services', { q: '.*' }).expect(200)).body.data.items, []);
    assert.equal((await feed('services', { q: homeArea.company.name }).expect(200)).body.data.items.length, mixed.length);
    type FeedItem = ReturnType<typeof cityBranchDto> | ReturnType<typeof cityServiceDto>;
    type FeedResult = { items: FeedItem[]; page: { nextCursor: string | null; hasMore: boolean } };
    const itemId = (item: FeedItem) => 'branchServiceId' in item ? item.branchServiceId : item.id;
    for (const stream of ['branches', 'services'] as const) {
      const ids = (entries: (typeof homeArea)[]) =>
        entries.map(entry => stream === 'branches' ? entry.branch.id : entry.offering.id);
      const unsigned: FeedResult = (await feed(stream).expect(200)).body.data;
      assert.deepEqual(new Set(unsigned.items.map(itemId)), new Set(ids(mixed)));
      assert.equal(unsigned.items.length, mixed.length);
      const reshuffled: FeedResult = (await feed(stream, { seed: 'feed-two' }).expect(200)).body.data;
      assert.notDeepEqual(reshuffled.items.map(itemId), unsigned.items.map(itemId));
      await feed(stream, { areaKey: 'f-10' }).expect(400);

      const settings = { cityKey: 'islamabad', areaKey: 'f-10', businessType: 'PLUMBING' };
      const personalized: FeedResult = (await feed(stream, settings).expect(200)).body.data;
      assert.deepEqual(personalized.items.slice(0, 3).map(itemId), ids([homeArea, nearby, homeCity]));
      assert.deepEqual(new Set(personalized.items.slice(3).map(itemId)), new Set(ids([distant, legacy])));
      const duplicateRequest: FeedResult = (await feed(stream, settings).expect(200)).body.data;
      assert.deepEqual(duplicateRequest.items.map(itemId), personalized.items.map(itemId));

      const first: FeedResult = (await feed(stream, { ...settings, limit: 1 }).expect(200)).body.data;
      let cursor = first.page.nextCursor;
      const output = first.items.map(itemId);
      assert.ok(cursor);
      for (const changes of [{ seed: 'other' }, { cityKey: 'karachi' }, { areaKey: 'g-11' }, { businessType: 'ELECTRICAL' }]) {
        await feed(stream, { ...settings, ...changes, cursor }).expect(400);
      }
      await feed(stream === 'branches' ? 'services' : 'branches', { ...settings, cursor }).expect(400);
      while (cursor) {
        const following: FeedResult = (await feed(stream, { ...settings, limit: 1, cursor }).expect(200)).body.data;
        output.push(...following.items.map(itemId));
        assert.ok(output.length <= personalized.items.length);
        cursor = following.page.nextCursor;
      }
      assert.deepEqual(output, personalized.items.map(itemId));

      const electrical: FeedResult = (await feed(stream, { cityKey: 'islamabad', businessType: 'ELECTRICAL' }).expect(200)).body.data;
      assert.deepEqual(electrical.items.map(itemId), ids([localElectrical, remoteElectrical]));
      const emptyLocal: FeedResult = (await feed(stream, { cityKey: 'skardu' }).expect(200)).body.data;
      assert.deepEqual(new Set(emptyLocal.items.map(itemId)), new Set(ids(mixed)));
    }
  } finally {
    await db.close();
  }
});
const filters = { businessType: 'PLUMBING', countryCode: 'PK' };
type Graph = Awaited<ReturnType<typeof graph>>;

describe('public discovery and profiles on isolated MongoDB', () => {
  let db: Awaited<ReturnType<typeof databaseFixture>>;
  let app: ReturnType<typeof fixture>['app'];

  before(async () => {
    db = await databaseFixture();
    const routes = Router().use(
      discoveryRoutes(createDiscoveryService(db.models)),
    );
    app = fixture(routes, { RATE_LIMIT_MAX: 1000 }).app;
  });
  after(async () => db?.close());

  const search = (query: object) =>
    request(app)
      .get(branches)
      .query({ ...filters, ...query });
  const company = (g: Graph) =>
    request(app).get(root + '/companies/' + g.company.id);
  const business = (g: Graph) =>
    request(app).get(root + '/businesses/' + g.business.id);
  const branch = (g: Graph) => request(app).get(branches + '/' + g.branch.id);
  const list = (g: Graph) =>
    request(app).get(branches + '/' + g.branch.id + '/services');
  const service = (g: Graph) =>
    request(app).get(
      branches + '/' + g.branch.id + '/services/' + g.service.id,
    );
  async function anotherBranch(g: Graph, overrides: object = {}) {
    const branch = await db.models.branches.create({
      ...g.branchInput,
      ...overrides,
    });
    await db.models.branchServices.create({
      branchId: branch._id,
      serviceId: g.service._id,
    });
    return branch;
  }
  async function place(g: Graph, city: string) {
    g.branch.city = city;
    await g.branch.save();
  }

  test('searches the Pakistan directory and pages a matching marker set independently', async () => {
    const plumbing = await graph(db.models);
    plumbing.company.name = 'Directory North Plumbing';
    await plumbing.company.save();
    await place(plumbing, 'Directory City');
    plumbing.branch.name = 'Market [Central]';
    await plumbing.branch.save();
    const otherCity = await anotherBranch(plumbing, {
      city: 'Other City',
      name: 'Market South',
    });
    const foreign = await anotherBranch(plumbing, {
      city: 'Directory City',
      countryCode: 'GB',
    });
    const hidden = await anotherBranch(plumbing, { city: 'Directory City' });
    hidden.active = false;
    await hidden.save();
    const invalidPin = await anotherBranch(plumbing, {
      city: 'Directory City',
      name: 'No pin branch',
    });
    await db.connection.collection('branches').updateOne(
      { _id: invalidPin._id },
      {
        $set: { location: { latitude: [24.9], longitude: 67 } },
      },
    );

    const electrical = await graph(db.models);
    await db.connection
      .collection('businesses')
      .updateOne(
        { _id: electrical.business._id },
        { $set: { type: 'ELECTRICAL' } },
      );
    await place(electrical, 'Directory City');
    const companyNameMatch = await graph(db.models);
    companyNameMatch.company.name = 'Directory City';
    await companyNameMatch.company.save();
    await place(companyNameMatch, 'Other City');
    const noOffer = await graph(db.models);
    await place(noOffer, 'Directory City');
    noOffer.offering.enabled = false;
    await noOffer.offering.save();
    const unverified = await graph(db.models);
    await place(unverified, 'Directory City');
    await db.connection
      .collection('companies')
      .updateOne(
        { _id: unverified.company._id },
        { $set: { verificationStatus: 'DRAFT' } },
      );

    const directory = (query: object) =>
      request(app)
        .get(root + '/branch-directory')
        .query(query);
    const first = (
      await directory({
        mode: 'search',
        q: ' DIRECTORY   city ',
        limit: 1,
      }).expect(200)
    ).body.data;
    assert.equal(first.match, 'city');
    assert.equal(first.city, 'Directory City');
    assert.equal(first.items.length, 1);
    assert.ok(first.page.nextCursor);
    const next = (
      await directory({
        mode: 'search',
        q: 'directory city',
        match: 'city',
        cursor: first.page.nextCursor,
      }).expect(200)
    ).body.data;
    const allCards = [...first.items, ...next.items];
    assert.deepEqual(
      new Set(allCards.map(item => item.id)),
      new Set([plumbing.branch.id, electrical.branch.id, invalidPin.id]),
    );
    assert.equal(
      allCards.find(item => item.id === invalidPin.id).location,
      null,
    );
    assert.deepEqual(
      new Set(allCards.map(item => item.business.type)),
      new Set(['PLUMBING', 'ELECTRICAL']),
    );
    assert.ok(
      !allCards.some(item =>
        [
          foreign.id,
          hidden.id,
          noOffer.branch.id,
          unverified.branch.id,
          companyNameMatch.branch.id,
        ].includes(item.id),
      ),
    );

    const pins = (
      await directory({
        mode: 'markers',
        q: 'Directory City',
        match: 'city',
        limit: 1,
      }).expect(200)
    ).body.data;
    const morePins = (
      await directory({
        mode: 'markers',
        q: 'Directory City',
        match: 'city',
        cursor: pins.page.nextCursor,
      }).expect(200)
    ).body.data;
    assert.deepEqual(
      new Set([...pins.items, ...morePins.items].map(item => item.id)),
      new Set([plumbing.branch.id, electrical.branch.id]),
    );
    assert.deepEqual(Object.keys(pins.items[0]).sort(), [
      'businessType',
      'city',
      'companyId',
      'companyName',
      'id',
      'location',
      'name',
    ]);
    await directory({
      mode: 'markers',
      q: 'Directory City',
      match: 'city',
      cursor: first.page.nextCursor,
    }).expect(400);
    await directory({
      mode: 'search',
      q: 'Other City',
      match: 'city',
      cursor: first.page.nextCursor,
    }).expect(400);
    await directory({
      mode: 'search',
      q: 'Directory City',
      cursor: first.page.nextCursor,
    }).expect(400);
    await directory({
      mode: 'search',
      q: 'Directory City',
      countryCode: 'GB',
    }).expect(400);

    const byCompany = (
      await directory({ mode: 'search', q: 'north Plumbing' }).expect(200)
    ).body.data;
    assert.equal(byCompany.match, 'text');
    assert.deepEqual(
      new Set(byCompany.items.map((item: { id: string }) => item.id)),
      new Set([plumbing.branch.id, otherCity.id, invalidPin.id]),
    );
    const byBranch = (
      await directory({ mode: 'search', q: '[central]' }).expect(200)
    ).body.data;
    assert.deepEqual(
      byBranch.items.map((item: { id: string }) => item.id),
      [plumbing.branch.id],
    );
    for (const q of ['.*', 'Test address', 'Fixture service']) {
      const none = (await directory({ mode: 'search', q }).expect(200)).body
        .data;
      assert.deepEqual(none.items, []);
    }
  });

  test('keeps a shuffled directory stable across pages and binds its cursor to the seed and category', async () => {
    const g = await graph(db.models);
    for (let i = 0; i < 6; i++)
      await anotherBranch(g, { name: 'Feed Branch ' + i });
    const feed = (query: object) =>
      request(app)
        .get(root + '/branch-directory')
        .query({ mode: 'feed', seed: 'directory-feed-1', ...query });
    const full = (await feed({ limit: 100 }).expect(200)).body.data;
    const first = (await feed({ limit: 3 }).expect(200)).body.data;
    assert.deepEqual((await feed({ limit: 3 }).expect(200)).body.data, first);
    const remaining = (
      await feed({ limit: 100, cursor: first.page.nextCursor }).expect(200)
    ).body.data;
    const ids = (items: { id: string }[]) => items.map(item => item.id);
    assert.deepEqual(
      ids([...first.items, ...remaining.items]),
      ids(full.items),
    );
    assert.equal(new Set(ids(full.items)).size, full.items.length);
    const reshuffled = (
      await feed({ limit: 100, seed: 'directory-feed-2' }).expect(200)
    ).body.data;
    assert.deepEqual(new Set(ids(reshuffled.items)), new Set(ids(full.items)));
    assert.notDeepEqual(ids(reshuffled.items), ids(full.items));
    await feed({
      seed: 'directory-feed-2',
      cursor: first.page.nextCursor,
    }).expect(400);
    await feed({
      businessType: 'PLUMBING',
      cursor: first.page.nextCursor,
    }).expect(400);
    await feed({ countryCode: 'GB' }).expect(400);
  });

  test('returns normalized location matches, saved markers, public profiles and a zero effective override', async () => {
    const g = await graph(db.models);
    g.company.employeeCount = 23;
    g.company.contactPhone = '+92 (21) 1234-567';
    await g.company.save();
    await place(g, 'City One');
    g.branch.serviceAreas = ['North  Side', 'Center'];
    await g.branch.save();
    g.offering.overridePrice = {
      amount: Types.Decimal128.fromString('0.00'),
      currencyCode: 'PKR',
    };
    await g.offering.save();
    const found = await search({
      countryCode: ' pk ',
      city: ' CITY   ONE ',
      serviceArea: ' north SIDE ',
    }).expect(200);
    assert.deepEqual(
      found.body.data.items.map((item: { id: string }) => item.id),
      [g.branch.id],
    );
    const branchDto = found.body.data.items[0];
    assert.deepEqual(branchDto.location, { latitude: 24.86, longitude: 67.01 });
    assert.deepEqual(branchDto.serviceAreas, ['North  Side', 'Center']);
    assert.equal(branchDto.timezone, 'Asia/Karachi');
    assert.equal(branchDto.workingHours.length, 7);
    assert.deepEqual(branchDto.rating, { count: 0, average: null });
    assert.equal(branchDto.servicePreview.branchServiceId, g.offering.id);
    assert.deepEqual(branchDto.servicePreview.effectivePrice, money('0.00'));
    assert.equal(branchDto.servicePreview.priceSource, 'OVERRIDE');
    const companyDto = (await company(g).expect(200)).body.data;
    assert.equal(companyDto.employeeCount, 23);
    assert.equal(companyDto.contactPhone, '+92211234567');
    assert.equal(companyDto.verified, true);
    assert.deepEqual(
      companyDto.businesses.map((item: { id: string }) => item.id),
      [g.business.id],
    );
    assert.equal(
      (await business(g).expect(200)).body.data.company.id,
      g.company.id,
    );
    assert.equal(
      (await branch(g).expect(200)).body.data.business.id,
      g.business.id,
    );
    assert.equal(
      (await list(g).expect(200)).body.data.items[0].serviceId,
      g.service.id,
    );
    const detail = (await service(g).expect(200)).body.data;
    assert.equal(detail.branchId, g.branch.id);
    assert.deepEqual(detail.effectivePrice, money('0.00'));
    assert.deepEqual(Object.keys(detail.image).sort(), [
      'assetId',
      'resourceType',
      'visibility',
    ]);
    for (const value of [branchDto, companyDto, detail]) {
      const json = JSON.stringify(value);
      for (const privateKey of [
        'ownerId',
        'credentialHash',
        'verificationStatus',
        'submissions',
        'grants',
        'sessions',
        'providerPublicId',
        'cityKey',
        'serviceAreaKeys',
        'basePrice',
        'overridePrice',
        '__v',
      ])
        assert.ok(!json.includes('"' + privateKey + '"'), privateKey);
    }
  });

  test('filters business type and coverage independently from rendering and validates exact query shape', async () => {
    const plumbing = await graph(db.models);
    await place(plumbing, 'Filter city');
    const electrical = await db.models.businesses.create({
      companyId: plumbing.company._id,
      type: 'ELECTRICAL',
      name: 'Electrical',
      description: 'Fixture',
    });
    const electricBranch = await db.models.branches.create({
      ...plumbing.branchInput,
      businessId: electrical._id,
      city: 'Filter city',
      serviceAreas: ['West'],
    });
    const img = await db.models.mediaAssets.create({
      assetId: randomUUID(),
      uploaderId: plumbing.owner._id,
      companyId: plumbing.company._id,
      purpose: 'SERVICE_IMAGE',
      resourceType: 'image',
      visibility: 'PUBLIC',
      mimeType: 'image/jpeg',
      bytes: 50,
    });
    const electricService = await db.models.services.create({
      businessId: electrical._id,
      name: 'Lighting',
      description: 'Fixture',
      basePrice: moneyValue.parse(money('75.00')),
      image: {
        assetId: img.assetId,
        resourceType: 'image',
        visibility: 'PUBLIC',
      },
    });
    await db.models.branchServices.create({
      branchId: electricBranch._id,
      serviceId: electricService._id,
    });
    const supported = await search({
      businessType: 'ELECTRICAL',
      city: 'filter city',
      serviceArea: 'west',
    }).expect(200);
    assert.deepEqual(
      supported.body.data.items.map((item: { id: string }) => item.id),
      [electricBranch.id],
    );
    const no = await search({
      city: 'Filter city',
      serviceArea: 'west',
    }).expect(200);
    assert.deepEqual(no.body.data, {
      items: [],
      page: { limit: 20, hasMore: false, nextCursor: null },
    });
    const wrongCountry = await search({
      countryCode: 'GB',
      city: 'Filter city',
    }).expect(200);
    assert.deepEqual(wrongCountry.body.data.items, []);
    await request(app).get(branches).query({ countryCode: 'PK' }).expect(400);
    for (const bad of [
      { businessType: 'ALL' },
      { countryCode: ['PK', 'GB'] },
      { city: ' ' },
      { limit: 101 },
      { lat: 24.86 },
    ])
      await search(bad).expect(400);

    const anotherCompany = await graph(db.models);
    const secondPlumbing = await anotherBranch(plumbing, {
      city: 'Second city',
    });
    const inactive = await anotherBranch(plumbing, { city: 'Hidden city' });
    inactive.active = false;
    await inactive.save();
    const listing = () =>
      request(app).get(`${root}/companies/${plumbing.company.id}/branches`);
    const first = (
      await listing()
        .query({ limit: 1, selectedBranchId: electricBranch.id })
        .expect(200)
    ).body.data;
    assert.deepEqual(first.summary, {
      total: 3,
      electrical: 1,
      plumbing: 2,
      cities: 2,
    });
    assert.equal(first.items[0].id, secondPlumbing.id);
    assert.equal(first.selected.id, electricBranch.id);
    assert.equal(first.selected.serviceCount, 1);
    assert.deepEqual(first.selected.location, {
      latitude: 24.86,
      longitude: 67.01,
    });
    const continuation = (
      await listing()
        .query({ limit: 1, cursor: first.page.nextCursor })
        .expect(200)
    ).body.data;
    assert.equal(continuation.items[0].id, electricBranch.id);
    await listing()
      .query({ businessType: 'PLUMBING', cursor: first.page.nextCursor })
      .expect(400);
    const allPlumbing = (
      await listing()
        .query({
          businessType: 'PLUMBING',
          selectedBranchId: anotherCompany.branch.id,
        })
        .expect(200)
    ).body.data;
    assert.deepEqual(
      allPlumbing.items.map((item: { id: string }) => item.id),
      [secondPlumbing.id, plumbing.branch.id],
    );
    assert.equal(allPlumbing.selected, null);
    assert.deepEqual(allPlumbing.summary, first.summary);
    await listing().query({ selectedBranchId: 'invalid' }).expect(400);
    await listing()
      .query({ selectedBranchId: inactive.id })
      .expect(200)
      .expect(({ body }) => assert.equal(body.data.selected, null));
  });

  test('uses stable keyset pages and binds cursors to the normalized filters or parent', async () => {
    const g = await graph(db.models);
    await place(g, 'Cursor Place');
    const a = await anotherBranch(g, { city: 'Cursor Place' });
    const b = await anotherBranch(g, { city: 'Cursor Place' });
    await db.connection.collection('branches').updateMany(
      {
        _id: { $in: [g.branch._id, a._id, b._id] },
      },
      { $set: { createdAt: new Date('2025-02-02T12:00:00.000Z') } },
    );
    const top = await search({ city: 'Cursor Place', limit: 1 }).expect(200);
    assert.deepEqual(
      top.body.data.items.map((item: { id: string }) => item.id),
      [b.id],
    );
    const next = await search({
      city: ' CURSOR   PLACE ',
      limit: 1,
      cursor: top.body.data.page.nextCursor,
    }).expect(200);
    assert.deepEqual(
      next.body.data.items.map((item: { id: string }) => item.id),
      [a.id],
    );
    const end = await search({
      city: 'Cursor Place',
      limit: 1,
      cursor: next.body.data.page.nextCursor,
    }).expect(200);
    assert.deepEqual(
      end.body.data.items.map((item: { id: string }) => item.id),
      [g.branch.id],
    );
    assert.equal(end.body.data.page.nextCursor, null);
    await search({
      city: 'Other city',
      cursor: top.body.data.page.nextCursor,
    }).expect(400);
    await search({
      city: 'Cursor Place',
      cursor: top.body.data.page.nextCursor.slice(0, -4),
    }).expect(400);
    const bp = root + '/businesses/' + g.business.id + '/branches';
    await request(app)
      .get(bp)
      .query({ cursor: top.body.data.page.nextCursor })
      .expect(400);
    const scoped = await request(app).get(bp).query({ limit: 2 }).expect(200);
    assert.deepEqual(
      scoped.body.data.items.map((item: { id: string }) => item.id),
      [b.id, a.id],
    );
    const remaining = await request(app)
      .get(bp)
      .query({ limit: 2, cursor: scoped.body.data.page.nextCursor })
      .expect(200);
    assert.deepEqual(
      remaining.body.data.items.map((item: { id: string }) => item.id),
      [g.branch.id],
    );
    assert.equal(remaining.body.data.page.hasMore, false);
  });

  test('requires an available offering at every public entry point', async () => {
    const conditions: (
      | 'company'
      | 'business'
      | 'branch'
      | 'service'
      | 'offering'
      | 'unverified'
    )[] = [
      'company',
      'business',
      'branch',
      'service',
      'offering',
      'unverified',
    ];
    for (const entry of conditions) {
      const g = await graph(db.models);
      const city = 'Hidden ' + entry;
      await place(g, city);
      if (entry === 'unverified') {
        // Only a disposable historical/corrupt fixture can now contain these descendants.
        await db.connection
          .collection('companies')
          .updateOne(
            { _id: g.company._id },
            { $set: { verificationStatus: 'PENDING_REVIEW' } },
          );
      } else if (entry === 'offering') {
        g.offering.enabled = false;
        await g.offering.save();
      } else {
        const parent = g[entry];
        parent.active = false;
        await parent.save();
      }
      assert.deepEqual(
        (await search({ city }).expect(200)).body.data.items,
        [],
      );
      await company(g).expect(404);
      await business(g).expect(404);
      await branch(g).expect(404);
      await list(g).expect(404);
      await service(g).expect(404);
    }
  });

  test('ignores cross-tenant references and refuses incompatible currency instead of relabelling price', async () => {
    const g = await graph(db.models);
    const other = await graph(db.models);
    await place(g, 'Integrity city');
    await service({ ...g, service: other.service }).expect(404);
    await db.connection
      .collection('branchServices')
      .updateOne(
        { _id: g.offering._id },
        { $set: { serviceId: other.service._id } },
      );
    assert.deepEqual(
      (await search({ city: 'Integrity city' }).expect(200)).body.data.items,
      [],
    );
    await company(g).expect(404);
    await db.connection.collection('branchServices').updateOne(
      { _id: g.offering._id },
      {
        $set: {
          serviceId: g.service._id,
          overridePrice: {
            amount: Types.Decimal128.fromString('0.00'),
            currencyCode: 'USD',
          },
        },
      },
    );
    await service(g).expect(404);
    await db.connection
      .collection('branches')
      .updateOne({ _id: g.branch._id }, { $set: { priceCurrencyCode: 'USD' } });
    const valid = await service(g).expect(200);
    assert.deepEqual(valid.body.data.effectivePrice, money('0.00', 'USD'));
    await db.connection
      .collection('branchServices')
      .updateOne(
        { _id: g.offering._id },
        { $set: { companyId: other.company._id } },
      );
    await branch(g).expect(404);
    await db.connection
      .collection('branches')
      .updateOne(
        { _id: g.branch._id },
        { $set: { companyId: other.company._id } },
      );
    await branch(g).expect(404);
  });

  test('excludes unavailable services before service pagination and reads truthful visible-rating summaries', async () => {
    const g = await graph(db.models);
    const another = await db.models.services.create({
      businessId: g.business._id,
      name: 'Second option',
      description: 'Fixture',
      basePrice: moneyValue.parse(money('55.00')),
      image: g.image,
    });
    const unavailable = await db.models.services.create({
      businessId: g.business._id,
      name: 'Unavailable newest',
      description: 'Fixture',
      basePrice: moneyValue.parse(money('99.00')),
      image: g.image,
    });
    await db.models.branchServices.create({
      branchId: g.branch._id,
      serviceId: another._id,
    });
    await db.models.branchServices.create({
      branchId: g.branch._id,
      serviceId: unavailable._id,
      enabled: false,
    });
    const first = await list(g).query({ limit: 1 }).expect(200);
    assert.equal(first.body.data.items[0].serviceId, another.id);
    const second = await list(g)
      .query({ limit: 1, cursor: first.body.data.page.nextCursor })
      .expect(200);
    assert.equal(second.body.data.items[0].serviceId, g.service.id);
    assert.equal(second.body.data.page.hasMore, false);
    for (const [stars, visible] of [
      [1, true],
      [5, true],
      [2, false],
    ] as const) {
      const inquiry = await db.models.inquiries.create({
        ...g.inquiryInput(),
        requestFingerprint: fingerprint,
      });
      const review = await db.models.reviews.create({
        inquiryId: inquiry._id,
        customerId: g.customer._id,
        stars,
        text: 'Private test source',
      });
      if (!visible) {
        review.moderationStatus = 'HIDDEN';
        await review.save();
      }
    }
    const feed = await request(app).get(root + '/explore/feed/services')
      .query({ seed: 'reviews', q: 'Second option' }).expect(200);
    const card = feed.body.data.items.find((item: { branchId: string }) => item.branchId === g.branch.id);
    assert.deepEqual(card.branchRating, { average: 3, count: 2 });
    assert.ok(!JSON.stringify(feed.body).includes('Private test source'));
    for (const endpoint of [company(g), business(g), branch(g)]) {
      const response = await endpoint.expect(200);
      assert.deepEqual(response.body.data.rating, { average: 3, count: 2 });
      assert.ok(!JSON.stringify(response.body).includes('Private test source'));
    }
  });

  test('searches the full eligible branch catalogue before paging and binds the cursor to the search', async () => {
    const g = await graph(db.models);
    for (const [name, enabled] of [
      ['Pipe repair', true],
      ['Pipe inspection', true],
      ['Pipe (internal)', false],
      ['Tap repair', true],
    ] as const) {
      const row = await db.models.services.create({
        businessId: g.business._id, name, description: 'Fixture',
        basePrice: moneyValue.parse(money('55.00')),
        image: g.image,
      });
      await db.models.branchServices.create({
        branchId: g.branch._id, serviceId: row._id, enabled,
      });
    }
    const first = (await list(g).query({ search: ' PIPE ', limit: 1 }).expect(200)).body.data;
    assert.match(first.items[0].name, /^Pipe (repair|inspection)$/);
    assert.ok(first.page.nextCursor);
    const rest = (await list(g).query({
      search: 'pipe', cursor: first.page.nextCursor, limit: 1,
    }).expect(200)).body.data;
    assert.deepEqual(
      [first.items[0].name, rest.items[0].name].sort(),
      ['Pipe inspection', 'Pipe repair'],
    );
    assert.equal(rest.page.hasMore, false);
    await list(g).query({ search: 'tap', cursor: first.page.nextCursor }).expect(400);
    for (const search of ['.*', 'internal']) {
      const response = await list(g).query({ search }).expect(200);
      assert.deepEqual(response.body.data.items, []);
    }
    assert.equal((await branch(g).expect(200)).body.data.id, g.branch.id);
  });

  test('uses bounded location and foreign lookup index plans on a representative saved dataset', async () => {
    const g = await graph(db.models);
    const now = new Date();
    const branchSource = g.branch.toObject();
    const data = Array.from({ length: 1600 }, (_, i) => {
      const location =
        i < 40
          ? { country: 'QA', city: i < 20 ? 'Plan city' : 'Other plan city' }
          : i < 840
          ? { country: 'PK', city: 'PK plan city ' + (i % 40) }
          : { country: 'GB', city: 'Baseline city ' + (i % 60) };
      const area = i % 4 === 0 ? 'Plan area' : 'Other area';
      return {
        ...branchSource,
        _id: new Types.ObjectId(),
        countryCode: location.country,
        city: location.city,
        cityKey: normalizedKey(location.city),
        serviceAreas: [area],
        serviceAreaKeys: [normalizedKey(area)],
        createdAt: new Date(now.getTime() - i * 1000),
        updatedAt: now,
      };
    });
    // Bulk insertion is confined to the database owned by this test fixture.
    await db.connection.collection('branches').insertMany(data);
    const offeringSource = g.offering.toObject();
    await db.connection.collection('branchServices').insertMany(
      data.slice(0, 840).map(row => ({
        ...offeringSource,
        _id: new Types.ObjectId(),
        branchId: row._id,
      })),
    );
    assert.equal(
      await db.models.branches.countDocuments({ countryCode: 'QA' }),
      40,
    );
    for (const geo of [
      {},
      { city: 'Plan city' },
      { serviceArea: 'Plan area' },
      { city: 'Plan city', serviceArea: 'Plan area' },
    ]) {
      const parsed = parseSearch({
        ...filters,
        countryCode: 'QA',
        limit: '3',
        ...geo,
      });
      const query = discoveryQuery(parsed.filters, parsed.page);
      const explanation = await db.models.branches
        .aggregate(query.pipeline)
        .hint(query.hint)
        .explain('executionStats');
      const asText = JSON.stringify(explanation);
      assert.ok(asText.includes('"indexName":"' + query.hint + '"'));
      assert.ok(!asText.includes('"stage":"COLLSCAN"'));
      assert.ok(!asText.includes('"stage":"SORT"'));
      assert.ok(!/"collectionScans":[1-9]/.test(asText));
      const cursor = explanation.stages?.find(
        (stage: Record<string, unknown>) => stage.$cursor,
      )?.$cursor;
      assert.ok(cursor && cursor.executionStats.totalDocsExamined <= 40);
      assert.ok(asText.includes('branchId_1_enabled_1'));
    }
    const found = await search({
      countryCode: 'QA',
      city: 'Plan city',
      serviceArea: 'Plan area',
      limit: 3,
    }).expect(200);
    assert.equal(found.body.data.items.length, 3);
    assert.equal(found.body.data.page.hasMore, true);
    const pkCount = await db.models.branches.countDocuments({
      countryCode: 'PK',
      active: true,
    });
    for (const scope of [
      { mode: 'feed', seed: 'explain' },
      { mode: 'search', match: 'city', q: 'pk plan city 0' },
      { mode: 'markers', match: 'city', q: 'pk plan city 0' },
    ] as const) {
      const query = directoryQuery(scope, { limit: 3, cursor: undefined });
      const plan = await db.models.branches
        .aggregate(query.pipeline)
        .hint(query.hint)
        .explain('executionStats');
      const explanation = JSON.stringify(plan);
      assert.ok(explanation.includes('"indexName":"' + query.hint + '"'));
      assert.ok(!explanation.includes('"stage":"COLLSCAN"'));
      const cursor = plan.stages?.find(
        (stage: Record<string, unknown>) => stage.$cursor,
      )?.$cursor;
      assert.ok(
        cursor &&
          cursor.executionStats.totalDocsExamined <=
            (scope.mode === 'feed' ? pkCount : 20),
      );
    }
  });

  test('uses supported cities independently of inventory and offers only eligible city coverage', async () => {
    const explore = (resource: string, params: object = {}) =>
      request(app).get(root + '/explore/' + resource).query(params);
    const ku = (await explore('cities', { q: '  MIRPURKHAS  ' }).expect(200)).body.data;
    assert.deepEqual(ku.items.map(({ key, name, region }: { key: string; name: string; region: string }) =>
      ({ key, name, region })), [{ key: 'mirpur-khas', name: 'Mirpur Khas', region: 'Sindh' }]);
    assert.equal(typeof ku.items[0].center.latitude, 'number');
    const coverage = (cityKey: string, q: string) =>
      request(app).get(root + '/branch-coverage-areas').query({ cityKey, q });
    const clifton = (await coverage('karachi', 'clifton').expect(200)).body.data;
    assert.deepEqual(clifton.items[0], { key: 'clifton', name: 'Clifton' });
    assert.deepEqual((await coverage('lahore', 'clifton').expect(200)).body.data.items, []);
    assert.deepEqual((await coverage('mirpurkhas', 'mirpur khas').expect(200)).body.data.items[0],
      { key: 'mirpur khas', name: 'Mirpur Khas' });
    await coverage('unknown', '').expect(400);
    assert.deepEqual((await explore('services', { cityKey: 'skardu' }).expect(200)).body.data.items, []);
    await explore('branches', { cityKey: 'unknown' }).expect(400);
    await explore('services', { cityKey: 'thatta', countryCode: 'GB' }).expect(400);
    await explore('services', { cityKey: 'thatta', limit: 31 }).expect(400);

    const plumbing = await graph(db.models);
    plumbing.branch.city = 'Thatta';
    plumbing.branch.address = 'Station Road';
    plumbing.branch.serviceAreas = ['Coastal Area', 'Station Road'];
    await plumbing.branch.save();
    plumbing.offering.overridePrice = moneyValue.parse(money('0.00'));
    await plumbing.offering.save();
    const local2 = await anotherBranch(plumbing, {
      city: 'Thatta', name: 'Another local branch', serviceAreas: ['Coastal Area'],
    });
    const foreign = await anotherBranch(plumbing, { city: 'Thatta', countryCode: 'GB', serviceAreas: ['Foreign area'] });
    await anotherBranch(plumbing, { city: 'Sukkur', serviceAreas: ['Coastal Area'] });
    const hidden = await graph(db.models);
    hidden.branch.city = 'Thatta';
    hidden.branch.serviceAreas = ['Private area'];
    await hidden.branch.save();
    await db.connection.collection('companies').updateOne(
      { _id: hidden.company._id }, { $set: { verificationStatus: 'PENDING_REVIEW' } },
    );
    const electrical = await graph(db.models);
    electrical.branch.city = 'Thatta';
    electrical.branch.serviceAreas = ['Coastal Area'];
    await electrical.branch.save();
    await db.connection.collection('businesses').updateOne(
      { _id: electrical.business._id }, { $set: { type: 'ELECTRICAL' } },
    );
    const area = { cityKey: ' THATTA ', areaKey: ' COASTAL   AREA ' };
    assert.deepEqual(
      (await explore('areas', { cityKey: 'thatta', q: 'coastal' }).expect(200)).body.data.items,
      [{ key: 'coastal area', name: 'Coastal Area' }],
    );
    assert.deepEqual(
      (await explore('areas', { cityKey: 'thatta', q: '.*' }).expect(200)).body.data.items,
      [],
    );
    const branches: ReturnType<typeof cityBranchDto>[] =
      (await explore('branches', area).expect(200)).body.data.items;
    assert.deepEqual(new Set(branches.map(item => item.id)),
      new Set([plumbing.branch.id, local2.id, electrical.branch.id]));
    assert.equal(branches.some(item => item.id === foreign.id), false);
    const station: ReturnType<typeof cityBranchDto>[] =
      (await explore('branches', { cityKey: 'thatta', areaKey: 'station road' }).expect(200)).body.data.items;
    assert.deepEqual(station.map(item => item.id), [plumbing.branch.id]);

    const first = (await explore('services', { ...area, limit: 1 }).expect(200)).body.data;
    const cursor = first.page.nextCursor;
    assert.ok(cursor);
    await explore('services', { cityKey: 'sukkur', cursor }).expect(400);
    await explore('branches', { ...area, cursor }).expect(400);
    await explore('services', { ...area, businessType: 'PLUMBING', cursor }).expect(400);
    const added = await anotherBranch(plumbing, { city: 'Thatta', serviceAreas: ['Coastal Area'] });
    const rest = (await explore('services', { ...area, cursor }).expect(200)).body.data;
    const offers = [...first.items, ...rest.items];
    assert.equal(offers.length, 3);
    assert.equal(new Set(offers.map(item => item.branchServiceId)).size, 3);
    assert.equal(offers.some(item => item.branchId === added.id), false);
    const localOffers = offers.filter(item => item.serviceId === plumbing.service.id);
    assert.equal(localOffers.length, 2);
    assert.deepEqual(localOffers.find(item => item.branchId === plumbing.branch.id).effectivePrice, money('0.00'));
    assert.deepEqual(localOffers.find(item => item.branchId === local2.id).effectivePrice, money('100.00'));
    const mixed: ReturnType<typeof cityServiceDto>[] = (await explore('services', area).expect(200)).body.data.items;
    assert.notEqual(mixed[0]?.companyId, mixed[1]?.companyId);
    assert.equal(mixed.some(item => item.branchId === added.id), true);
    assert.equal(offers.every(item => item.company.verified && item.city === 'Thatta'), true);

    plumbing.offering.enabled = false;
    await plumbing.offering.save();
    await service(plumbing).expect(404);
    const afterDisable: ReturnType<typeof cityServiceDto>[] =
      (await explore('services', { ...area, cursor }).expect(200)).body.data.items;
    assert.equal(afterDisable.some(item => item.branchServiceId === plumbing.offering.id), false);

    // Cross the dense-city threshold without changing eligible inventory.
    // The ordered global scan must still recheck the city and every parent.
    await db.connection.collection('branches').insertMany(
      Array.from({ length: 201 }, (_, index) => ({
        ...plumbing.branch.toObject(),
        _id: new Types.ObjectId(),
        name: 'No public offer ' + index,
      })),
    );
    await anotherBranch(plumbing, { city: 'Sukkur', serviceAreas: ['Coastal Area'] });
    const denseFirst = (await explore('services', { ...area, limit: 1 }).expect(200)).body.data;
    const denseNext = (await explore('services', {
      ...area, cursor: denseFirst.page.nextCursor,
    }).expect(200)).body.data;
    const denseOffers: ReturnType<typeof cityServiceDto>[] = [...denseFirst.items, ...denseNext.items];
    assert.equal(denseOffers.length, 3);
    assert.deepEqual(new Set(denseOffers.map(item => item.branchId)), new Set([
      added.id, local2.id, electrical.branch.id,
    ]));
  });
});
