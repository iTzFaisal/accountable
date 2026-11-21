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

export function mockApi(routes: Record<string, Handler>) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const method = init?.method ?? "GET";
    const path = new URL(String(input), "http://localhost").pathname.replace(/^\/api/, "");
    const handler = routes[`${method} ${path}`] ?? routes[`GET ${path}`];
    if (!handler) {
      return jsonResponse({ detail: "Not found" }, 404);
    }
    return handler(init);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}
