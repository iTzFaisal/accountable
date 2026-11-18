import { describe, expect, it } from "vitest";
import {
  centsToDollars,
  dollarsToCents,
  expectedRevenue,
  formatCompactMoney,
  formatMoney,
} from "./money";

describe("dollarsToCents", () => {
  it("parses dollars without float drift", () => {
    expect(dollarsToCents("0")).toBe(0);
    expect(dollarsToCents("12")).toBe(1200);
    expect(dollarsToCents("12.3")).toBe(1230);
    expect(dollarsToCents("12.34")).toBe(1234);
    expect(dollarsToCents("0.05")).toBe(5);
    expect(dollarsToCents("0.1")).toBe(10);
    expect(dollarsToCents("19.99")).toBe(1999);
    expect(dollarsToCents("1,234.50")).toBe(123450);
    expect(dollarsToCents("$40")).toBe(4000);
    expect(dollarsToCents(" 7.25 ")).toBe(725);
  });

  it("rejects malformed and negative values", () => {
    expect(dollarsToCents("")).toBeNull();
    expect(dollarsToCents("abc")).toBeNull();
    expect(dollarsToCents("12.345")).toBeNull();
    expect(dollarsToCents("-1")).toBeNull();
    expect(dollarsToCents("1.2.3")).toBeNull();
  });
});

describe("centsToDollars", () => {
  it("renders a plain input value", () => {
    expect(centsToDollars(0)).toBe("0");
    expect(centsToDollars(2400000)).toBe("24000");
    expect(centsToDollars(425050)).toBe("4250.50");
    expect(centsToDollars(5)).toBe("0.05");
  });
});

describe("formatMoney", () => {
  it("always uses the currency symbol and thousands separators", () => {
    expect(formatMoney(0)).toBe("$0");
    expect(formatMoney(4000000)).toBe("$40,000");
    expect(formatMoney(2400000)).toBe("$24,000");
    expect(formatMoney(5)).toBe("$0.05");
  });

  it("shows cents only when they are not zero", () => {
    expect(formatMoney(425050)).toBe("$4,250.50");
    expect(formatMoney(8425050)).toBe("$84,250.50");
    expect(formatMoney(100)).toBe("$1");
  });
});

describe("formatCompactMoney", () => {
  it("uses compact chart labels", () => {
    expect(formatCompactMoney(0)).toBe("$0");
    expect(formatCompactMoney(4000000)).toBe("$40K");
    expect(formatCompactMoney(120000000)).toBe("$1.2M");
  });
});

describe("expectedRevenue", () => {
  it("rounds half up at the cent", () => {
    expect(expectedRevenue(1, 50)).toBe(1);
    expect(expectedRevenue(3, 50)).toBe(2);
    expect(expectedRevenue(99, 50)).toBe(50);
    expect(expectedRevenue(2400000, 50)).toBe(1200000);
    expect(expectedRevenue(2400000, 10)).toBe(240000);
    expect(expectedRevenue(0, 75)).toBe(0);
  });
});
