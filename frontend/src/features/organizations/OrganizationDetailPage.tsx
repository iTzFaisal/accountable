import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { OrganizationDetail } from "../../api/types";
import { apiRequest, errorMessage, isNotFound, invalidateEverything } from "../../api/client";
import { queryKeys } from "../../api/queryKeys";
import { useToday } from "../../api/hooks";
import { PageHeader } from "../../components/layout/PageHeader";
import { Panel, Skeleton } from "../../components/ui/Panel";
import { Button } from "../../components/ui/Button";
import { Badge, LatePill } from "../../components/ui/Badge";
import { EmptyState } from "../../components/ui/EmptyState";
import { ErrorPanel } from "../../components/ui/ErrorPanel";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { OrganizationFormDialog } from "./OrganizationFormDialog";
import { ContactFormDialog } from "../contacts/ContactFormDialog";
import { DealFormDialog } from "../deals/DealFormDialog";
import { statusBadgeClass, statusLabel, stageInfo } from "../../lib/stages";
import { formatDetailDate, formatDetailStamp, formatTableDate, lateLabel } from "../../lib/dates";
import { addedByLabel } from "../../lib/people";
import { formatMoney } from "../../lib/money";
import { organizationDeleteMessage } from "../../lib/deleteMessages";

export function OrganizationDetailPage() {
  const params = useParams();
  const organizationId = Number(params.id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const today = useToday();
  const [editOpen, setEditOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [dealOpen, setDealOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const organization = useQuery({
    queryKey: queryKeys.organization(organizationId),
    queryFn: () => apiRequest<OrganizationDetail>(`/organizations/${organizationId}`),
    enabled: Number.isInteger(organizationId) && organizationId > 0,
  });

  const preview = useQuery({
    queryKey: queryKeys.organizationDeletion(organizationId),
    queryFn: () =>
      apiRequest<Parameters<typeof organizationDeleteMessage>[0]>(
        `/organizations/${organizationId}/deletion`,
      ),
    enabled: deleteOpen && Number.isInteger(organizationId),
  });

  if (organization.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-[320px] w-full rounded-[20px]" />
      </div>
    );
  }

  if (organization.isError || !organization.data) {
    return (
      <Panel>
        <ErrorPanel
          message="Couldn't load this organization."
          onRetry={() => organization.refetch()}
        />
      </Panel>
    );
  }

  const data = organization.data;
  const websiteLabel = data.website?.replace(/^https?:\/\//, "");

  const confirmDelete = async () => {
    setBusy(true);
    try {
      await apiRequest(`/organizations/${organizationId}`, { method: "DELETE" });
      toast.success("Organization deleted.");
      invalidateEverything(queryClient);
      navigate("/organizations");
    } catch (error) {
      if (isNotFound(error)) {
        toast.error("This record no longer exists.");
        invalidateEverything(queryClient);
        navigate("/organizations");
        return;
      }
      toast.error(errorMessage(error, "Couldn't delete the organization."));
      invalidateEverything(queryClient);
      setDeleteOpen(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        breadcrumb={
          <span>
            <Link to="/organizations" className="hover:text-ink hover:underline">
              Organizations
            </Link>
            <span aria-hidden="true" className="mx-2">
              /
            </span>
            {data.name}
          </span>
        }
        title={data.name}
        tagline={[data.industry, websiteLabel].filter(Boolean).join(" · ") || undefined}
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
            title="Contacts"
            count={data.contacts.length}
            action={
              <Button variant="secondary" size="sm" onClick={() => setContactOpen(true)}>
                <Plus aria-hidden="true" className="h-4 w-4" />
                Add contact
              </Button>
            }
          >
            {data.contacts.length === 0 ? (
              <EmptyState
                title="No contacts yet."
                description="Add the people you deal with at this company."
                action={
                  <Button size="sm" onClick={() => setContactOpen(true)}>
                    <Plus aria-hidden="true" className="h-4 w-4" />
                    Add contact
                  </Button>
                }
              />
            ) : (
              <ul className="divide-y divide-line">
                {data.contacts.map((contact) => (
                  <li
                    key={contact.id}
                    className="flex items-center justify-between gap-4 px-6 py-3"
                  >
                    <div className="min-w-0">
                      <Link
                        to={`/contacts/${contact.id}`}
                        className="font-medium text-ink hover:text-info-text hover:underline"
                      >
                        {contact.name}
                      </Link>
                      <p className="truncate text-[12px] text-ink-muted">
                        {contact.job_title ?? "—"}
                        {contact.email ? ` · ${contact.email}` : ""}
                      </p>
                    </div>
                    <Badge className={statusBadgeClass(contact.status)}>
                      {statusLabel(contact.status)}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel
            title="Deals"
            count={data.deals.length}
            action={
              <Button variant="secondary" size="sm" onClick={() => setDealOpen(true)}>
                <Plus aria-hidden="true" className="h-4 w-4" />
                Add deal
              </Button>
            }
          >
            {data.deals.length === 0 ? (
              <EmptyState
                title="No deals yet."
                description="Add a potential sale for this company."
                action={
                  <Button size="sm" onClick={() => setDealOpen(true)}>
                    <Plus aria-hidden="true" className="h-4 w-4" />
                    Add deal
                  </Button>
                }
              />
            ) : (
              <ul className="divide-y divide-line">
                {data.deals.map((deal) => (
                  <li key={deal.id} className="flex items-center justify-between gap-4 px-6 py-3">
                    <div className="min-w-0">
                      <Link
                        to={`/deals/${deal.id}`}
                        className="font-medium text-ink hover:text-info-text hover:underline"
                      >
                        {deal.name}
                      </Link>
                      <p className="text-[12px] text-ink-muted">
                        {deal.main_contact?.name ?? "No main contact"}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 text-right">
                      {deal.is_late ? <LatePill label={lateLabel(deal.close_date, today)} /> : null}
                      <Badge className={stageInfo(deal.stage).badgeClass}>{deal.stage_label}</Badge>
                      <span className="mono w-20 text-[13px] text-ink">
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
                  Website
                </dt>
                <dd className="mt-0.5">
                  {data.website ? (
                    <a
                      href={data.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-info-text hover:underline"
                    >
                      {websiteLabel}
                    </a>
                  ) : (
                    <span className="text-ink-muted">—</span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-[12px] font-semibold uppercase tracking-[0.04em] text-ink-muted">
                  Industry
                </dt>
                <dd className="mt-0.5">{data.industry ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-[12px] font-semibold uppercase tracking-[0.04em] text-ink-muted">
                  Notes
                </dt>
                <dd className="mt-0.5 whitespace-pre-line leading-6 text-ink">
                  {data.notes ?? "—"}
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
                  Last updated
                </dt>
                <dd className="mono mt-0.5 text-[13px]">{formatDetailDate(data.updated_at)}</dd>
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

      <OrganizationFormDialog open={editOpen} onOpenChange={setEditOpen} organization={data} />
      <ContactFormDialog
        open={contactOpen}
        onOpenChange={setContactOpen}
        defaultOrganizationId={data.id}
      />
      <DealFormDialog open={dealOpen} onOpenChange={setDealOpen} defaultOrganizationId={data.id} />
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete organization?"
        message={preview.data ? organizationDeleteMessage(preview.data) : undefined}
        loading={preview.isPending}
        error={
          preview.isError
            ? errorMessage(preview.error, "Couldn't load the deletion preview.")
            : null
        }
        busy={busy}
        confirmLabel="Delete organization"
        onConfirm={confirmDelete}
      />
    </div>
  );
}
