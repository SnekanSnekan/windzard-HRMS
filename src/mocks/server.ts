/**
 * In-memory stand-in for the REST API, used only in demo mode (src/lib/demo.js).
 *
 * Each resource registers a collection (src/mocks/collections.ts) under its API
 * path. The handler mirrors the real routes' contract: `{ message, data }`,
 * list = GET /api/x, create = POST /api/x, update = PUT /api/x with `_id` in the
 * body, delete = DELETE /api/x/:id. Data lives for the browser session only.
 */
import type { Envelope } from "@/lib/http";

export type MockDoc = { _id: string; createdAt: string; updatedAt: string; [key: string]: unknown };

type Messages = { list: string; create: string; update: string; delete: string };

type CollectionConfig = {
  seed: Array<Record<string, unknown>>;
  messages: Messages;
  /** Expand reference ids the way the real GET populates them */
  populate?: (doc: MockDoc) => MockDoc;
};

type Collection = CollectionConfig & { docs: MockDoc[] };

const collections = new Map<string, Collection>();
let counter = 0;

const newId = () => `${Date.now().toString(16)}${(counter++).toString(16).padStart(6, "0")}`.slice(-24).padStart(24, "0");

export function defineMockCollection(path: string, config: CollectionConfig) {
  const stamp = new Date().toISOString();
  collections.set(path, {
    ...config,
    docs: config.seed.map((doc, index) => ({
      _id: (doc._id as string) ?? newId(),
      // newest first, like the routes' sort({ createdAt: -1 })
      createdAt: new Date(Date.now() - index * 86_400_000).toISOString(),
      updatedAt: stamp,
      ...doc,
    })),
  });
}

/** Read a collection's raw documents (used to populate references in another collection). */
export const mockDocs = (path: string) => collections.get(path)?.docs ?? [];

/** A collection's populated view of one document (what its GET returns). */
export const mockPopulate = (path: string, doc: MockDoc) => collections.get(path)?.populate?.(doc) ?? doc;

/* ---------- custom routes (non-CRUD endpoints) ---------- */

export type MockRouteContext = {
  /** `:name` segments from the pattern */
  params: Record<string, string>;
  query: URLSearchParams;
  body: Record<string, unknown>;
};
type MockRoute = { method: string; pattern: string; handler: (context: MockRouteContext) => Envelope<unknown> };
const routes: MockRoute[] = [];

/**
 * Answer one method + path pattern (e.g. "GET /api/tasks/taskStats/:id") with a
 * handler. Checked before collections, so it can also override a collection's GET.
 * Throw `new MockError(message, status)` to answer like a failing route.
 */
export function defineMockRoute(method: string, pattern: string, handler: MockRoute["handler"]) {
  routes.push({ method, pattern: pattern.replace(/\/+$/, ""), handler });
}

export class MockError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

function matchRoute(method: string, pathname: string) {
  const parts = pathname.split("/");
  for (const route of routes) {
    if (route.method !== method) continue;
    const pattern = route.pattern.split("/");
    if (pattern.length !== parts.length) continue;
    const params: Record<string, string> = {};
    const ok = pattern.every((segment, index) => {
      if (segment.startsWith(":")) {
        params[segment.slice(1)] = decodeURIComponent(parts[index]);
        return true;
      }
      return segment === parts[index];
    });
    if (ok) return { route, params };
  }
  return null;
}

export const newMockId = () => newId();

const delay = <T,>(value: T) => new Promise<T>((resolve) => setTimeout(() => resolve(value), 200));

function resolve(url: string) {
  const pathname = url.split("?")[0].replace(/\/+$/, "");
  // longest registered prefix wins: /api/sales-tasks/status before /api/sales-tasks
  const match = [...collections.keys()]
    .sort((a, b) => b.length - a.length)
    .find((path) => pathname === path || pathname.startsWith(`${path}/`));
  if (!match) return null;
  const id = pathname.slice(match.length + 1) || undefined;
  return { collection: collections.get(match)!, id };
}

export async function handleMockRequest<T>(method: string, url: string, body?: unknown): Promise<Envelope<T>> {
  await import("./collections");
  const [pathname, search = ""] = url.split("?");
  const custom = matchRoute(method, pathname.replace(/\/+$/, ""));
  if (custom) {
    try {
      const result = custom.route.handler({
        params: custom.params,
        query: new URLSearchParams(search),
        body: (body ?? {}) as Record<string, unknown>,
      });
      return delay(result as Envelope<T>);
    } catch (error) {
      if (error instanceof MockError) {
        await delay(null);
        const { ApiError } = await import("@/lib/http");
        throw new ApiError(error.message, error.status);
      }
      throw error;
    }
  }
  const target = resolve(url);
  if (!target) {
    // Modules not rebuilt yet have no mock: answer like an empty API
    return delay({ message: "Demo mode: no data", data: [] as unknown as T });
  }

  const { collection, id } = target;
  const populate = (doc: MockDoc) => (collection.populate ? collection.populate(doc) : doc);
  const input = (body ?? {}) as Record<string, unknown>;
  const now = new Date().toISOString();

  switch (method) {
    case "GET": {
      const data = id ? collection.docs.find((doc) => doc._id === id) ?? null : collection.docs.map(populate);
      return delay({ message: collection.messages.list, data: (data && !Array.isArray(data) ? populate(data) : data) as T });
    }
    case "POST": {
      const doc: MockDoc = { ...input, _id: newId(), createdAt: now, updatedAt: now };
      collection.docs.unshift(doc);
      return delay({ message: collection.messages.create, data: populate(doc) as T });
    }
    case "PUT": {
      const doc = collection.docs.find((item) => item._id === input._id);
      if (doc) Object.assign(doc, input, { updatedAt: now });
      return delay({ message: collection.messages.update, data: (doc ? populate(doc) : null) as T });
    }
    case "DELETE": {
      const index = collection.docs.findIndex((doc) => doc._id === (id ?? input._id));
      const [removed] = index >= 0 ? collection.docs.splice(index, 1) : [null];
      return delay({ message: collection.messages.delete, data: removed as T });
    }
    default:
      throw new Error(`Unsupported method ${method}`);
  }
}
