import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Badge, LatePill } from "./Badge";
import { EmptyState } from "./EmptyState";
import { ErrorPanel } from "./ErrorPanel";
import { Pagination } from "./Pagination";
import { Panel, Skeleton, SkeletonRows } from "./Panel";
import { SearchInput } from "./SearchInput";
import { Select, Textarea } from "./Select";

describe("badges", () => {
  it("renders a badge and the late pill", () => {
    render(
      <>
        <Badge className="extra">Qualified</Badge>
        <LatePill label="3 days late" />
      </>,
    );
    expect(screen.getByText("Qualified")).toBeInTheDocument();
    expect(screen.getByText("3 days late")).toBeInTheDocument();
  });
});

describe("empty states and errors", () => {
  it("renders no-match and empty variants with an action", () => {
    const { rerender } = render(
      <EmptyState title="Nothing here" description="Add a row." action={<button>Add</button>} />,
    );
    expect(screen.getByText("Nothing here")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add" })).toBeInTheDocument();
    rerender(<EmptyState title="No match" kind="no-match" />);
    expect(screen.getByText("No match")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("shows an error with a retry action and a compact variant", () => {
    const onRetry = vi.fn();
    const { rerender } = render(<ErrorPanel onRetry={onRetry} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Couldn't load this panel.");
    fireEvent.click(screen.getByRole("button", { name: /Retry/ }));
    expect(onRetry).toHaveBeenCalledOnce();
    rerender(<ErrorPanel message="Broken" compact />);
    expect(screen.getByRole("alert")).toHaveTextContent("Broken");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});

describe("panels", () => {
  it("renders title, count, subtitle and action", () => {
    render(
      <Panel
        title="Contacts"
        subtitle="The people"
        count={3}
        countPill
        action={<button>Add</button>}
      >
        <p>Body</p>
      </Panel>,
    );
    expect(screen.getByText("Contacts")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
    expect(screen.getByText("The people")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add" })).toBeInTheDocument();
    expect(screen.getByText("Body")).toBeInTheDocument();
  });

  it("renders a bare panel and skeletons", () => {
    render(
      <Panel>
        <Skeleton className="h-4" />
        <SkeletonRows rows={2} />
      </Panel>,
    );
    expect(screen.getByLabelText("Loading")).toBeInTheDocument();
  });
});

describe("pagination", () => {
  it("shows the range and calls onPage from both buttons", () => {
    const onPage = vi.fn();
    render(<Pagination page={2} pages={3} total={45} pageSize={20} onPage={onPage} />);
    expect(screen.getByText(/21–40/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Previous/ }));
    fireEvent.click(screen.getByRole("button", { name: /Next/ }));
    expect(onPage).toHaveBeenNthCalledWith(1, 1);
    expect(onPage).toHaveBeenNthCalledWith(2, 3);
  });

  it("disables both buttons on a single empty page", () => {
    render(<Pagination page={1} pages={1} total={0} pageSize={20} onPage={() => {}} />);
    expect(screen.getByRole("button", { name: /Previous/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Next/ })).toBeDisabled();
    expect(screen.getByText(/0–0/)).toBeInTheDocument();
  });
});

describe("form controls", () => {
  it("marks invalid selects and textareas", () => {
    render(
      <>
        <Select aria-label="Stage" invalid>
          <option>New</option>
        </Select>
        <Textarea aria-label="Notes" invalid />
      </>,
    );
    expect(screen.getByLabelText("Stage")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Notes")).toHaveAttribute("aria-invalid", "true");
  });
});

describe("search input", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("debounces changes and clears the search", () => {
    vi.useFakeTimers();
    const onChange = vi.fn();
    const { rerender } = render(<SearchInput value="" onChange={onChange} />);
    const input = screen.getByLabelText("Search");
    fireEvent.change(input, { target: { value: "acme" } });
    expect(onChange).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(250);
    });
    expect(onChange).toHaveBeenCalledWith("acme");

    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(onChange).toHaveBeenLastCalledWith("");
    expect(input).toHaveValue("");

    rerender(<SearchInput value="external" onChange={onChange} />);
    expect(input).toHaveValue("external");
    rerender(<SearchInput value="external" onChange={onChange} />);
    expect(input).toHaveValue("external");
  });
});
