import { afterEach, describe, expect, it, vi } from "vitest";
import { forgetConfig, loadConfig } from "./config";
import { jsonResponse } from "../test/api";

afterEach(() => {
  forgetConfig();
  vi.unstubAllGlobals();
});

describe("config", () => {
  it("loads /config.json once, uncached", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ supabase_url: "https://x.supabase.co", supabase_publishable_key: "sb_pk" }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const [first, second] = await Promise.all([loadConfig(), loadConfig()]);
    expect(first).toEqual({
      supabaseUrl: "https://x.supabase.co",
      supabasePublishableKey: "sb_pk",
    });
    expect(second).toBe(first);
    await loadConfig();
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock).toHaveBeenCalledWith("/config.json", { cache: "no-store" });
  });

  it("surfaces a failure and fetches again on the next try", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse({ detail: "down" }, 502)),
    );
    await expect(loadConfig()).rejects.toThrow("502");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse({ supabase_url: "https://x.supabase.co" })),
    );
    await expect(loadConfig()).rejects.toThrow("incomplete");
  });
});
