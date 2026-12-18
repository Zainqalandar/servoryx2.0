import type { IndexSpec } from '../../shared/persistence/definition';

export const discoveryIndex = {
  country: 'discovery_country',
  city: 'discovery_country_city',
  area: 'discovery_country_area',
  cityArea: 'discovery_country_city_area',
  offerBranch: 'branchId_1_enabled_1_createdAt_-1__id_-1',
  // Earlier demo databases may have the same index name with an extra branch key.
  offerFeed: 'discovery_offer_feed_v2',
} as const;

export const exploreOfferIndex: IndexSpec = [
  { createdAt: -1, _id: -1 },
  { name: discoveryIndex.offerFeed, partialFilterExpression: { enabled: true } },
];

const active = { partialFilterExpression: { active: true } };
export const discoveryIndexes: IndexSpec[] = [
  [
    { countryCode: 1, createdAt: -1, _id: -1 },
    { name: discoveryIndex.country, ...active },
  ],
  [
    { countryCode: 1, cityKey: 1, createdAt: -1, _id: -1 },
    { name: discoveryIndex.city, ...active },
  ],
  [
    { countryCode: 1, serviceAreaKeys: 1, createdAt: -1, _id: -1 },
    { name: discoveryIndex.area, ...active },
  ],
  [
    { countryCode: 1, cityKey: 1, serviceAreaKeys: 1, createdAt: -1, _id: -1 },
    { name: discoveryIndex.cityArea, ...active },
  ],
];
