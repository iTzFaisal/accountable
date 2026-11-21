import { useState } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { FollowUp } from "../../api/types";
import { apiRequest, errorMessage, invalidateEverything } from "../../api/client";
import { dueLabel } from "../../lib/dates";
import { Panel } from "../../components/ui/Panel";
import { EmptyState } from "../../components/ui/EmptyState";

function SubjectLink({ followUp }: { followUp: FollowUp }) {
  const path =
    followUp.subject.type === "contact"
      ? `/contacts/${followUp.subject.id}`
      : `/deals/${followUp.subject.id}`;
  return (
    <Link to={path} className="text-info-text hover:underline">
      {followUp.subject.name}
    </Link>
  );
}

function FollowUpRow({
  followUp,
  today,
  onDone,
  busy,
}: {
  followUp: FollowUp;
  today: string;
  onDone: (id: number) => void;
  busy: boolean;
}) {
  const overdue = followUp.due_date < today;
  return (
    <li className="flex items-start gap-3 border-t border-line py-3 first:border-t-0">
      <input
        type="checkbox"
        aria-label={`Mark done: ${followUp.description}`}
        checked={false}
        disabled={busy}
        onChange={() => onDone(followUp.id)}
        className="mt-1 h-4 w-4 shrink-0 rounded border-control-line accent-primary"
      />
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-[13px] leading-5 text-ink">
          {followUp.description}
        </p>
        <p className="mt-0.5 text-[12px] text-ink-muted">
          <SubjectLink followUp={followUp} />
        </p>
      </div>
      <span
        className={
          overdue
            ? "shrink-0 text-[12px] font-medium text-alert-text"
            : "shrink-0 text-[12px] font-medium text-secondary-text"
        }
      >
        {dueLabel(followUp.due_date, today)}
      </span>
    </li>
  );
}

export function FollowUpList({
  overdue,
  upcoming,
  today,
}: {
  overdue: FollowUp[];
  upcoming: FollowUp[];
  today: string;
}) {
  const queryClient = useQueryClient();
  const [busyId, setBusyId] = useState<number | null>(null);
  const total = overdue.length + upcoming.length;

  const markDone = async (id: number) => {
    setBusyId(id);
    try {
      await apiRequest(`/activities/${id}`, {
        method: "PATCH",
        body: { follow_up_done: true },
      });
      toast.success("Follow-up marked done.");
      invalidateEverything(queryClient);
    } catch (error) {
      toast.error(errorMessage(error, "Couldn't mark the follow-up done."));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Panel
      title="Follow-ups"
      count={total}
      countPill
      subtitle={`${overdue.length} overdue, ${upcoming.length} next 7 days`}
      bodyClassName="max-h-[492px] overflow-y-auto px-6 pb-4"
    >
      {total === 0 ? (
        <EmptyState
          title="No follow-ups due."
          description="Log an activity with a follow-up date and it will appear here."
        />
      ) : (
        <div>
          {overdue.length > 0 ? (
            <section aria-label="Overdue follow-ups">
              <h3 className="mb-1 flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.04em] text-ink-muted">
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-alert" />
                Overdue
              </h3>
              <ul>
                {overdue.map((followUp) => (
                  <FollowUpRow
                    key={followUp.id}
                    followUp={followUp}
                    today={today}
                    onDone={markDone}
                    busy={busyId === followUp.id}
                  />
                ))}
              </ul>
            </section>
          ) : null}
          {upcoming.length > 0 ? (
            <section aria-label="Upcoming follow-ups" className="mt-3">
              <h3 className="mb-1 flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.04em] text-ink-muted">
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-secondary" />
                Next 7 days
              </h3>
              <ul>
                {upcoming.map((followUp) => (
                  <FollowUpRow
                    key={followUp.id}
                    followUp={followUp}
                    today={today}
                    onDone={markDone}
                    busy={busyId === followUp.id}
                  />
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      )}
    </Panel>
  );
}
