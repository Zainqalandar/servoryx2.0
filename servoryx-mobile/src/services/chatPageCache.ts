import { z } from 'zod';
import { secureChatPages } from './storage';

const maxPages = 8;
const maxPageSize = 24 * 1024;
const maxSnapshotSize = 64 * 1024;
const maxAge = 7 * 24 * 60 * 60 * 1000;
const snapshot = z.object({
  binding: z.tuple([z.string(), z.string(), z.string()]),
  pages: z
    .array(z.object({
      key: z.array(z.string().nullable()),
      savedAt: z.number(),
      value: z.unknown(),
    }))
    .max(maxPages),
});
type Snapshot = z.infer<typeof snapshot>;
type CachedPage = Snapshot['pages'][number];
type PageKey = readonly (string | undefined)[];

let binding: Snapshot['binding'] | undefined;
let pages: CachedPage[] = [];
let queue: Promise<unknown> = Promise.resolve();
let saveQueued = false;

function enqueue<T>(work: () => Promise<T>) {
  const next = queue.then(work);
  queue = next.catch(() => undefined);
  return next;
}

function save() {
  if (saveQueued) return;
  saveQueued = true;
  enqueue(async () => {
    saveQueued = false;
    if (!binding) return;
    if (pages.length)
      await secureChatPages.write(JSON.stringify({ binding, pages }));
    else await secureChatPages.clear();
  }).catch(() => undefined);
}

const fresh = (page: CachedPage) => Date.now() - page.savedAt < maxAge;
const normalize = (key: PageKey) => key.map(part => part ?? null);

export async function openChatPageCache(
  accountId: string,
  role: string,
  installationId: string,
  restore: boolean,
  signal: AbortSignal,
) {
  const owner: Snapshot['binding'] = [accountId, role, installationId];
  let stored: Snapshot | undefined;
  if (restore) {
    try {
      const raw = await enqueue(() => secureChatPages.read());
      if (raw && raw.length <= maxSnapshotSize)
        stored = snapshot.safeParse(JSON.parse(raw)).data;
    } catch {
      // A missing cache falls back to the authorized network queries.
    }
  }
  if (signal.aborted) return;
  binding = owner;
  pages =
    stored && owner.every((part, index) => stored.binding[index] === part)
      ? stored.pages.filter(fresh)
      : [];
  if (stored && pages.length !== stored.pages.length) save();
}

export function closeChatPageCache() {
  binding = undefined;
  pages = [];
  return enqueue(() => secureChatPages.clear());
}

export function discardChatPages(prefix: readonly string[]) {
  const remaining = pages.filter(
    page => !prefix.every((part, index) => page.key[index] === part),
  );
  if (remaining.length === pages.length) return;
  pages = remaining;
  save();
}

export function readChatPage<T>(key: PageKey, schema: z.ZodType<T>) {
  const id = JSON.stringify(normalize(key));
  const page = pages.find(
    entry => JSON.stringify(entry.key) === id && fresh(entry),
  );
  return page ? schema.safeParse(page.value).data : undefined;
}

export function rememberChatPage(key: PageKey, value: unknown) {
  if (
    !binding ||
    key[1] !== binding[0] ||
    key[2] !== binding[1] ||
    !value ||
    JSON.stringify(value).length > maxPageSize
  )
    return;
  const normalized = normalize(key);
  const id = JSON.stringify(normalized);
  pages = [
    { key: normalized, value, savedAt: Date.now() },
    ...pages.filter(entry => JSON.stringify(entry.key) !== id && fresh(entry)),
  ];
  // Keep the inbox available even after opening several separate chats.
  const inbox = pages.find(entry => entry.key.includes('list'));
  while (
    pages.length > maxPages ||
    JSON.stringify({ binding, pages }).length > maxSnapshotSize
  ) {
    const oldest = pages.at(-1);
    if (oldest === inbox) pages.splice(pages.length - 2, 1);
    else pages.pop();
  }
  save();
}
