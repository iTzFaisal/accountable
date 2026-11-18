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
        const message =
          typeof entry?.msg === "string" ? entry.msg : "Please check this value.";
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

export async function apiRequest<T>(
  path: string,
  options: { method?: string; body?: unknown; signal?: AbortSignal } = {},
): Promise<T> {
  const { method = "GET", body, signal } = options;
  const response = await fetch(`/api${path}`, {
    method,
    signal,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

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
