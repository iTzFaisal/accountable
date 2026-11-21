import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { ListEnvelope, Organization } from "../../api/types";
import {
  apiRequest,
  buildQuery,
  errorMessage,
  isNotFound,
  invalidateEverything,
} from "../../api/client";
import { queryKeys } from "../../api/queryKeys";
import {
  parseTableState,
  serializeTableState,
  withPage,
  withSearch,
  withSort,
} from "../../lib/tableState";
import { formatTableDate } from "../../lib/dates";
import { useToday } from "../../api/hooks";
import { organizationDeleteMessage } from "../../lib/deleteMessages";
import { PageHeader } from "../../components/layout/PageHeader";
import { Panel } from "../../components/ui/Panel";
import { Button } from "../../components/ui/Button";
import { SearchInput } from "../../components/ui/SearchInput";
import { DataTable, NoMatch, type DataColumn } from "../../components/tables/DataTable";
import { Pagination } from "../../components/ui/Pagination";
import { EmptyState } from "../../components/ui/EmptyState";
import { ErrorPanel } from "../../components/ui/ErrorPanel";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { OrganizationFormDialog } from "./OrganizationFormDialog";

const SORTS = ["name", "industry", "website", "contact_count", "deal_count", "created_at"];
const OPTIONS = { sorts: SORTS, defaultSort: "name" } as const;

export function OrganizationsPage() {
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
  const organizations = useQuery({
    queryKey: queryKeys.organizations(params),
    queryFn: () =>
      apiRequest<ListEnvelope<Organization>>(
        `/organizations${buildQuery(params)}`,
      ),
  });

  const update = (next: typeof state) => {
    setSearchParams(serializeTableState(next, OPTIONS), { replace: true });
  };

  useEffect(() => {
    if (organizations.data && organizations.data.page !== state.page) {
      update(withPage(state, organizations.data.page));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [organizations.data]);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Organization | null>(null);
  const [deleting, setDeleting] = useState<Organization | null>(null);
  const [busy, setBusy] = useState(false);

  const preview = useQuery({
    queryKey: queryKeys.organizationDeletion(deleting?.id ?? 0),
    queryFn: () =>
      apiRequest<Parameters<typeof organizationDeleteMessage>[0]>(
        `/organizations/${deleting?.id}/deletion`,
      ),
    enabled: Boolean(deleting),
  });

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await apiRequest(`/organizations/${deleting.id}`, { method: "DELETE" });
      toast.success("Organization deleted.");
      invalidateEverything(queryClient);
      setDeleting(null);
    } catch (error) {
      if (isNotFound(error)) {
        toast.error("This record no longer exists.");
        invalidateEverything(queryClient);
        setDeleting(null);
        return;
      }
      toast.error(errorMessage(error, "Couldn't delete the organization."));
      invalidateEverything(queryClient);
    } finally {
      setBusy(false);
    }
  };

  const columns: DataColumn<Organization>[] = [
    {
      id: "name",
      label: "Name",
      sortKey: "name",
      render: (organization) => (
        <Link
          to={`/organizations/${organization.id}`}
          className="font-medium text-ink hover:text-info-text hover:underline"
        >
          {organization.name}
        </Link>
      ),
    },
    {
      id: "industry",
      label: "Industry",
      sortKey: "industry",
      render: (organization) =>
        organization.industry ?? <span className="text-ink-muted">—</span>,
    },
    {
      id: "website",
      label: "Website",
      sortKey: "website",
      render: (organization) =>
        organization.website ? (
          <a
            href={organization.website}
            target="_blank"
            rel="noopener noreferrer"
            className="text-info-text hover:underline"
            onClick={(event) => event.stopPropagation()}
          >
            {organization.website.replace(/^https?:\/\//, "")}
          </a>
        ) : (
          <span className="text-ink-muted">—</span>
        ),
    },
    {
      id: "contacts",
      label: "Contacts",
      sortKey: "contact_count",
      className: "w-24",
      render: (organization) => (
        <span className="mono text-[13px] text-ink">
          {organization.contact_count ?? 0}
        </span>
      ),
    },
    {
      id: "deals",
      label: "Deals",
      sortKey: "deal_count",
      className: "w-20",
      render: (organization) => (
        <span className="mono text-[13px] text-ink">
          {organization.deal_count ?? 0}
        </span>
      ),
    },
    {
      id: "created",
      label: "Added",
      sortKey: "created_at",
      render: (organization) => (
        <span className="mono text-[13px] text-ink-muted">
          {formatTableDate(organization.created_at, today)}
        </span>
      ),
    },
    {
      id: "actions",
      label: "Actions",
      headerClassName: "text-right",
      className: "text-right",
      render: (organization) => (
        <div className="flex items-center justify-end gap-1">
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Edit ${organization.name}`}
            onClick={() => {
              setEditing(organization);
              setFormOpen(true);
            }}
          >
            <Pencil aria-hidden="true" className="h-[17px] w-[17px]" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Delete ${organization.name}`}
            onClick={() => setDeleting(organization)}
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
        title="Organizations"
        tagline="The companies you do business with."
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            New organization
          </Button>
        }
      />
      <Panel
        title="All organizations"
        count={organizations.data?.total}
        bodyClassName=""
      >
        <div className="px-6 pb-4">
          <SearchInput
            value={state.q}
            onChange={(q) => update(withSearch(state, q))}
            placeholder="Search organizations"
          />
        </div>
        {organizations.isError ? (
          <ErrorPanel
            message="Couldn't load organizations."
            onRetry={() => organizations.refetch()}
          />
        ) : (
          <DataTable
            caption="Organizations"
            columns={columns}
            rows={organizations.data?.items ?? []}
            getRowKey={(organization) => organization.id}
            sort={state.sort}
            dir={state.dir}
            onSort={(sort) => update(withSort(state, sort))}
            noMatchActive={Boolean(state.q)}
            loading={organizations.isPending}
            empty={
              <EmptyState
                title="No organizations yet."
                description="Add the first company you work with."
                action={
                  <Button
                    onClick={() => {
                      setEditing(null);
                      setFormOpen(true);
                    }}
                  >
                    <Plus aria-hidden="true" className="h-4 w-4" />
                    New organization
                  </Button>
                }
              />
            }
            noMatch={
              <NoMatch
                title="No organizations match your search."
                action={
                  <Button variant="secondary" onClick={() => update(withSearch(state, ""))}>
                    Clear search
                  </Button>
                }
              />
            }
            footer={
              organizations.data ? (
                <Pagination
                  page={organizations.data.page}
                  pages={organizations.data.pages}
                  total={organizations.data.total}
                  pageSize={organizations.data.page_size}
                  onPage={(page) => update(withPage(state, page))}
                />
              ) : undefined
            }
          />
        )}
      </Panel>

      <OrganizationFormDialog
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditing(null);
        }}
        organization={editing}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title="Delete organization?"
        message={
          preview.data ? organizationDeleteMessage(preview.data) : undefined
        }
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
