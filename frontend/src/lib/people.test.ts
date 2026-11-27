import { describe, expect, it } from "vitest";
import { addedByLabel } from "./people";

describe("addedByLabel", () => {
  it("shows the person's name", () => {
    expect(addedByLabel({ id: "5c0f7c1e-0d8a-4f0e-9a55-2f6f1f4d7a10", name: "Priya Shah" })).toBe(
      "Priya Shah",
    );
  });

  it("shows Sample data for the sample person", () => {
    expect(addedByLabel({ id: "sample-data", name: "Sample data" })).toBe("Sample data");
  });

  it("shows Before sign-in when there is no person", () => {
    expect(addedByLabel(null)).toBe("Before sign-in");
  });
});
