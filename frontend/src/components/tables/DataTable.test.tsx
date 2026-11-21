import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DataTable, type DataColumn } from "./DataTable";
import { Pagination } from "../ui/Pagination";
import { StatusFilter } from "./StatusFilter";

interface Row {
  id: number;
  name: string;
  stage: string;
}

const columns: DataColumn<Row>[] = [
  { id: "name", label: "Name", sortKey: "name", render: (row) => row.name },
  { id: "stage", label: "Stage", sortKey: "stage", render: (row) => row.stage },
];

const rows: Row[] = [
  { id: 1, name: "Alpha", stage: "New" },
  { id: 2, name: "Beta", stage: "Won" },
];

function table(overrides: Partial<Parameters<typeof DataTable<Row>>[0]> = {}) {
  return (
    <DataTable<Row>
      caption="Test rows"
      columns={columns}
      rows={rows}
      getRowKey={(row) => row.id}
      sort="name"
      dir="asc"
      onSort={() => {}}
      empty={<p>No rows yet.</p>}
      noMatch={<p>No rows match.</p>}
      {...overrides}
    />
  );
}

describe("DataTable", () => {
  it("marks the active sort heading and toggles direction", async () => {
    const onSort = vi.fn();
    const user = userEvent.setup();
    render(table({ onSort }));

    const nameHeader = screen.getByRole("columnheader", { name: /name/i });
    expect(nameHeader).toHaveAttribute("aria-sort", "ascending");
    const stageHeader = screen.getByRole("columnheader", { name: /stage/i });
    expect(stageHeader).toHaveAttribute("aria-sort", "none");

    await user.click(screen.getByRole("button", { name: /name/i }));
    expect(onSort).toHaveBeenCalledWith("name");
  });

  it("shows descending on the active heading", () => {
    render(table({ dir: "desc" }));
    expect(screen.getByRole("columnheader", { name: /name/i })).toHaveAttribute(
      "aria-sort",
      "descending",
    );
  });

  it("keeps rows visible while fetching", () => {
    const { rerender } = render(table());
    expect(screen.getByText("Alpha")).toBeInTheDocument();
    rerender(table({ loading: true }));
    expect(screen.getByText("Alpha")).toBeInTheDocument();
    expect(screen.getByText("Beta")).toBeInTheDocument();
  });

  it("distinguishes empty from no-match", () => {
    const { rerender } = render(table({ rows: [] }));
    expect(screen.getByText("No rows yet.")).toBeInTheDocument();
    rerender(table({ rows: [], noMatch: <p>No rows match.</p>, noMatchActive: true }));
    expect(screen.getByText("No rows match.")).toBeInTheDocument();
  });
});

describe("Pagination", () => {
  it("shows the range and disables the ends", async () => {
    const onPage = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(
      <Pagination page={1} pages={3} total={45} pageSize={20} onPage={onPage} />,
    );
    expect(screen.getByText(/Showing/)).toHaveTextContent("Showing 1–20 of 45");
    expect(screen.getByRole("button", { name: /previous/i })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: /next/i }));
    expect(onPage).toHaveBeenCalledWith(2);

    rerender(
      <Pagination page={3} pages={3} total={45} pageSize={20} onPage={onPage} />,
    );
    expect(screen.getByText(/Showing/)).toHaveTextContent("Showing 41–45 of 45");
    expect(screen.getByRole("button", { name: /next/i })).toBeDisabled();
  });
});

describe("StatusFilter", () => {
  it("exposes the selected status and changes it", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<StatusFilter value="all" onChange={onChange} />);
    expect(screen.getByRole("button", { name: "All" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await user.click(screen.getByRole("button", { name: "Customer" }));
    expect(onChange).toHaveBeenCalledWith("customer");
  });
});
