import { vi } from "vitest";

export type Handler = (init?: RequestInit) => Response | Promise<Response>;

export function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status < 400,
    status,
    json: async () => body,
  } as unknown as Response;
}

export function emptyResponse(status = 204): Response {
  return { ok: status < 400, status, json: async () => null } as unknown as Response;
}

export const ME = {
  id: "5c0f7c1e-0d8a-4f0e-9a55-2f6f1f4d7a10",
  email: "priya.shah@acme.test",
  name: "Priya Shah",
  initials: "PS",
};

export const CONFIG = {
  supabase_url: "http://127.0.0.1:9",
  supabase_publishable_key: "sb_publishable_test",
};

/** Answers `/config.json` and `/api/me` unless a test routes them itself. */
const DEFAULT_ROUTES: Record<string, Handler> = {
  "GET /config.json": () => jsonResponse(CONFIG),
  "GET /me": () => jsonResponse(ME),
};

export function mockApi(routes: Record<string, Handler>) {
  const allRoutes = { ...DEFAULT_ROUTES, ...routes };
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const method = init?.method ?? "GET";
    const path = new URL(String(input), "http://localhost").pathname.replace(/^\/api/, "");
    const handler = allRoutes[`${method} ${path}`] ?? allRoutes[`GET ${path}`];
    if (!handler) {
      return jsonResponse({ detail: "Not found" }, 404);
    }
    return handler(init);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}
