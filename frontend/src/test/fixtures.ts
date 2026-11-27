import type {
  ActivityTimelineItem,
  Contact,
  ContactDetail,
  DashboardData,
  Deal,
  DealDetail,
  ListEnvelope,
  Meta,
  Organization,
  OrganizationDetail,
  PersonRef,
  PipelineData,
  StageKey,
  TimelineItem,
} from "../api/types";

export const TODAY = "2026-11-18";
export const NOW = "2026-11-18T12:00:00Z";

/** The signed-in person who added and changed every fixture record by default. */
export const PRIYA: PersonRef = { id: "5c0f7c1e-0d8a-4f0e-9a55-2f6f1f4d7a10", name: "Priya Shah" };
export const SAMPLE_DATA: PersonRef = { id: "sample-data", name: "Sample data" };

export const meta: Meta = {
  today: TODAY,
  stages: [
    { key: "new", label: "New", probability: 10, is_open: true, order: 1 },
    { key: "qualified", label: "Qualified", probability: 25, is_open: true, order: 2 },
    { key: "proposal", label: "Proposal", probability: 50, is_open: true, order: 3 },
    { key: "negotiation", label: "Negotiation", probability: 75, is_open: true, order: 4 },
    { key: "won", label: "Won", probability: 100, is_open: false, order: 5 },
    { key: "lost", label: "Lost", probability: 0, is_open: false, order: 6 },
  ],
  contact_statuses: ["lead", "qualified", "customer"],
  activity_types: ["note", "call", "email"],
  page_size: 20,
};

export function list<T>(items: T[], overrides: Partial<ListEnvelope<T>> = {}): ListEnvelope<T> {
  return { items, page: 1, page_size: 20, total: items.length, pages: 1, ...overrides };
}

export function organization(overrides: Partial<Organization> = {}): Organization {
  return {
    id: 1,
    name: "Acme",
    website: "https://acme.example",
    industry: "Manufacturing",
    notes: "A steady account.",
    created_at: "2026-01-02T09:00:00Z",
    updated_at: "2026-02-03T09:00:00Z",
    added_by: PRIYA,
    changed_by: PRIYA,
    contact_count: 2,
    deal_count: 1,
    ...overrides,
  };
}

export function contact(overrides: Partial<Contact> = {}): Contact {
  return {
    id: 1,
    name: "Alex Doe",
    email: "alex@acme.example",
    phone: "+1 415 555 0100",
    job_title: "Buyer",
    organization: { id: 1, name: "Acme" },
    status: "qualified",
    created_at: "2026-01-02T09:00:00Z",
    updated_at: "2026-02-03T09:00:00Z",
    added_by: PRIYA,
    changed_by: PRIYA,
    ...overrides,
  };
}

export function deal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: 1,
    name: "Website redesign",
    organization: { id: 1, name: "Acme" },
    main_contact: { id: 1, name: "Alex Doe" },
    stage: "proposal",
    stage_label: "Proposal",
    value_cents: 2_400_000,
    probability: 50,
    expected_revenue_cents: 1_200_000,
    close_date: "2026-12-15",
    position: 1,
    is_late: false,
    created_at: "2026-01-02T09:00:00Z",
    updated_at: "2026-02-03T09:00:00Z",
    added_by: PRIYA,
    changed_by: PRIYA,
    ...overrides,
  };
}

export function activity(overrides: Partial<ActivityTimelineItem> = {}): ActivityTimelineItem {
  return {
    kind: "activity",
    id: 1,
    type: "call",
    description: "Called about the proposal.",
    occurred_at: "2026-11-17T10:00:00Z",
    follow_up_date: "2026-11-20",
    follow_up_done: false,
    added_by: PRIYA,
    changed_by: PRIYA,
    ...overrides,
  };
}

export function stageChange(overrides: Partial<TimelineItem> = {}): TimelineItem {
  return {
    kind: "stage_change",
    id: 1,
    from_stage: "qualified",
    to_stage: "proposal",
    title: "Moved from Qualified to Proposal",
    changed_at: "2026-11-16T10:00:00Z",
    ...overrides,
  } as TimelineItem;
}

export function organizationDetail(
  overrides: Partial<OrganizationDetail> = {},
): OrganizationDetail {
  return {
    ...organization(),
    contacts: [
      {
        id: 1,
        name: "Alex Doe",
        job_title: "Buyer",
        email: "alex@acme.example",
        status: "qualified",
      },
    ],
    deals: [deal()],
    ...overrides,
  };
}

export function contactDetail(overrides: Partial<ContactDetail> = {}): ContactDetail {
  return {
    ...contact(),
    deals_led: [deal()],
    timeline: [activity(), stageChange()],
    ...overrides,
  };
}

export function dealDetail(overrides: Partial<DealDetail> = {}): DealDetail {
  return {
    ...deal(),
    timeline: [activity(), stageChange()],
    ...overrides,
  };
}

export function dashboard(overrides: Partial<DashboardData> = {}): DashboardData {
  const months = Array.from({ length: 12 }, (_, index) => ({
    month: `2026-${String(index + 1).padStart(2, "0")}`,
    label: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][
      index
    ],
    deals_won: index % 3,
    revenue_cents: index * 100_000,
  }));
  return {
    today: TODAY,
    kpis: {
      revenue_won_this_month_cents: 1_250_000,
      deals_won_this_month: 2,
      open_pipeline_cents: 9_000_000,
      expected_revenue_cents: 4_500_000,
    },
    months,
    funnel: [
      { stage: "new", label: "New", deal_count: 4, value_cents: 9_000_000 },
      { stage: "qualified", label: "Qualified", deal_count: 3, value_cents: 7_000_000 },
      { stage: "proposal", label: "Proposal", deal_count: 2, value_cents: 4_000_000 },
      { stage: "negotiation", label: "Negotiation", deal_count: 1, value_cents: 1_000_000 },
    ],
    follow_ups: {
      overdue: [
        {
          id: 11,
          type: "call",
          description: "Call the buyer back.",
          due_date: "2026-11-15",
          subject: { type: "deal", id: 1, name: "Website redesign" },
        },
      ],
      upcoming: [
        {
          id: 12,
          type: "email",
          description: "Send the revised quote.",
          due_date: "2026-11-20",
          subject: { type: "contact", id: 1, name: "Alex Doe" },
        },
      ],
    },
    recent: [
      {
        kind: "activity",
        id: 21,
        type: "note",
        description: "A note about the renewal.",
        occurred_at: "2026-11-18T10:00:00Z",
        subject: { type: "contact", id: 1, name: "Alex Doe" },
        added_by: PRIYA,
      },
      {
        kind: "stage_change",
        id: 22,
        from_stage: "qualified",
        to_stage: "proposal",
        title: "Moved from Qualified to Proposal",
        changed_at: "2026-11-17T09:00:00Z",
        subject: { type: "deal", id: 1, name: "Website redesign" },
      },
    ],
    ...overrides,
  };
}

export function pipeline(overrides: Partial<PipelineData> = {}): PipelineData {
  const columns = meta.stages.map((stage) => ({
    stage: stage.key,
    label: stage.label,
    is_open: stage.is_open,
    deal_count: 0,
    value_cents: 0,
    expected_cents: 0,
    deals: [] as Deal[],
  }));
  const byStage = (key: StageKey) => columns.find((column) => column.stage === key);
  const open = byStage("new");
  if (open) {
    open.deals = [
      deal({ id: 1, name: "Website redesign", stage: "new", stage_label: "New" }),
      deal({ id: 2, name: "CRM rollout", stage: "new", stage_label: "New", position: 2 }),
    ];
    open.deal_count = 2;
    open.value_cents = 4_800_000;
    open.expected_cents = 480_000;
  }
  const proposal = byStage("proposal");
  if (proposal) {
    proposal.deals = [
      deal({ id: 3, name: "ERP selection", stage: "proposal", stage_label: "Proposal" }),
    ];
    proposal.deal_count = 1;
    proposal.value_cents = 2_400_000;
    proposal.expected_cents = 1_200_000;
  }
  return {
    today: TODAY,
    totals: {
      open_value_cents: 7_200_000,
      open_expected_cents: 1_680_000,
      open_deals: 3,
    },
    columns,
    ...overrides,
  };
}

export function idleTimeline(): TimelineItem[] {
  return [];
}
