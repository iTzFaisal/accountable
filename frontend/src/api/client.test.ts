import { afterEach, describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import {
  ApiError,
  apiRequest,
  browserTimezone,
  buildQuery,
  connectSession,
  errorMessage,
  fieldErrors,
  invalidateEverything,
  isNotFound,
} from "./client";

function json(body: unknown, status = 200) {
  return {
    ok: status < 400,
    status,
    json: async () => body,
  } as Response;
}

afterEach(() => {
  connectSession(null);
});

describe("api client", () => {
  it("turns a string detail into an ApiError", () => {
    const error = new ApiError(400, { detail: "Bad request" });
    expect(error.message).toBe("Bad request");
    expect(error.status).toBe(400);
    expect(error.fieldErrors).toEqual({});
  });

  it("maps validation details to field errors and keeps the first message", () => {
    const error = new ApiError(422, {
      detail: [
        { loc: ["body", "name"], msg: "Enter a name." },
        { loc: ["query", "page"], msg: "Bad page." },
      ],
    });
    expect(error.detail).toBe("Enter a name.");
    expect(error.fieldErrors).toEqual({ name: "Enter a name.", page: "Bad page." });
  });

  it("falls back to a clear message for unknown payloads", () => {
    const error = new ApiError(500, null);
    expect(error.message).toBe("Something went wrong. Please try again.");
    expect(error.fieldErrors).toEqual({});
  });

  it("requests JSON and sends the body when one is given", async () => {
    const fetchMock = vi.fn(async () => json({ id: 1 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(apiRequest("/deals", { method: "POST", body: { name: "One" } })).resolves.toEqual({
      id: 1,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/deals",
      expect.objectContaining({
        method: "POST",
        body: '{"name":"One"}',
        headers: expect.objectContaining({ "Content-Type": "application/json" }),
      }),
    );
  });

  it("returns undefined for 204 responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json(null, 204)),
    );
    await expect(apiRequest("/deals/1", { method: "DELETE" })).resolves.toBeUndefined();
  });

  it("throws an ApiError with the parsed payload for an error status", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json({ detail: [{ loc: ["body", "value"], msg: "Too low." }] }, 422)),
    );
    await expect(apiRequest("/deals", { method: "POST", body: {} })).rejects.toMatchObject({
      status: 422,
      detail: "Too low.",
      fieldErrors: { value: "Too low." },
    });
  });

  it("handles a response that is not JSON", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        status: 502,
        json: async () => {
          throw new Error("not json");
        },
      })),
    );
    await expect(apiRequest("/deals")).rejects.toMatchObject({
      status: 502,
      detail: "Something went wrong. Please try again.",
    });
  });

  it("reads errors and not-found state", () => {
    const apiError = new ApiError(404, { detail: "Missing" });
    expect(errorMessage(apiError)).toBe("Missing");
    expect(errorMessage(new Error("Network down"))).toBe("Network down");
    expect(errorMessage("nope", "Fallback")).toBe("Fallback");
    expect(fieldErrors(apiError)).toEqual({});
    expect(fieldErrors(new Error("no"))).toEqual({});
    expect(isNotFound(apiError)).toBe(true);
    expect(isNotFound(new ApiError(500, { detail: "No" }))).toBe(false);
    expect(isNotFound(new Error("No"))).toBe(false);
  });

  it("builds a query string and skips empty values", () => {
    expect(buildQuery({ q: "acme", page: 2, status: "", sort: null, dir: undefined })).toBe(
      "?q=acme&page=2",
    );
    expect(buildQuery({})).toBe("");
  });

  it("invalidates every cached query", async () => {
    const queryClient = new QueryClient();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries").mockResolvedValue();
    invalidateEverything(queryClient);
    expect(invalidate).toHaveBeenCalledOnce();
  });
});

function session(overrides: Partial<Parameters<typeof connectSession>[0] & object> = {}) {
  const hooks = {
    accessToken: vi.fn(async () => "token-1"),
    renew: vi.fn(async () => "token-2"),
    end: vi.fn(),
    ...overrides,
  };
  connectSession(hooks);
  return hooks;
}

function sentHeaders(fetchMock: ReturnType<typeof vi.fn>, call = 0): Record<string, string> {
  return (fetchMock.mock.calls[call][1] as RequestInit).headers as Record<string, string>;
}

describe("api client and the session", () => {
  it("sends the access token and the browser's timezone with every request", async () => {
    session();
    const fetchMock = vi.fn(async () => json({}));
    vi.stubGlobal("fetch", fetchMock);
    await apiRequest("/meta");
    await apiRequest("/deals/1", { method: "DELETE" });
    for (const call of [0, 1]) {
      expect(sentHeaders(fetchMock, call)).toMatchObject({
        Authorization: "Bearer token-1",
        "X-Timezone": browserTimezone(),
      });
    }
    expect(browserTimezone()).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone);
  });

  it("renews the session once on a 401 and repeats the request", async () => {
    const hooks = session();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json({ detail: "Sign in to continue." }, 401))
      .mockResolvedValueOnce(json({ id: 3 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(apiRequest("/deals/3")).resolves.toEqual({ id: 3 });
    expect(hooks.renew).toHaveBeenCalledOnce();
    expect(sentHeaders(fetchMock, 1).Authorization).toBe("Bearer token-2");
    expect(hooks.end).not.toHaveBeenCalled();
  });

  it("ends the session when the repeated request is refused too", async () => {
    const hooks = session();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json({ detail: "Sign in to continue." }, 401)),
    );
    await expect(apiRequest("/meta")).rejects.toMatchObject({ status: 401 });
    expect(hooks.renew).toHaveBeenCalledOnce();
    expect(hooks.end).toHaveBeenCalledOnce();
  });

  it("ends the session when it can't be renewed", async () => {
    const hooks = session({ renew: vi.fn(async () => null) });
    const fetchMock = vi.fn(async () => json({ detail: "Sign in to continue." }, 401));
    vi.stubGlobal("fetch", fetchMock);
    await expect(apiRequest("/meta")).rejects.toMatchObject({ status: 401 });
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(hooks.end).toHaveBeenCalledOnce();
  });

  it("treats a 503 and a lost connection as ordinary errors", async () => {
    const hooks = session();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json({ detail: "Sign-in can't be checked right now. Try again." }, 503)),
    );
    await expect(apiRequest("/meta")).rejects.toMatchObject({ status: 503 });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    );
    await expect(apiRequest("/meta")).rejects.toThrow("Failed to fetch");
    expect(hooks.renew).not.toHaveBeenCalled();
    expect(hooks.end).not.toHaveBeenCalled();
  });

  it("sends no Authorization header without a session", async () => {
    const fetchMock = vi.fn(async () => json({}));
    vi.stubGlobal("fetch", fetchMock);
    await apiRequest("/meta");
    expect(sentHeaders(fetchMock)).not.toHaveProperty("Authorization");
  });
});
