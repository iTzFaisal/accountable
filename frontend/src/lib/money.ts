const moneyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const moneyWithCentsFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const compactFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  maximumFractionDigits: 1,
});

/** Parse a dollars string into integer cents without float drift. */
export function dollarsToCents(input: string | number): number | null {
  if (typeof input === "number") {
    if (!Number.isFinite(input) || input < 0) return null;
    input = input.toString();
  }
  const cleaned = input.trim().replace(/^\$/, "").replace(/,/g, "");
  if (!/^(?:\d+|\d*\.\d{1,2})$/.test(cleaned)) return null;
  const [whole, fraction = ""] = cleaned.split(".");
  const cents = Number(whole || "0") * 100 + Number((fraction + "00").slice(0, 2));
  return Number.isSafeInteger(cents) ? cents : null;
}

/** Render integer cents as a plain dollar input value (no $ or separators). */
export function centsToDollars(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const absolute = Math.abs(cents);
  const whole = Math.trunc(absolute / 100);
  const remainder = absolute % 100;
  return remainder === 0
    ? `${sign}${whole}`
    : `${sign}${whole}.${String(remainder).padStart(2, "0")}`;
}

/** Format cents as $1,234 or $1,234.56. Cents appear only when non-zero. */
export function formatMoney(cents: number): string {
  const hasCents = Math.abs(cents) % 100 !== 0;
  return hasCents
    ? moneyWithCentsFormatter.format(cents / 100)
    : moneyFormatter.format(cents / 100);
}

/** Format cents compactly for chart axes and tight spaces: $40K, $1.2M. */
export function formatCompactMoney(cents: number): string {
  return compactFormatter.format(cents / 100).replace(" ", "");
}

/** Per-deal expected revenue, rounded half up at the cent (BR8). */
export function expectedRevenue(valueCents: number, probability: number): number {
  return Math.floor((valueCents * probability + 50) / 100);
}

export function formatPercent(value: number): string {
  return `${Math.round(value)}%`;
}
