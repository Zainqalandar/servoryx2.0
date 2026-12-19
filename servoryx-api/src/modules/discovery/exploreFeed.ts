import { z } from 'zod';
import { AppError } from '../../shared/errors';
import type { PageDto } from '../../shared/pagination';
import { discoveryCursorScope, exploreFeedQuery } from './contracts';
import { exploreCity, nearbyExploreCityKeys } from './exploreCities';

export type ExploreFeedStream = 'branches' | 'services';
export type ExploreBandFilter = {
  cityKey?: { $in: string[] } | { $nin: string[] };
  serviceAreaKeys?: string | { $ne: string };
};
const position = z.union([
  z.string().regex(/^[a-f0-9]{24}$/),
  z.literal(false), // This band is exhausted or absent.
  z.null(), // No item in this band has been consumed.
]);
const cursorState = z.tuple([
  z.number().int().min(0),
  z.number().int().min(0).max(3),
  z.tuple([position, position, position, position]),
]);
type FeedCursor = z.infer<typeof cursorState>;
type Band = 0 | 1 | 2 | 3;
const areaBand = 0;
const cityBand = 1;
const nearbyBand = 2;
const nationalBand = 3;

function encode(state: FeedCursor) {
  return Buffer.from(JSON.stringify(state)).toString('base64url');
}

function decode(token: string, prefix: string): FeedCursor {
  try {
    if (!token.startsWith(prefix)) throw new Error('Different feed scope');
    const payload = token.slice(prefix.length);
    const parsed = cursorState.parse(
      JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')),
    );
    if (parsed[0] > Date.now() || encode(parsed) !== payload)
      throw new Error('Invalid position');
    return parsed;
  } catch {
    throw new AppError(400, 'VALIDATION_ERROR', 'Use the cursor with the same Explore feed settings.');
  }
}

export function parseExploreFeed(input: unknown, stream: ExploreFeedStream) {
  const { cityKey, areaKey, businessType, seed, cursor, limit, q, issue } =
    exploreFeedQuery.parse(input);
  if (stream === 'branches' && (q || issue))
    throw new AppError(400, 'VALIDATION_ERROR', 'Search filters apply to services only.');
  const city = cityKey ? exploreCity(cityKey) : undefined;
  const nearby = city ? nearbyExploreCityKeys(city.key) : [];
  const bands: Array<ExploreBandFilter | undefined> = [
    city && areaKey
      ? { cityKey: { $in: city.branchKeys }, serviceAreaKeys: areaKey }
      : undefined,
    city
      ? {
          cityKey: { $in: city.branchKeys },
          ...(areaKey ? { serviceAreaKeys: { $ne: areaKey } } : {}),
        }
      : undefined,
    nearby.length ? { cityKey: { $in: nearby } } : undefined,
    city ? { cityKey: { $nin: [...city.branchKeys, ...nearby] } } : {},
  ];
  const order: Band[] = !city
    ? [nationalBand]
    : [areaKey ? areaBand : cityBand, nearbyBand, cityBand, nationalBand];
  const prefix = discoveryCursorScope([
    'explore-feed-v1', stream, seed, cityKey, areaKey, businessType, bands,
    ...(q || issue ? [q, issue] : []),
  ]);
  const state: FeedCursor = cursor
    ? decode(cursor, prefix)
    : [Date.now(), 0, [null, null, null, null]];

  return {
    bands, order, prefix, state, seed, businessType, q, issue,
    anchor: new Date(state[0]),
    limit: limit ?? (stream === 'services' ? 12 : 20),
  };
}

export type ExploreFeedInput = ReturnType<typeof parseExploreFeed>;

/** Merge separately shuffled, disjoint bands without moving a consumed keyset. */
export async function blendExploreFeed<Row extends {_id: { toString(): string }}, Dto>(
  input: ExploreFeedInput,
  read: (filter: ExploreBandFilter, afterId: string | undefined) => Promise<Row[]>,
  dto: (row: Row) => Dto,
): Promise<PageDto<Dto>> {
  const { bands, order, limit, prefix, state } = input;
  const [anchor, initialTurn, ownPositions] = state;
  const positions: FeedCursor[2] = [...ownPositions];
  const pending = new Map<Band, Row[]>();
  let turn = initialTurn % order.length;

  async function next() {
    for (let step = 0; step < order.length; step++) {
      const band = order[turn]!;
      turn = (turn + 1) % order.length;
      const filter = bands[band];
      const afterId = positions[band];
      if (!filter || afterId === false) continue;
      const rows = pending.get(band) ?? await read(filter, afterId ?? undefined);
      pending.set(band, rows);
      const row = rows.shift();
      if (row) {
        positions[band] = row._id.toString();
        return row;
      }
      positions[band] = false;
    }
    return undefined;
  }

  const items: Dto[] = [];
  while (items.length < limit) {
    const row = await next();
    if (!row) break;
    items.push(dto(row));
  }
  // Page lookahead may load another band, but must not consume it in the cursor.
  const checkpoint: FeedCursor = [anchor, turn, [...positions]];
  const hasMore = items.length === limit && (await next()) !== undefined;
  return {
    items,
    page: { limit, hasMore, nextCursor: hasMore ? prefix + encode(checkpoint) : null },
  };
}
