import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.style.colorScheme = "";
});

// Node 26 ships an experimental global localStorage that Vitest copies over
// jsdom's. Keep a small in-memory store so theme tests are deterministic.
const stored = new Map<string, string>();
Object.defineProperty(window, "localStorage", {
  configurable: true,
  value: {
    get length() {
      return stored.size;
    },
    clear: () => stored.clear(),
    getItem: (key: string) => stored.get(key) ?? null,
    key: (index: number) => Array.from(stored.keys())[index] ?? null,
    removeItem: (key: string) => stored.delete(key),
    setItem: (key: string, value: string) => stored.set(key, String(value)),
  } satisfies Storage,
});

class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

Object.defineProperty(globalThis, "ResizeObserver", {
  writable: true,
  value: ResizeObserverMock,
});

// A pretend device: light until a test calls setDeviceDark, which tells every
// "(prefers-color-scheme: dark)" listener, as a real device change would.
type MediaListener = (event: MediaQueryListEvent) => void;
const DARK_QUERY = "(prefers-color-scheme: dark)";
const device = { dark: false, listeners: new Set<MediaListener>() };

function mediaMatches(query: string): boolean {
  return query === DARK_QUERY && device.dark;
}

export function setDeviceDark(dark: boolean): void {
  device.dark = dark;
  const event = { matches: dark, media: DARK_QUERY } as MediaQueryListEvent;
  for (const listener of [...device.listeners]) listener(event);
}

function mediaQueryList(query: string): MediaQueryList {
  const listening = query === DARK_QUERY;
  const add = (_type: string, listener: MediaListener) => {
    if (listening) device.listeners.add(listener);
  };
  const remove = (_type: string, listener: MediaListener) => device.listeners.delete(listener);
  return {
    get matches() {
      return mediaMatches(query);
    },
    media: query,
    onchange: null,
    addListener: (listener: MediaListener) => add("change", listener),
    removeListener: (listener: MediaListener) => remove("change", listener),
    addEventListener: add,
    removeEventListener: remove,
    dispatchEvent: () => false,
  } as unknown as MediaQueryList;
}

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: mediaQueryList,
});

afterEach(() => {
  device.dark = false;
  device.listeners.clear();
});
