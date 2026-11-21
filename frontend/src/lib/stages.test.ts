import { describe, expect, it } from "vitest";
import {
  CLOSED_STAGES,
  CONTACT_STATUSES,
  OPEN_STAGES,
  STAGES,
  defaultProbability,
  isOpenStage,
  probabilityForStageChange,
  stageInfo,
  statusBadgeClass,
} from "./stages";

describe("stages", () => {
  it("keeps the order from New to Lost", () => {
    expect(STAGES.map((stage) => stage.key)).toEqual([
      "new",
      "qualified",
      "proposal",
      "negotiation",
      "won",
      "lost",
    ]);
    expect([...OPEN_STAGES.map((stage) => stage.key)]).toEqual([
      "new",
      "qualified",
      "proposal",
      "negotiation",
    ]);
    expect([...CLOSED_STAGES.map((stage) => stage.key)]).toEqual(["won", "lost"]);
  });

  it("has the default probability and open flag for every stage", () => {
    expect(defaultProbability("new")).toBe(10);
    expect(defaultProbability("qualified")).toBe(25);
    expect(defaultProbability("proposal")).toBe(50);
    expect(defaultProbability("negotiation")).toBe(75);
    expect(defaultProbability("won")).toBe(100);
    expect(defaultProbability("lost")).toBe(0);
    expect(isOpenStage("negotiation")).toBe(true);
    expect(isOpenStage("won")).toBe(false);
    expect(stageInfo("lost").label).toBe("Lost");
  });

  it("drives the default when the stage changes", () => {
    expect(probabilityForStageChange("new", "proposal", 10)).toBe(50);
    expect(probabilityForStageChange("proposal", "won", 42)).toBe(100);
    expect(probabilityForStageChange("won", "lost", 100)).toBe(0);
  });

  it("keeps a manual probability until the stage changes", () => {
    expect(probabilityForStageChange("proposal", "proposal", 37)).toBe(37);
  });
});

describe("contact statuses", () => {
  it("has the three statuses and badge styles", () => {
    expect(CONTACT_STATUSES.map((status) => status.key)).toEqual([
      "lead",
      "qualified",
      "customer",
    ]);
    expect(statusBadgeClass("customer")).toContain("text-primary-text");
    expect(statusBadgeClass("lead")).toContain("text-info-text");
  });
});
