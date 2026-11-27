/** The settings the backend hands the browser at run time, so one build works everywhere. */
export interface AppConfig {
  supabaseUrl: string;
  supabasePublishableKey: string;
}

interface ConfigPayload {
  supabase_url?: unknown;
  supabase_publishable_key?: unknown;
}

let pending: Promise<AppConfig> | null = null;

async function fetchConfig(): Promise<AppConfig> {
  const response = await fetch("/config.json", { cache: "no-store" });
  if (!response.ok) throw new Error(`Couldn't load the configuration (${response.status}).`);
  const payload = (await response.json()) as ConfigPayload;
  if (
    typeof payload.supabase_url !== "string" ||
    typeof payload.supabase_publishable_key !== "string"
  ) {
    throw new Error("The configuration is incomplete.");
  }
  return {
    supabaseUrl: payload.supabase_url,
    supabasePublishableKey: payload.supabase_publishable_key,
  };
}

/** Loads `/config.json` once. A failure is not kept, so Retry fetches again. */
export function loadConfig(): Promise<AppConfig> {
  pending ??= fetchConfig().catch((error: unknown) => {
    pending = null;
    throw error;
  });
  return pending;
}

export function forgetConfig(): void {
  pending = null;
}
