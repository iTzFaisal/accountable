import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(resolve(process.cwd(), "src/styles/tokens.css"), "utf8");

function declarations(selector: string): Record<string, string> {
  const start = source.indexOf(selector);
  if (start === -1) throw new Error(`Missing ${selector} in tokens.css`);
  const open = source.indexOf("{", start);
  const close = source.indexOf("}", open);
  const body = source.slice(open + 1, close);
  const entries = body
    .split(";")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const colon = entry.indexOf(":");
      return [entry.slice(0, colon).trim(), entry.slice(colon + 1).trim()] as const;
    });
  return Object.fromEntries(entries);
}

const light = declarations(":root {");
const dark = declarations('[data-theme="dark"] {');

const LIGHT_PALETTE: Record<string, string> = {
  "--page": "#f0f4f5",
  "--surface": "#ffffff",
  "--surface-muted": "#e8eeef",
  "--surface-raised": "#ffffff",
  "--sidebar": "#073b4c",
  "--ink": "#073b4c",
  "--ink-muted": "#4e6a75",
  "--ink-on-dark": "#cdd8db",
  "--on-brand": "#073b4c",
  "--on-alert": "#ffffff",
  "--primary": "#06d6a0",
  "--primary-hover": "#05c292",
  "--primary-text": "#04785c",
  "--secondary": "#ffc145",
  "--secondary-text": "#7a5700",
  "--tertiary": "#f78c6b",
  "--tertiary-text": "#a34227",
  "--info": "#118ab2",
  "--info-text": "#0b6b8a",
  "--focus": "#118ab2",
  "--alert": "#ef476f",
  "--alert-text": "#b01f44",
  "--alert-button": "#c42c50",
  "--alert-button-hover": "#a92543",
  "--line": "rgba(7, 59, 76, 0.1)",
  "--control-line": "rgba(7, 59, 76, 0.18)",
  "--row-hover": "#f7fafa",
  "--grid": "rgba(7, 59, 76, 0.1)",
  "--chart-cursor": "rgba(7, 59, 76, 0.04)",
  "--late-tint": "#fde3e9",
  "--overlay": "rgba(7, 59, 76, 0.32)",
  "--selection": "rgba(6, 214, 160, 0.35)",
  "--stage-new": "#118ab2",
  "--stage-qualified": "#06d6a0",
  "--stage-proposal": "#ffc145",
  "--stage-negotiation": "#f78c6b",
  "--stage-won": "#06d6a0",
  "--stage-lost": "#ef476f",
  "--banner-strong": "#ffffff",
  "--banner-line": "rgba(255, 255, 255, 0.1)",
  "--hover-tint": "rgba(7, 59, 76, 0.06)",
  "--on-dark-hover": "rgba(255, 255, 255, 0.08)",
  "--toast": "#073b4c",
};

const SHADOWS = [
  "--panel-shadow",
  "--card-shadow",
  "--control-shadow",
  "--primary-shadow",
  "--nav-shadow",
  "--floating-shadow",
  "--drag-shadow",
  "--toast-shadow",
];

interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

function parseColor(value: string): Rgba {
  const hex = value.match(/^#([0-9a-f]{6})$/i);
  if (hex) {
    const digits = hex[1];
    return {
      r: parseInt(digits.slice(0, 2), 16),
      g: parseInt(digits.slice(2, 4), 16),
      b: parseInt(digits.slice(4, 6), 16),
      a: 1,
    };
  }
  const rgba = value.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)$/i);
  if (rgba) {
    return {
      r: Number(rgba[1]),
      g: Number(rgba[2]),
      b: Number(rgba[3]),
      a: rgba[4] === undefined ? 1 : Number(rgba[4]),
    };
  }
  throw new Error(`Cannot parse colour ${value}`);
}

function composite(foreground: Rgba, background: Rgba): Rgba {
  const alpha = foreground.a + background.a * (1 - foreground.a);
  const mix = (front: number, back: number) =>
    (front * foreground.a + back * background.a * (1 - foreground.a)) / alpha;
  return {
    r: mix(foreground.r, background.r),
    g: mix(foreground.g, background.g),
    b: mix(foreground.b, background.b),
    a: alpha,
  };
}

function luminance({ r, g, b }: Rgba): number {
  const channel = (value: number) => {
    const scaled = value / 255;
    return scaled <= 0.04045 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(foreground: string, background: string): number {
  const back = parseColor(background);
  const front = composite(parseColor(foreground), back);
  const lightest = Math.max(luminance(front), luminance(back));
  const darkest = Math.min(luminance(front), luminance(back));
  return (lightest + 0.05) / (darkest + 0.05);
}

const MODES = [
  { name: "light", tokens: light },
  { name: "dark", tokens: dark },
] as const;

describe("theme tokens", () => {
  it("defines every colour and shadow token in both modes", () => {
    expect(Object.keys(dark).sort()).toEqual(Object.keys(light).sort());
    for (const token of [...Object.keys(LIGHT_PALETTE), ...SHADOWS]) {
      expect(light[token], `light ${token}`).toBeDefined();
      expect(dark[token], `dark ${token}`).toBeDefined();
    }
  });

  it("maps every Tailwind utility to a base variable", () => {
    const theme = declarations("@theme inline {");
    const mapped = Object.entries(theme).filter(([name]) => /^--(color|shadow)-/.test(name));
    expect(mapped.length).toBeGreaterThan(0);
    for (const [name, value] of mapped) {
      const reference = value.match(/^var\((--[a-z-]+)\)$/);
      expect(reference, `${name} should reference a base variable`).not.toBeNull();
      expect(light[reference![1]], `${name} references missing ${reference![1]}`).toBeDefined();
      expect(dark[reference![1]], `${name} references missing ${reference![1]}`).toBeDefined();
    }
  });

  it("keeps today's exact light palette", () => {
    for (const [token, value] of Object.entries(LIGHT_PALETTE)) {
      expect(light[token], token).toBe(value);
    }
  });

  it("changes the page, surface and ink in dark mode", () => {
    expect(dark["--page"]).not.toBe(light["--page"]);
    expect(dark["--surface"]).not.toBe(light["--surface"]);
    expect(dark["--ink"]).not.toBe(light["--ink"]);
  });
});

describe("contrast", () => {
  for (const { name, tokens } of MODES) {
    describe(name, () => {
      const pairs: [string, string][] = [
        ["--ink", "--page"],
        ["--ink", "--surface"],
        ["--ink", "--surface-muted"],
        ["--ink", "--surface-raised"],
        ["--ink-muted", "--page"],
        ["--ink-muted", "--surface"],
        ["--ink-muted", "--surface-muted"],
        ["--ink-muted", "--surface-raised"],
        ["--primary-text", "--page"],
        ["--primary-text", "--surface"],
        ["--secondary-text", "--page"],
        ["--secondary-text", "--surface"],
        ["--tertiary-text", "--page"],
        ["--tertiary-text", "--surface"],
        ["--info-text", "--page"],
        ["--info-text", "--surface"],
        ["--info-text", "--surface-raised"],
        ["--alert-text", "--surface-raised"],
        ["--alert-text", "--late-tint"],
        ["--ink", "--late-tint"],
        ["--ink-muted", "--late-tint"],
      ];

      it.each(pairs)("%s on %s meets 4.5:1", (foreground, background) => {
        expect(contrast(tokens[foreground], tokens[background])).toBeGreaterThanOrEqual(4.5);
      });

      it.each([
        ["--primary", "--on-brand"],
        ["--secondary", "--on-brand"],
        ["--tertiary", "--on-brand"],
      ])("%s carries on-brand at 4.5:1", (fill, label) => {
        expect(contrast(tokens[label], tokens[fill])).toBeGreaterThanOrEqual(4.5);
      });

      it.each(["--alert-button", "--alert-button-hover"])("on-alert on %s meets 4.5:1", (fill) => {
        expect(contrast(tokens["--on-alert"], tokens[fill])).toBeGreaterThanOrEqual(4.5);
      });

      it.each(["--page", "--surface", "--surface-muted", "--surface-raised", "--sidebar"])(
        "focus meets 3:1 on %s",
        (background) => {
          expect(contrast(tokens["--focus"], tokens[background])).toBeGreaterThanOrEqual(3);
        },
      );
    });
  }

  it("meets 3:1 for the dark control border and every chart mark", () => {
    for (const background of ["--surface", "--surface-raised", "--page", "--surface-muted"]) {
      expect(contrast(dark["--control-line"], dark[background]), background).toBeGreaterThanOrEqual(
        3,
      );
    }
    for (const stage of [
      "--stage-new",
      "--stage-qualified",
      "--stage-proposal",
      "--stage-negotiation",
      "--stage-won",
      "--stage-lost",
    ]) {
      expect(contrast(dark[stage], dark["--surface"]), stage).toBeGreaterThanOrEqual(3);
    }
  });
});
