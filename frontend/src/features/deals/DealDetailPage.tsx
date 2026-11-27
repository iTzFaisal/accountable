import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { ActivityTimelineItem, DealDetail } from "../../api/types";
import { apiRequest, errorMessage, isNotFound, invalidateEverything } from "../../api/client";
import { queryKeys } from "../../api/queryKeys";
import { useToday } from "../../api/hooks";
import { formatDetailDate, formatDetailStamp, lateLabel } from "../../lib/dates";
import { addedByLabel } from "../../lib/people";
import { formatMoney, formatPercent } from "../../lib/money";
import { stageInfo } from "../../lib/stages";
import { activityDeleteMessage, dealDeleteMessage } from "../../lib/deleteMessages";
import { PageHeader } from "../../components/layout/PageHeader";
import { Panel, Skeleton } from "../../components/ui/Panel";
import { Button } from "../../components/ui/Button";
import { Badge, LatePill } from "../../components/ui/Badge";
import { ErrorPanel } from "../../components/ui/ErrorPanel";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { Timeline } from "../../components/timeline/Timeline";
import { ActivityDialog } from "../../components/timeline/ActivityDialog";
import { DealFormDialog } from "./DealFormDialog";

export function DealDetailPage() {
  const params = useParams();
  const dealId = Number(params.id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const today = useToday();
  const [editOpen, setEditOpen] = useState(false);
  const [activityOpen, setActivityOpen] = useState(false);
  const [editingActivity, setEditingActivity] = useState<ActivityTimelineItem | null>(null);
  const [deletingActivity, setDeletingActivity] = useState<ActivityTimelineItem | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [activityBusy, setActivityBusy] = useState(false);

  const deal = useQuery({
    queryKey: queryKeys.deal(dealId),
    queryFn: () => apiRequest<DealDetail>(`/deals/${dealId}`),
    enabled: Number.isInteger(dealId) && dealId > 0,
  });

  const preview = useQuery({
    queryKey: queryKeys.dealDeletion(dealId),
    queryFn: () => apiRequest<Parameters<typeof dealDeleteMessage>[0]>(`/deals/${dealId}/deletion`),
    enabled: deleteOpen && Number.isInteger(dealId),
  });

  if (deal.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-[320px] w-full rounded-[20px]" />
      </div>
    );
  }

  if (deal.isError || !deal.data) {
    return (
      <Panel>
        <ErrorPanel message="Couldn't load this deal." onRetry={() => deal.refetch()} />
      </Panel>
    );
  }

  const data = deal.data;
  const now = new Date().toISOString();

  const confirmDelete = async () => {
    setBusy(true);
    try {
      await apiRequest(`/deals/${dealId}`, { method: "DELETE" });
      toast.success("Deal deleted.");
      invalidateEverything(queryClient);
      navigate("/deals");
    } catch (error) {
      if (isNotFound(error)) {
        toast.error("This record no longer exists.");
        invalidateEverything(queryClient);
        navigate("/deals");
        return;
      }
      toast.error(errorMessage(error, "Couldn't delete the deal."));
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
            <Link to="/deals" className="hover:text-ink hover:underline">
              Deals
            </Link>
            <span aria-hidden="true" className="mx-2">
              /
            </span>
            {data.name}
          </span>
        }
        title={data.name}
        titleAdornment={
          <>
            <Badge className={stageInfo(data.stage).badgeClass}>{data.stage_label}</Badge>
            {data.is_late ? <LatePill label={lateLabel(data.close_date, today)} /> : null}
          </>
        }
        tagline={data.organization?.name}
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
        <div className="col-span-7">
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
        </div>

        <div className="col-span-5 space-y-5">
          <Panel title="Details">
            <dl className="space-y-4 px-6 pb-6 text-[14px]">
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
                    "—"
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-[12px] font-semibold uppercase tracking-[0.04em] text-ink-muted">
                  Main contact
                </dt>
                <dd className="mt-0.5">
                  {data.main_contact ? (
                    <Link
                      to={`/contacts/${data.main_contact.id}`}
                      className="text-info-text hover:underline"
                    >
                      {data.main_contact.name}
                    </Link>
                  ) : (
                    <span className="text-ink-muted">No main contact</span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-[12px] font-semibold uppercase tracking-[0.04em] text-ink-muted">
                  Stage
                </dt>
                <dd className="mt-1">
                  <Badge className={stageInfo(data.stage).badgeClass}>{data.stage_label}</Badge>
                </dd>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <dt className="text-[12px] font-semibold uppercase tracking-[0.04em] text-ink-muted">
                    Value
                  </dt>
                  <dd className="mono mt-0.5 text-[15px]">{formatMoney(data.value_cents)}</dd>
                </div>
                <div>
                  <dt className="text-[12px] font-semibold uppercase tracking-[0.04em] text-ink-muted">
                    Probability
                  </dt>
                  <dd className="mono mt-0.5 text-[15px]">{formatPercent(data.probability)}</dd>
                </div>
              </div>
              <div>
                <dt className="text-[12px] font-semibold uppercase tracking-[0.04em] text-ink-muted">
                  Expected revenue
                </dt>
                <dd className="mono mt-0.5 text-[15px] font-medium text-primary-text">
                  {formatMoney(data.expected_revenue_cents)}
                </dd>
              </div>
              <div>
                <dt className="text-[12px] font-semibold uppercase tracking-[0.04em] text-ink-muted">
                  Close date
                </dt>
                <dd className="mt-0.5 flex items-center gap-2">
                  <span className={data.is_late ? "text-alert-text" : ""}>
                    {formatDetailDate(data.close_date)}
                  </span>
                  {data.is_late ? <LatePill label={lateLabel(data.close_date, today)} /> : null}
                </dd>
              </div>
              <div>
                <dt className="text-[12px] font-semibold uppercase tracking-[0.04em] text-ink-muted">
                  Added
                </dt>
                <dd className="mono mt-0.5 text-[13px]">{formatDetailStamp(data.created_at)}</dd>
              </div>
              <div>
                <dt className="text-[12px] font-semibold uppercase tracking-[0.04em] text-ink-muted">
                  Added by
                </dt>
                <dd className="mt-0.5">{addedByLabel(data.added_by)}</dd>
              </div>
            </dl>
          </Panel>
        </div>
      </div>

      <DealFormDialog open={editOpen} onOpenChange={setEditOpen} deal={data} />
      <ActivityDialog
        open={activityOpen}
        onOpenChange={(open) => {
          setActivityOpen(open);
          if (!open) setEditingActivity(null);
        }}
        parentType="deal"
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
        title="Delete deal?"
        message={preview.data ? dealDeleteMessage(preview.data) : undefined}
        loading={preview.isPending}
        error={
          preview.isError
            ? errorMessage(preview.error, "Couldn't load the deletion preview.")
            : null
        }
        busy={busy}
        confirmLabel="Delete deal"
        onConfirm={confirmDelete}
      />
    </div>
  );
}
