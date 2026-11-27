import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { Contact, ListEnvelope } from "../../api/types";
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
  withStatus,
} from "../../lib/tableState";
import { formatTableDate } from "../../lib/dates";
import { contactDeleteMessage } from "../../lib/deleteMessages";
import { statusBadgeClass, statusLabel } from "../../lib/stages";
import { PageHeader } from "../../components/layout/PageHeader";
import { Panel } from "../../components/ui/Panel";
import { Button } from "../../components/ui/Button";
import { SearchInput } from "../../components/ui/SearchInput";
import { DataTable, NoMatch, type DataColumn } from "../../components/tables/DataTable";
import { StatusFilter } from "../../components/tables/StatusFilter";
import { Pagination } from "../../components/ui/Pagination";
import { EmptyState } from "../../components/ui/EmptyState";
import { ErrorPanel } from "../../components/ui/ErrorPanel";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { Badge } from "../../components/ui/Badge";
import { ContactFormDialog } from "./ContactFormDialog";

const SORTS = ["name", "organization_name", "job_title", "email", "phone", "status", "created_at"];
const OPTIONS = {
  sorts: SORTS,
  defaultSort: "name",
  statuses: ["lead", "qualified", "customer"] as const,
};

export function ContactsPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const state = parseTableState(searchParams, OPTIONS);
  const today = useToday();

  const params = {
    q: state.q,
    status: state.status === "all" ? "" : state.status,
    sort: state.sort,
    dir: state.dir,
    page: state.page,
  };
  const contacts = useQuery({
    queryKey: queryKeys.contacts(params),
    queryFn: () => apiRequest<ListEnvelope<Contact>>(`/contacts${buildQuery(params)}`),
  });

  const update = (next: typeof state) => {
    setSearchParams(serializeTableState(next, OPTIONS), { replace: true });
  };

  useEffect(() => {
    if (contacts.data && contacts.data.page !== state.page) {
      update(withPage(state, contacts.data.page));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contacts.data]);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Contact | null>(null);
  const [deleting, setDeleting] = useState<Contact | null>(null);
  const [busy, setBusy] = useState(false);

  const preview = useQuery({
    queryKey: queryKeys.contactDeletion(deleting?.id ?? 0),
    queryFn: () =>
      apiRequest<Parameters<typeof contactDeleteMessage>[0]>(`/contacts/${deleting?.id}/deletion`),
    enabled: Boolean(deleting),
  });

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await apiRequest(`/contacts/${deleting.id}`, { method: "DELETE" });
      toast.success("Contact deleted.");
      invalidateEverything(queryClient);
      setDeleting(null);
    } catch (error) {
      if (isNotFound(error)) {
        toast.error("This record no longer exists.");
        invalidateEverything(queryClient);
        setDeleting(null);
        return;
      }
      toast.error(errorMessage(error, "Couldn't delete the contact."));
      invalidateEverything(queryClient);
    } finally {
      setBusy(false);
    }
  };

  const columns: DataColumn<Contact>[] = [
    {
      id: "name",
      label: "Name",
      sortKey: "name",
      flexible: true,
      headerClassName: "w-[14%]",
      render: (contact) => (
        <span className="block truncate">
          <Link
            to={`/contacts/${contact.id}`}
            className="font-medium text-ink hover:text-info-text hover:underline"
            title={contact.name}
          >
            {contact.name}
          </Link>
        </span>
      ),
    },
    {
      id: "organization",
      label: "Organization",
      sortKey: "organization_name",
      flexible: true,
      headerClassName: "w-[14%]",
      render: (contact) =>
        contact.organization ? (
          <span className="block truncate">
            <Link
              to={`/organizations/${contact.organization.id}`}
              className="hover:text-info-text hover:underline"
              title={contact.organization.name}
            >
              {contact.organization.name}
            </Link>
          </span>
        ) : (
          <span className="text-ink-muted">No organization</span>
        ),
    },
    {
      id: "job",
      label: "Job title",
      sortKey: "job_title",
      flexible: true,
      headerClassName: "w-[13%]",
      render: (contact) =>
        contact.job_title ? (
          <span className="block truncate" title={contact.job_title}>
            {contact.job_title}
          </span>
        ) : (
          <span className="text-ink-muted">—</span>
        ),
    },
    {
      id: "email",
      label: "Email",
      sortKey: "email",
      flexible: true,
      // Email addresses are the longest values, so they get the widest share.
      headerClassName: "w-[19%]",
      render: (contact) =>
        contact.email ? (
          <a
            href={`mailto:${contact.email}`}
            className="block truncate text-info-text hover:underline"
            title={contact.email}
          >
            {contact.email}
          </a>
        ) : (
          <span className="text-ink-muted">—</span>
        ),
    },
    {
      id: "phone",
      label: "Phone",
      sortKey: "phone",
      render: (contact) => (
        <span className="mono text-[13px]">
          {contact.phone ?? <span className="text-ink-muted">—</span>}
        </span>
      ),
    },
    {
      id: "status",
      label: "Status",
      sortKey: "status",
      render: (contact) => (
        <Badge className={statusBadgeClass(contact.status)}>{statusLabel(contact.status)}</Badge>
      ),
    },
    {
      id: "created",
      label: "Added",
      sortKey: "created_at",
      render: (contact) => (
        <span className="mono text-[13px] text-ink-muted">
          {formatTableDate(contact.created_at, today)}
        </span>
      ),
    },
    {
      id: "actions",
      label: "Actions",
      headerClassName: "text-right",
      className: "text-right",
      render: (contact) => (
        <div className="flex items-center justify-end gap-1">
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Edit ${contact.name}`}
            onClick={() => {
              setEditing(contact);
              setFormOpen(true);
            }}
          >
            <Pencil aria-hidden="true" className="h-[17px] w-[17px]" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Delete ${contact.name}`}
            onClick={() => setDeleting(contact)}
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
        title="Contacts"
        tagline="The people behind the deals."
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            New contact
          </Button>
        }
      />
      <Panel title="All contacts" count={contacts.data?.total} bodyClassName="">
        <div className="flex flex-wrap items-end gap-6 px-6 pb-4">
          <SearchInput
            value={state.q}
            onChange={(q) => update(withSearch(state, q))}
            placeholder="Search contacts"
          />
          <StatusFilter
            value={state.status}
            onChange={(status) => update(withStatus(state, status))}
          />
        </div>
        {contacts.isError ? (
          <ErrorPanel message="Couldn't load contacts." onRetry={() => contacts.refetch()} />
        ) : (
          <DataTable
            caption="Contacts"
            columns={columns}
            rows={contacts.data?.items ?? []}
            getRowKey={(contact) => contact.id}
            sort={state.sort}
            dir={state.dir}
            onSort={(sort) => update(withSort(state, sort))}
            noMatchActive={Boolean(state.q) || state.status !== "all"}
            loading={contacts.isPending}
            empty={
              <EmptyState
                title="No contacts yet."
                description="Add the first person you work with."
                action={
                  <Button
                    onClick={() => {
                      setEditing(null);
                      setFormOpen(true);
                    }}
                  >
                    <Plus aria-hidden="true" className="h-4 w-4" />
                    New contact
                  </Button>
                }
              />
            }
            noMatch={
              <NoMatch
                title="No contacts match your filters."
                action={
                  <Button
                    variant="secondary"
                    onClick={() => {
                      update({ ...withStatus(state, "all"), q: "" });
                    }}
                  >
                    Clear filters
                  </Button>
                }
              />
            }
            footer={
              contacts.data ? (
                <Pagination
                  page={contacts.data.page}
                  pages={contacts.data.pages}
                  total={contacts.data.total}
                  pageSize={contacts.data.page_size}
                  onPage={(page) => update(withPage(state, page))}
                />
              ) : undefined
            }
          />
        )}
      </Panel>

      <ContactFormDialog
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditing(null);
        }}
        contact={editing}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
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
