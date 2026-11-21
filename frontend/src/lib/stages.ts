import type { ContactStatus, StageKey } from "../api/types";

export interface StageInfo {
  key: StageKey;
  label: string;
  probability: number;
  isOpen: boolean;
  order: number;
  hex: string;
  badgeClass: string;
  dotClass: string;
}

export const STAGES: StageInfo[] = [
  {
    key: "new",
    label: "New",
    probability: 10,
    isOpen: true,
    order: 1,
    hex: "#118AB2",
    badgeClass: "bg-info/10 text-info-text",
    dotClass: "bg-info",
  },
  {
    key: "qualified",
    label: "Qualified",
    probability: 25,
    isOpen: true,
    order: 2,
    hex: "#06D6A0",
    badgeClass: "bg-primary/15 text-primary-text",
    dotClass: "bg-primary",
  },
  {
    key: "proposal",
    label: "Proposal",
    probability: 50,
    isOpen: true,
    order: 3,
    hex: "#FFC145",
    badgeClass: "bg-secondary/30 text-secondary-text",
    dotClass: "bg-secondary",
  },
  {
    key: "negotiation",
    label: "Negotiation",
    probability: 75,
    isOpen: true,
    order: 4,
    hex: "#F78C6B",
    badgeClass: "bg-tertiary/20 text-tertiary-text",
    dotClass: "bg-tertiary",
  },
  {
    key: "won",
    label: "Won",
    probability: 100,
    isOpen: false,
    order: 5,
    hex: "#06D6A0",
    badgeClass: "bg-primary text-ink",
    dotClass: "bg-primary",
  },
  {
    key: "lost",
    label: "Lost",
    probability: 0,
    isOpen: false,
    order: 6,
    hex: "#EF476F",
    badgeClass: "bg-alert/15 text-alert-text",
    dotClass: "bg-alert",
  },
];

export const OPEN_STAGES = STAGES.filter((stage) => stage.isOpen);
export const CLOSED_STAGES = STAGES.filter((stage) => !stage.isOpen);

const STAGE_BY_KEY = new Map(STAGES.map((stage) => [stage.key, stage]));

export function stageInfo(key: StageKey): StageInfo {
  return STAGE_BY_KEY.get(key) ?? STAGES[0];
}

export function stageLabel(key: StageKey): string {
  return stageInfo(key).label;
}

export function defaultProbability(key: StageKey): number {
  return stageInfo(key).probability;
}

export function isOpenStage(key: StageKey): boolean {
  return stageInfo(key).isOpen;
}

/** A stage change drives the default; staying put keeps the current value. */
export function probabilityForStageChange(
  oldStage: StageKey,
  newStage: StageKey,
  current: number,
): number {
  return oldStage === newStage ? current : defaultProbability(newStage);
}

export const CONTACT_STATUSES: {
  key: ContactStatus;
  label: string;
  badgeClass: string;
}[] = [
  {
    key: "lead",
    label: "Lead",
    badgeClass: "bg-info/10 text-info-text",
  },
  {
    key: "qualified",
    label: "Qualified",
    badgeClass: "bg-secondary/30 text-secondary-text",
  },
  {
    key: "customer",
    label: "Customer",
    badgeClass: "bg-primary/15 text-primary-text",
  },
];

const STATUS_BY_KEY = new Map(CONTACT_STATUSES.map((entry) => [entry.key, entry]));

export function statusLabel(status: ContactStatus): string {
  return STATUS_BY_KEY.get(status)?.label ?? status;
}

export function statusBadgeClass(status: ContactStatus): string {
  return STATUS_BY_KEY.get(status)?.badgeClass ?? "bg-surface-muted text-ink-muted";
}
