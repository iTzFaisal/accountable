import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type {
  ActivityTimelineItem,
  ContactDetail,
} from "../../api/types";
import {
  apiRequest,
  errorMessage,
  isNotFound,
  invalidateEverything,
} from "../../api/client";
import { queryKeys } from "../../api/queryKeys";
import { useToday } from "../../api/hooks";
import { formatDetailStamp, formatTableDate } from "../../lib/dates";
import { formatMoney } from "../../lib/money";
import { statusBadgeClass, statusLabel, stageInfo } from "../../lib/stages";
import { activityDeleteMessage, contactDeleteMessage } from "../../lib/deleteMessages";
import { PageHeader } from "../../components/layout/PageHeader";
import { Panel, Skeleton } from "../../components/ui/Panel";
import { Button } from "../../components/ui/Button";
import { Badge } from "../../components/ui/Badge";
import { EmptyState } from "../../components/ui/EmptyState";
import { ErrorPanel } from "../../components/ui/ErrorPanel";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { Timeline } from "../../components/timeline/Timeline";
import { ActivityDialog } from "../../components/timeline/ActivityDialog";
import { ContactFormDialog } from "./ContactFormDialog";

export function ContactDetailPage() {
  const params = useParams();
  const contactId = Number(params.id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const today = useToday();
  const [editOpen, setEditOpen] = useState(false);
  const [activityOpen, setActivityOpen] = useState(false);
  const [editingActivity, setEditingActivity] =
    useState<ActivityTimelineItem | null>(null);
  const [deletingActivity, setDeletingActivity] =
    useState<ActivityTimelineItem | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [activityBusy, setActivityBusy] = useState(false);

  const contact = useQuery({
    queryKey: queryKeys.contact(contactId),
    queryFn: () => apiRequest<ContactDetail>(`/contacts/${contactId}`),
    enabled: Number.isInteger(contactId) && contactId > 0,
  });

  const preview = useQuery({
    queryKey: queryKeys.contactDeletion(contactId),
    queryFn: () =>
      apiRequest<Parameters<typeof contactDeleteMessage>[0]>(
        `/contacts/${contactId}/deletion`,
      ),
    enabled: deleteOpen && Number.isInteger(contactId),
  });

  if (contact.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-[320px] w-full rounded-[20px]" />
      </div>
    );
  }

  if (contact.isError || !contact.data) {
    return (
      <Panel>
        <ErrorPanel
          message="Couldn't load this contact."
          onRetry={() => contact.refetch()}
        />
      </Panel>
    );
  }

  const data = contact.data;
  const now = new Date().toISOString();

  const confirmDelete = async () => {
    setBusy(true);
    try {
      await apiRequest(`/contacts/${contactId}`, { method: "DELETE" });
      toast.success("Contact deleted.");
      invalidateEverything(queryClient);
      navigate("/contacts");
    } catch (error) {
      if (isNotFound(error)) {
        toast.error("This record no longer exists.");
        invalidateEverything(queryClient);
        navigate("/contacts");
        return;
      }
      toast.error(errorMessage(error, "Couldn't delete the contact."));
      invalidateEverything(queryClient);
      setDeleteOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const confirmDeleteActivity = async () => {
    if (!deletingActivity) return;
    setActivityBusy(true);
    try {
      await apiRequest(`/activities/${deletingActivity.id}`, { method: "DELETE" });
      toast.success("Activity deleted.");
      invalidateEverything(queryClient);
      setDeletingActivity(null);
    } catch (error) {
      if (isNotFound(error)) {
        toast.error("This record no longer exists.");
        invalidateEverything(queryClient);
        setDeletingActivity(null);
        return;
      }
      toast.error(errorMessage(error, "Couldn't delete the activity."));
    } finally {
      setActivityBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        breadcrumb={
          <span>
            <Link to="/contacts" className="hover:text-ink hover:underline">
              Contacts
            </Link>
            <span aria-hidden="true" className="mx-2">
              /
            </span>
            {data.name}
          </span>
        }
        title={data.name}
        titleAdornment={
          <Badge className={statusBadgeClass(data.status)}>
            {statusLabel(data.status)}
          </Badge>
        }
        tagline={data.job_title ?? undefined}
        actions={
          <>
            <Button variant="secondary" onClick={() => setEditOpen(true)}>
              <Pencil aria-hidden="true" className="h-4 w-4" />
              Edit
            </Button>
            <Button variant="destructive" onClick={() => setDeleteOpen(true)}>
              <Trash2 aria-hidden="true" className="h-4 w-4" />
              Delete
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-12 gap-5">
        <div className="col-span-7 space-y-5">
          <Panel
            title="Timeline"
            count={data.timeline.length}
            action={
              <Button size="sm" onClick={() => setActivityOpen(true)}>
                <Plus aria-hidden="true" className="h-4 w-4" />
                Log activity
              </Button>
            }
            bodyClassName="px-6 pb-6"
          >
            <Timeline
              items={data.timeline}
              now={now}
              onEdit={(item) => {
                setEditingActivity(item);
                setActivityOpen(true);
              }}
              onDelete={(item) => setDeletingActivity(item)}
            />
          </Panel>

          <Panel title="Deals led" count={data.deals_led.length}>
            {data.deals_led.length === 0 ? (
              <EmptyState
                title="No deals yet."
                description="Deals where this contact is the main contact appear here."
              />
            ) : (
              <ul className="divide-y divide-line">
                {data.deals_led.map((deal) => (
                  <li
                    key={deal.id}
                    className="flex items-center justify-between gap-4 px-6 py-3"
                  >
                    <Link
                      to={`/deals/${deal.id}`}
                      className="font-medium text-ink hover:text-info-text hover:underline"
                    >
                      {deal.name}
                    </Link>
                    <div className="flex items-center gap-4">
                      <Badge className={stageInfo(deal.stage).badgeClass}>
                        {deal.stage_label}
                      </Badge>
                      <span className="mono w-20 text-right text-[13px]">
                        {formatMoney(deal.value_cents)}
                      </span>
                      <span className="mono w-20 whitespace-nowrap text-right text-[13px] text-ink-muted">
                        {formatTableDate(deal.close_date, today)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <div className="col-span-5">
          <Panel title="Details">
            <dl className="space-y-4 px-6 pb-6 text-[14px]">
              <div>
                <dt className="text-[12px] font-semibold uppercase tracking-[0.04em] text-ink-muted">
                  Email
                </dt>
                <dd className="mt-0.5">
                  {data.email ? (
                    <a
                      href={`mailto:${data.email}`}
                      className="text-info-text hover:underline"
                    >
                      {data.email}
                    </a>
                  ) : (
                    <span className="text-ink-muted">—</span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-[12px] font-semibold uppercase tracking-[0.04em] text-ink-muted">
                  Phone
                </dt>
                <dd className="mono mt-0.5 text-[13px]">
                  {data.phone ? (
                    <a href={`tel:${data.phone}`} className="hover:underline">
                      {data.phone}
                    </a>
                  ) : (
                    <span className="text-ink-muted">—</span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-[12px] font-semibold uppercase tracking-[0.04em] text-ink-muted">
                  Job title
                </dt>
                <dd className="mt-0.5">{data.job_title ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-[12px] font-semibold uppercase tracking-[0.04em] text-ink-muted">
                  Organization
                </dt>
                <dd className="mt-0.5">
                  {data.organization ? (
                    <Link
                      to={`/organizations/${data.organization.id}`}
                      className="text-info-text hover:underline"
                    >
                      {data.organization.name}
                    </Link>
                  ) : (
                    <span className="text-ink-muted">No organization</span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-[12px] font-semibold uppercase tracking-[0.04em] text-ink-muted">
                  Added
                </dt>
                <dd className="mono mt-0.5 text-[13px]">
                  {formatDetailStamp(data.created_at)}
                </dd>
              </div>
            </dl>
          </Panel>
        </div>
      </div>

      <ContactFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        contact={data}
      />
      <ActivityDialog
        open={activityOpen}
        onOpenChange={(open) => {
          setActivityOpen(open);
          if (!open) setEditingActivity(null);
        }}
        parentType="contact"
        parentId={data.id}
        activity={editingActivity}
      />
      <ConfirmDialog
        open={Boolean(deletingActivity)}
        onOpenChange={(open) => {
          if (!open) setDeletingActivity(null);
        }}
        title="Delete this activity?"
        message={activityDeleteMessage()}
        busy={activityBusy}
        confirmLabel="Delete activity"
        onConfirm={confirmDeleteActivity}
      />
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete contact?"
        message={preview.data ? contactDeleteMessage(preview.data) : undefined}
        loading={preview.isPending}
        error={
          preview.isError
            ? errorMessage(preview.error, "Couldn't load the deletion preview.")
            : null
        }
        busy={busy}
        confirmLabel="Delete contact"
        onConfirm={confirmDelete}
      />
    </div>
  );
}
