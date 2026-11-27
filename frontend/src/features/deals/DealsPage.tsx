import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { Deal, ListEnvelope } from "../../api/types";
import {
  apiRequest,
  buildQuery,
  errorMessage,
  isNotFound,
  invalidateEverything,
} from "../../api/client";
import { queryKeys } from "../../api/queryKeys";
import { useToday } from "../../api/hooks";
import {
  parseTableState,
  serializeTableState,
  withPage,
  withSearch,
  withSort,
} from "../../lib/tableState";
import { formatTableDate, lateLabel } from "../../lib/dates";
import { formatMoney } from "../../lib/money";
import { stageInfo } from "../../lib/stages";
import { dealDeleteMessage } from "../../lib/deleteMessages";
import { PageHeader } from "../../components/layout/PageHeader";
import { Panel } from "../../components/ui/Panel";
import { Button } from "../../components/ui/Button";
import { SearchInput } from "../../components/ui/SearchInput";
import { DataTable, NoMatch, type DataColumn } from "../../components/tables/DataTable";
import { Pagination } from "../../components/ui/Pagination";
import { EmptyState } from "../../components/ui/EmptyState";
import { ErrorPanel } from "../../components/ui/ErrorPanel";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { Badge, LatePill } from "../../components/ui/Badge";
import { DealFormDialog } from "./DealFormDialog";

const SORTS = [
  "name",
  "organization_name",
  "stage",
  "value_cents",
  "probability",
  "close_date",
  "main_contact_name",
  "created_at",
];
const OPTIONS = { sorts: SORTS, defaultSort: "name" } as const;

export function DealsPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const state = parseTableState(searchParams, OPTIONS);
  const today = useToday();

  const params = {
    q: state.q,
    sort: state.sort,
    dir: state.dir,
    page: state.page,
  };
  const deals = useQuery({
    queryKey: queryKeys.deals(params),
    queryFn: () => apiRequest<ListEnvelope<Deal>>(`/deals${buildQuery(params)}`),
  });

  const update = (next: typeof state) => {
    setSearchParams(serializeTableState(next, OPTIONS), { replace: true });
  };

  useEffect(() => {
    if (deals.data && deals.data.page !== state.page) {
      update(withPage(state, deals.data.page));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deals.data]);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Deal | null>(null);
  const [deleting, setDeleting] = useState<Deal | null>(null);
  const [busy, setBusy] = useState(false);

  const preview = useQuery({
    queryKey: queryKeys.dealDeletion(deleting?.id ?? 0),
    queryFn: () =>
      apiRequest<Parameters<typeof dealDeleteMessage>[0]>(`/deals/${deleting?.id}/deletion`),
    enabled: Boolean(deleting),
  });

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await apiRequest(`/deals/${deleting.id}`, { method: "DELETE" });
      toast.success("Deal deleted.");
      invalidateEverything(queryClient);
      setDeleting(null);
    } catch (error) {
      if (isNotFound(error)) {
        toast.error("This record no longer exists.");
        invalidateEverything(queryClient);
        setDeleting(null);
        return;
      }
      toast.error(errorMessage(error, "Couldn't delete the deal."));
      invalidateEverything(queryClient);
    } finally {
      setBusy(false);
    }
  };

  const columns: DataColumn<Deal>[] = [
    {
      id: "name",
      label: "Name",
      sortKey: "name",
      flexible: true,
      render: (deal) => (
        <span className="block truncate">
          <Link
            to={`/deals/${deal.id}`}
            className="font-medium text-ink hover:text-info-text hover:underline"
            title={deal.name}
          >
            {deal.name}
          </Link>
        </span>
      ),
    },
    {
      id: "organization",
      label: "Organization",
      sortKey: "organization_name",
      flexible: true,
      render: (deal) =>
        deal.organization ? (
          <span className="block truncate">
            <Link
              to={`/organizations/${deal.organization.id}`}
              className="hover:text-info-text hover:underline"
              title={deal.organization.name}
            >
              {deal.organization.name}
            </Link>
          </span>
        ) : (
          <span className="text-ink-muted">—</span>
        ),
    },
    {
      id: "stage",
      label: "Stage",
      sortKey: "stage",
      render: (deal) => (
        <Badge className={stageInfo(deal.stage).badgeClass}>{deal.stage_label}</Badge>
      ),
    },
    {
      id: "value",
      label: "Value",
      sortKey: "value_cents",
      className: "text-right",
      headerClassName: "text-right",
      render: (deal) => <span className="mono text-[13px]">{formatMoney(deal.value_cents)}</span>,
    },
    {
      id: "probability",
      label: "Probability",
      sortKey: "probability",
      className: "text-right",
      headerClassName: "text-right",
      render: (deal) => (
        <span className="mono text-[13px] text-ink-muted">{deal.probability}%</span>
      ),
    },
    {
      id: "close",
      label: "Close date",
      sortKey: "close_date",
      render: (deal) => (
        <div className="flex items-center gap-2">
          <span
            className={
              deal.is_late ? "mono text-[13px] text-alert-text" : "mono text-[13px] text-ink"
            }
          >
            {formatTableDate(deal.close_date, today)}
          </span>
          {deal.is_late ? <LatePill label={lateLabel(deal.close_date, today)} /> : null}
        </div>
      ),
    },
    {
      id: "contact",
      label: "Main contact",
      sortKey: "main_contact_name",
      flexible: true,
      render: (deal) =>
        deal.main_contact ? (
          <span className="block truncate">
            <Link
              to={`/contacts/${deal.main_contact.id}`}
              className="hover:text-info-text hover:underline"
              title={deal.main_contact.name}
            >
              {deal.main_contact.name}
            </Link>
          </span>
        ) : (
          <span className="text-ink-muted">—</span>
        ),
    },
    {
      id: "actions",
      label: "Actions",
      headerClassName: "text-right",
      className: "text-right",
      render: (deal) => (
        <div className="flex items-center justify-end gap-1">
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Edit ${deal.name}`}
            onClick={() => {
              setEditing(deal);
              setFormOpen(true);
            }}
          >
            <Pencil aria-hidden="true" className="h-[17px] w-[17px]" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Delete ${deal.name}`}
            onClick={() => setDeleting(deal)}
          >
            <Trash2 aria-hidden="true" className="h-[17px] w-[17px] text-alert-text" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Deals"
        tagline="Every sale in play, and what is expected."
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            New deal
          </Button>
        }
      />
      <Panel title="All deals" count={deals.data?.total} bodyClassName="">
        <div className="px-6 pb-4">
          <SearchInput
            value={state.q}
            onChange={(q) => update(withSearch(state, q))}
            placeholder="Search deals"
          />
        </div>
        {deals.isError ? (
          <ErrorPanel message="Couldn't load deals." onRetry={() => deals.refetch()} />
        ) : (
          <DataTable
            caption="Deals"
            columns={columns}
            rows={deals.data?.items ?? []}
            getRowKey={(deal) => deal.id}
            sort={state.sort}
            dir={state.dir}
            onSort={(sort) => update(withSort(state, sort))}
            noMatchActive={Boolean(state.q)}
            loading={deals.isPending}
            empty={
              <EmptyState
                title="No deals yet."
                description="Add the first potential sale."
                action={
                  <Button
                    onClick={() => {
                      setEditing(null);
                      setFormOpen(true);
                    }}
                  >
                    <Plus aria-hidden="true" className="h-4 w-4" />
                    New deal
                  </Button>
                }
              />
            }
            noMatch={
              <NoMatch
                title="No deals match your search."
                action={
                  <Button variant="secondary" onClick={() => update(withSearch(state, ""))}>
                    Clear search
                  </Button>
                }
              />
            }
            footer={
              deals.data ? (
                <Pagination
                  page={deals.data.page}
                  pages={deals.data.pages}
                  total={deals.data.total}
                  pageSize={deals.data.page_size}
                  onPage={(page) => update(withPage(state, page))}
                />
              ) : undefined
            }
          />
        )}
      </Panel>

      <DealFormDialog
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditing(null);
        }}
        deal={editing}
        defaultStage="new"
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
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
