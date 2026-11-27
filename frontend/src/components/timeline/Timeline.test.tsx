import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Timeline } from "./Timeline";
import type { TimelineItem } from "../../api/types";
import { PRIYA } from "../../test/fixtures";

/** UTC text for a wall-clock time in the browser's zone, so day groups hold in any timezone. */
function utc(year: number, month: number, day: number, hours: number, minutes = 0): string {
  return new Date(year, month - 1, day, hours, minutes).toISOString();
}

const NOW = utc(2026, 11, 18, 12, 30);

const items: TimelineItem[] = [
  {
    kind: "activity",
    id: 2,
    type: "call",
    description: "Walked through the revised quote.",
    occurred_at: utc(2026, 11, 18, 10, 0),
    follow_up_date: "2026-11-21",
    follow_up_done: false,
    added_by: PRIYA,
    changed_by: PRIYA,
  },
  {
    kind: "stage_change",
    id: 1,
    from_stage: "proposal",
    to_stage: "negotiation",
    title: "Moved from Proposal to Negotiation",
    changed_at: utc(2026, 11, 17, 14, 5),
  },
  {
    kind: "activity",
    id: 3,
    type: "note",
    description: "Older note.",
    occurred_at: utc(2026, 11, 10, 9, 0),
    follow_up_date: null,
    follow_up_done: false,
    added_by: null,
    changed_by: null,
  },
];

describe("Timeline", () => {
  it("groups by day in the order it is given", () => {
    render(<Timeline items={items} now={NOW} />);
    expect(screen.getByRole("heading", { name: "Today" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Yesterday" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "10 November 2026" })).toBeInTheDocument();
    expect(screen.getByText("Moved from Proposal to Negotiation")).toBeInTheDocument();
  });

  it("shows who added each activity and nothing on stage changes", () => {
    render(<Timeline items={items} now={NOW} />);
    const today = screen.getByRole("region", { name: "Today" });
    expect(within(today).getByText("Added by Priya Shah")).toBeInTheDocument();
    const yesterday = screen.getByRole("region", { name: "Yesterday" });
    expect(within(yesterday).queryByText(/Added by/)).not.toBeInTheDocument();
    const older = screen.getByRole("region", { name: "10 November 2026" });
    expect(within(older).getByText("Added by Before sign-in")).toBeInTheDocument();
  });

  it("offers Edit and Delete on activities but not stage changes", async () => {
    const onEdit = vi.fn();
    const onDelete = vi.fn();
    const user = userEvent.setup();
    render(<Timeline items={items} now={NOW} onEdit={onEdit} onDelete={onDelete} />);

    const menus = screen.getAllByRole("button", { name: "Activity actions" });
    expect(menus).toHaveLength(2);

    await user.click(menus[0]);
    expect(await screen.findByRole("menuitem", { name: "Edit" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Delete" })).toBeInTheDocument();
    await user.click(screen.getByRole("menuitem", { name: "Edit" }));
    expect(onEdit).toHaveBeenCalledWith(items[0]);

    await user.click(menus[1]);
    await user.click(await screen.findByRole("menuitem", { name: "Delete" }));
    expect(onDelete).toHaveBeenCalledWith(items[2]);
  });

  it("shows an empty line when there is no history", () => {
    render(<Timeline items={[]} now={NOW} />);
    expect(screen.getByText("Nothing has happened yet.")).toBeInTheDocument();
  });
});
