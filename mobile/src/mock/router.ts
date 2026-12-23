// The demo engine's router. Each domain file in src/mock registers handlers for the HRMS paths it
// emulates; src/mock/index.ts imports them all. A handler gets the parsed request and returns the
// JSON the real route would return (`{ data, message, total? }`) or an error status.

export type MockMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export type MockRequest = {
  method: MockMethod;
  path: string;
  /** Path segments captured by `:name` in the pattern. */
  params: Record<string, string>;
  query: URLSearchParams;
  body: unknown;
};

export type MockResponse = { status: number; body: { message?: string; [k: string]: unknown } };
export type MockHandler = (req: MockRequest) => MockResponse | Promise<MockResponse>;

type Route = { method: MockMethod; pattern: RegExp; keys: string[]; handler: MockHandler };
const routes: Route[] = [];

/** Registers `handler` for e.g. ('GET', '/api/leave-requests/:leaveRequestId'). */
export function on(method: MockMethod, path: string, handler: MockHandler): void {
  const keys: string[] = [];
  const pattern = new RegExp(
    `^${path.replace(/:(\w+)/g, (_, k: string) => {
      keys.push(k);
      return '([^/]+)';
    })}$`,
  );
  routes.push({ method, pattern, keys, handler });
}

export const ok = (data: unknown, message = 'OK', extra: Record<string, unknown> = {}): MockResponse => ({
  status: 200,
  body: { data, message, ...extra },
});

export const fail = (status: number, message: string): MockResponse => ({ status, body: { message } });

/** Network-like latency so loading states are visible in the demo. */
const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function dispatch(method: MockMethod, url: string, body: unknown): Promise<MockResponse> {
  await delay(250 + Math.random() * 250);
  const [path = '', search = ''] = url.split('?');
  for (const r of routes) {
    if (r.method !== method) continue;
    const m = r.pattern.exec(path);
    if (!m) continue;
    const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1] ?? '')]));
    try {
      return await r.handler({ method, path, params, query: new URLSearchParams(search), body });
    } catch (e) {
      return fail(500, e instanceof Error ? e.message : 'Demo engine error');
    }
  }
  return fail(404, `Demo engine: no handler for ${method} ${path}`);
}

/** A 24-hex id, the shape every HRMS id has. */
export function mockId(): string {
  const hex = '0123456789abcdef';
  let id = Math.floor(Date.now() / 1000).toString(16).padStart(8, '0');
  while (id.length < 24) id += hex[Math.floor(Math.random() * 16)];
  return id;
}
