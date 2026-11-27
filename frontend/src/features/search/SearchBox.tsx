import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { useNavigate } from "react-router-dom";
import { AlertCircle, RotateCcw, Search, X } from "lucide-react";
import { cn } from "../../lib/cn";
import { navItem } from "../../components/layout/navItems";
import { Button } from "../../components/ui/Button";
import { SEARCH_SECTIONS, type SearchHit, type SearchResults, type SearchSection } from "./types";
import { useSearch } from "./useSearch";

const DEBOUNCE_MS = 250;
const MAX_LENGTH = 120;

const SECTION_PATHS: Record<SearchSection, string> = {
  organizations: "/organizations",
  contacts: "/contacts",
  deals: "/deals",
};

/** A row in the listbox: a record, or the "Show all in …" row that ends a group. */
interface Entry {
  key: string;
  /** Place in the whole list, across groups, for the highlight. */
  position: number;
  section: SearchSection;
  hit?: SearchHit;
  href: string;
}

interface Group {
  section: SearchSection;
  label: string;
  entries: Entry[];
}

function buildGroups(results: SearchResults | undefined, query: string): Group[] {
  if (!results) return [];
  const groups = SEARCH_SECTIONS.filter((section) => results[section].items.length > 0).map(
    (section) => {
      const path = SECTION_PATHS[section];
      const entries: Omit<Entry, "position">[] = results[section].items.map((hit) => ({
        key: `${section}-${hit.id}`,
        section,
        hit,
        href: `${path}/${hit.id}`,
      }));
      if (results[section].has_more) {
        entries.push({
          key: `${section}-all`,
          section,
          href: `${path}?q=${encodeURIComponent(query)}`,
        });
      }
      return { section, label: navItem(path).label, entries };
    },
  );
  let position = 0;
  return groups.map((group) => ({
    ...group,
    entries: group.entries.map((entry) => ({ ...entry, position: position++ })),
  }));
}

function countLabel(count: number): string {
  return count === 1 ? "1 result" : `${count} results`;
}

function useDebounced(value: string): string {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [value]);
  return debounced;
}

export function SearchBox() {
  const inputId = useId();
  const listboxId = useId();
  const input = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState({ query: "", index: -1 });

  const trimmed = text.trim();
  const debounced = useDebounced(trimmed);
  const query = trimmed ? debounced : "";
  const search = useSearch(query);
  const groups = buildGroups(search.data, query);
  const entries = groups.flatMap((group) => group.entries);
  const activeIndex = active.query === query ? active.index : -1;
  const showing = open && query !== "";
  const hasResults = showing && entries.length > 0;

  function close() {
    setOpen(false);
    setActive({ query, index: -1 });
  }

  function clear() {
    setText("");
    close();
  }

  function openEntry(entry: Entry | undefined) {
    if (!entry) return;
    clear();
    navigate(entry.href);
  }

  function move(step: number) {
    if (!entries.length) return;
    setOpen(true);
    const from = activeIndex < 0 ? (step > 0 ? -1 : 0) : activeIndex;
    setActive({ query, index: (from + step + entries.length) % entries.length });
  }

  function onEnter() {
    if (search.isError && !search.data) {
      void search.refetch();
      return;
    }
    if (showing) openEntry(entries[Math.max(activeIndex, 0)]);
  }

  function onEscape() {
    if (showing) close();
    else clear();
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    const actions: Record<string, () => void> = {
      ArrowDown: () => move(1),
      ArrowUp: () => move(-1),
      Enter: onEnter,
      Escape: onEscape,
    };
    if (event.key === "Tab") close();
    const action = actions[event.key];
    if (!action) return;
    event.preventDefault();
    action();
  }

  return (
    <div className="flex min-w-0 flex-1 items-center gap-3">
      <label htmlFor={inputId} className="shrink-0 text-[13px] font-semibold text-ink">
        Search all records
      </label>
      <div className="relative w-full max-w-[420px]">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
        />
        <input
          ref={input}
          id={inputId}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showing}
          aria-controls={hasResults ? listboxId : undefined}
          aria-activedescendant={
            hasResults && activeIndex >= 0 ? `${listboxId}-${activeIndex}` : undefined
          }
          autoComplete="off"
          maxLength={MAX_LENGTH}
          placeholder="Organization, contact or deal"
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={close}
          onKeyDown={onKeyDown}
          className={cn(
            "h-10 w-full rounded-[12px] border border-control-line bg-surface pl-9 pr-9 text-[14px] text-ink placeholder:text-ink-muted transition-colors",
            "focus:border-focus focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
          )}
        />
        {text ? (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              clear();
              input.current?.focus();
            }}
            className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-md text-ink-muted hover:bg-hover-tint hover:text-ink"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        ) : null}
        {showing ? (
          <ResultsPopup
            listboxId={listboxId}
            groups={groups}
            activeIndex={activeIndex}
            status={popupStatus(search, entries.length)}
            onHover={(index) => setActive({ query, index })}
            onOpen={openEntry}
            onRetry={() => void search.refetch()}
          />
        ) : null}
        <p role="status" aria-live="polite" className="sr-only">
          {showing ? announcement(search, entries.filter((entry) => entry.hit).length) : ""}
        </p>
      </div>
    </div>
  );
}

type PopupStatus = "results" | "searching" | "empty" | "error";

interface SearchState {
  data?: SearchResults;
  isError: boolean;
}

function popupStatus(search: SearchState, count: number): PopupStatus {
  if (count > 0) return "results";
  if (search.isError) return "error";
  if (!search.data) return "searching";
  return "empty";
}

function announcement(search: SearchState, count: number): string {
  const messages: Record<PopupStatus, string> = {
    results: countLabel(count),
    searching: "Searching",
    empty: "No records match your search.",
    error: "Couldn't search.",
  };
  return messages[popupStatus(search, count)];
}

function ResultsPopup({
  listboxId,
  groups,
  activeIndex,
  status,
  onHover,
  onOpen,
  onRetry,
}: {
  listboxId: string;
  groups: Group[];
  activeIndex: number;
  status: PopupStatus;
  onHover: (index: number) => void;
  onOpen: (entry: Entry) => void;
  onRetry: () => void;
}) {
  const entries = groups.flatMap((group) => group.entries);
  function entryAt(target: EventTarget): Entry | undefined {
    const option = (target as Element).closest?.("[data-position]");
    return option ? entries[Number(option.getAttribute("data-position"))] : undefined;
  }
  return (
    // The options take no focus, so pointer events are handled here for the whole list.
    <div
      role="presentation"
      // Keeps focus in the box, so a click opens a result instead of closing the list first.
      onMouseDown={(event) => event.preventDefault()}
      onMouseMove={(event) => {
        const entry = entryAt(event.target);
        if (entry && entry.position !== activeIndex) onHover(entry.position);
      }}
      onClick={(event) => {
        const entry = entryAt(event.target);
        if (entry) onOpen(entry);
      }}
      className="absolute left-0 right-0 top-full z-40 mt-2 rounded-[20px] bg-surface-raised p-2 shadow-floating"
    >
      {status === "results" ? (
        <div role="listbox" id={listboxId} aria-label="Search results">
          {groups.map((group) => (
            <div key={group.section} role="group" aria-labelledby={`${listboxId}-${group.section}`}>
              <div
                id={`${listboxId}-${group.section}`}
                role="presentation"
                className="px-3 pb-1 pt-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-ink-muted"
              >
                {group.label}
              </div>
              {group.entries.map((entry) => (
                <ResultRow
                  key={entry.key}
                  id={`${listboxId}-${entry.position}`}
                  entry={entry}
                  label={group.label}
                  highlighted={entry.position === activeIndex}
                />
              ))}
            </div>
          ))}
        </div>
      ) : (
        <PopupMessage status={status} onRetry={onRetry} />
      )}
    </div>
  );
}

function PopupMessage({ status, onRetry }: { status: PopupStatus; onRetry: () => void }) {
  if (status === "error") {
    return (
      <div className="flex items-center justify-between gap-3 px-3 py-1.5">
        <span className="flex items-center gap-2 text-[13px] text-alert-text">
          <AlertCircle aria-hidden="true" className="h-4 w-4" />
          Couldn&apos;t search.
        </span>
        <Button variant="secondary" size="sm" onClick={onRetry}>
          <RotateCcw aria-hidden="true" className="h-4 w-4" />
          Retry
        </Button>
      </div>
    );
  }
  return (
    <p className="flex h-10 items-center px-3 text-[14px] text-ink-muted">
      {status === "searching" ? "Searching" : "No records match your search."}
    </p>
  );
}

function ResultRow({
  id,
  entry,
  label,
  highlighted,
}: {
  id: string;
  entry: Entry;
  label: string;
  highlighted: boolean;
}) {
  const Icon = navItem(SECTION_PATHS[entry.section]).icon;
  return (
    <div
      id={id}
      role="option"
      aria-selected={highlighted}
      data-position={entry.position}
      className={cn(
        "flex h-10 cursor-pointer items-center gap-3 rounded-[12px] px-3 text-[14px]",
        highlighted ? "bg-hover-tint text-ink" : "text-ink",
      )}
    >
      {entry.hit ? (
        <>
          <Icon
            aria-hidden="true"
            className={cn("h-[18px] w-[18px] shrink-0", !highlighted && "text-ink-muted")}
            strokeWidth={1.75}
          />
          <span className="min-w-0 flex-1 truncate">{entry.hit.name}</span>
          {entry.hit.detail ? (
            <span
              className={cn(
                "min-w-0 max-w-[50%] shrink truncate text-[13px]",
                highlighted ? "text-ink" : "text-ink-muted",
              )}
            >
              {entry.hit.detail}
            </span>
          ) : null}
        </>
      ) : (
        <span
          className={cn("truncate font-semibold", highlighted ? "text-ink" : "text-primary-text")}
        >
          Show all in {label}
        </span>
      )}
    </div>
  );
}
