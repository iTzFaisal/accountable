import type { QueryClient } from "@tanstack/react-query";
import type { ListEnvelope, ApiErrorPayload } from "./types";

export class ApiError extends Error {
  status: number;
  detail: string;
  fieldErrors: Record<string, string>;

  constructor(status: number, payload: unknown) {
    const { detail, fieldErrors } = parsePayload(payload);
    super(detail);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
    this.fieldErrors = fieldErrors;
  }
}

function parsePayload(payload: unknown): {
  detail: string;
  fieldErrors: Record<string, string>;
} {
  if (payload && typeof payload === "object" && "detail" in payload) {
    const detail = (payload as ApiErrorPayload).detail;
    if (typeof detail === "string") {
      return { detail, fieldErrors: {} };
    }
    if (Array.isArray(detail)) {
      const fieldErrors: Record<string, string> = {};
      const messages: string[] = [];
      for (const entry of detail) {
        const message = typeof entry?.msg === "string" ? entry.msg : "Please check this value.";
        const location = entry?.loc ?? [];
        const field = [...location]
          .reverse()
          .find((part) => part !== "body" && part !== "query" && part !== "path");
        if (typeof field === "string") {
          fieldErrors[field] = message;
        }
        messages.push(message);
      }
      return {
        detail: messages[0] ?? "Please check the form and try again.",
        fieldErrors,
      };
    }
  }
  return {
    detail: "Something went wrong. Please try again.",
    fieldErrors: {},
  };
}

export function errorMessage(error: unknown, fallback = "Something went wrong.") {
  if (error instanceof ApiError) return error.detail;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

export function fieldErrors(error: unknown): Record<string, string> {
  return error instanceof ApiError ? error.fieldErrors : {};
}

export function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

/**
 * How the client reaches the session, which the session provider registers.
 * Kept here so every caller of `apiRequest` sends the token without knowing about it.
 */
export interface SessionHooks {
  accessToken: () => Promise<string | null>;
  /** Renews the session; the new access token, or null when it can't be renewed. */
  renew: () => Promise<string | null>;
  /** The session can't be renewed: show the sign-in screen and say so (SI7). */
  end: () => void;
}

let sessionHooks: SessionHooks | null = null;

export function connectSession(hooks: SessionHooks | null): void {
  sessionHooks = hooks;
}

export function browserTimezone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  signal?: AbortSignal;
}

function send(path: string, options: RequestOptions, token: string | null): Promise<Response> {
  const { method = "GET", body, signal } = options;
  const headers: Record<string, string> = { "X-Timezone": browserTimezone() };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  return fetch(`/api${path}`, {
    method,
    signal,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

/** Sends a request; on a 401 renews the session once and repeats it, then ends the session. */
async function sendSignedIn(path: string, options: RequestOptions): Promise<Response> {
  const response = await send(path, options, (await sessionHooks?.accessToken()) ?? null);
  if (response.status !== 401 || !sessionHooks) return response;
  const renewed = await sessionHooks.renew();
  const retried = renewed ? await send(path, options, renewed) : response;
  if (retried.status === 401) sessionHooks.end();
  return retried;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await sendSignedIn(path, options);

  if (response.status === 204) {
    return undefined as T;
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(response.status, payload);
  }
  return payload as T;
}

export function buildQuery(params: Record<string, string | number | undefined | null>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

export function invalidateEverything(queryClient: QueryClient) {
  void queryClient.invalidateQueries();
}

export type { ListEnvelope };
