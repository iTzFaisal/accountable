export type StageKey = "new" | "qualified" | "proposal" | "negotiation" | "won" | "lost";

export type ContactStatus = "lead" | "qualified" | "customer";
export type ActivityType = "note" | "call" | "email";

/** Who added or last changed a record; null for records made before sign-in. */
export interface PersonRef {
  id: string;
  name: string;
}

export interface ListEnvelope<T> {
  items: T[];
  page: number;
  page_size: number;
  total: number;
  pages: number;
}

export interface Organization {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  added_by: PersonRef | null;
  changed_by: PersonRef | null;
  contact_count?: number;
  deal_count?: number;
}

export interface OrganizationContact {
  id: number;
  name: string;
  job_title: string | null;
  email: string | null;
  status: ContactStatus;
}

export interface Contact {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization: { id: number; name: string } | null;
  status: ContactStatus;
  created_at: string;
  updated_at: string;
  added_by: PersonRef | null;
  changed_by: PersonRef | null;
}

export interface ContactDetail extends Contact {
  deals_led: Deal[];
  timeline: TimelineItem[];
}

export interface Deal {
  id: number;
  name: string;
  organization: { id: number; name: string } | null;
  main_contact: { id: number; name: string } | null;
  stage: StageKey;
  stage_label: string;
  value_cents: number;
  probability: number;
  expected_revenue_cents: number;
  close_date: string;
  position: number;
  is_late: boolean;
  created_at: string;
  updated_at: string;
  added_by: PersonRef | null;
  changed_by: PersonRef | null;
  promoted_contact?: { id: number; name: string } | null;
}

export interface DealDetail extends Deal {
  timeline: TimelineItem[];
}

export interface Activity {
  id: number;
  type: ActivityType;
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  follow_up_done: boolean;
  subject: Subject | null;
  created_at: string;
  updated_at: string;
  added_by: PersonRef | null;
  changed_by: PersonRef | null;
}

export interface ActivityTimelineItem {
  kind: "activity";
  id: number;
  type: ActivityType;
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  follow_up_done: boolean;
  added_by: PersonRef | null;
  changed_by: PersonRef | null;
}

export interface StageChangeTimelineItem {
  kind: "stage_change";
  id: number;
  from_stage: StageKey;
  to_stage: StageKey;
  title: string;
  changed_at: string;
}

export type TimelineItem = ActivityTimelineItem | StageChangeTimelineItem;

export interface Subject {
  type: "contact" | "deal";
  id: number;
  name: string;
}

export interface OrganizationDetail extends Organization {
  contacts: OrganizationContact[];
  deals: Deal[];
}

export interface OrganizationDeletion {
  organization: { id: number; name: string };
  contacts: number;
  deals: number;
  activities: number;
  unlinked_deals: { id: number; name: string }[];
}

export interface ContactDeletion {
  contact: { id: number; name: string };
  activities: number;
  unlinked_deals: { id: number; name: string }[];
}

export interface DealDeletion {
  deal: Deal;
  activities: number;
}

export interface StageMeta {
  key: StageKey;
  label: string;
  probability: number;
  is_open: boolean;
  order: number;
}

export interface Meta {
  today: string;
  stages: StageMeta[];
  contact_statuses: ContactStatus[];
  activity_types: ActivityType[];
  page_size: number;
}

export interface DashboardKpis {
  revenue_won_this_month_cents: number;
  deals_won_this_month: number;
  open_pipeline_cents: number;
  expected_revenue_cents: number;
}

export interface DashboardMonth {
  month: string;
  label: string;
  deals_won: number;
  revenue_cents: number;
}

export interface FunnelStage {
  stage: StageKey;
  label: string;
  deal_count: number;
  value_cents: number;
}

export interface FollowUp {
  id: number;
  type: ActivityType;
  description: string;
  due_date: string;
  subject: Subject;
}

export interface DashboardRecentActivity {
  kind: "activity";
  id: number;
  type: ActivityType;
  description: string;
  occurred_at: string;
  subject: Subject;
  added_by: PersonRef | null;
}

export interface DashboardRecentStageChange {
  kind: "stage_change";
  id: number;
  from_stage: StageKey;
  to_stage: StageKey;
  title: string;
  changed_at: string;
  subject: Subject;
}

export type DashboardRecent = DashboardRecentActivity | DashboardRecentStageChange;

export interface DashboardData {
  today: string;
  kpis: DashboardKpis;
  months: DashboardMonth[];
  funnel: FunnelStage[];
  follow_ups: {
    overdue: FollowUp[];
    upcoming: FollowUp[];
  };
  recent: DashboardRecent[];
}

export interface PipelineColumn {
  stage: StageKey;
  label: string;
  is_open: boolean;
  deal_count: number;
  value_cents: number;
  expected_cents: number;
  deals: Deal[];
}

export interface PipelineData {
  today: string;
  totals: {
    open_value_cents: number;
    open_expected_cents: number;
    open_deals: number;
  };
  columns: PipelineColumn[];
}

export interface OrganizationInput {
  name: string;
  website?: string | null;
  industry?: string | null;
  notes?: string | null;
}

export interface ContactInput {
  name: string;
  email?: string | null;
  phone?: string | null;
  job_title?: string | null;
  organization_id?: number | null;
  status: ContactStatus;
}

export interface DealInput {
  name: string;
  organization_id: number;
  main_contact_id?: number | null;
  stage: StageKey;
  value_cents: number;
  probability?: number | null;
  close_date: string;
}

export interface ActivityInput {
  type: ActivityType;
  description: string;
  occurred_at: string;
  follow_up_date?: string | null;
  follow_up_done?: boolean;
}

export interface ApiErrorPayload {
  detail:
    | string
    | {
        loc?: (string | number)[];
        msg?: string;
        type?: string;
      }[];
}
