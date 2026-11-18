import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ConfirmDialog } from "./ConfirmDialog";

describe("ConfirmDialog", () => {
  it("keeps confirm disabled while the preview loads", () => {
    render(
      <ConfirmDialog
        open
        onOpenChange={() => {}}
        title="Delete organization?"
        message="This deletes 3 contacts."
        loading
        onConfirm={() => {}}
      />,
    );
    expect(screen.getByRole("button", { name: "Delete" })).toBeDisabled();
    expect(screen.getByText(/checking what goes with it/i)).toBeInTheDocument();
  });

  it("shows the body and calls delete once", async () => {
    const onConfirm = vi.fn();
    const user = userEvent.setup();
    render(
      <ConfirmDialog
        open
        onOpenChange={() => {}}
        title="Delete contact?"
        message="This deletes 5 activities."
        confirmLabel="Delete contact"
        onConfirm={onConfirm}
      />,
    );
    expect(screen.getByText("This deletes 5 activities.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Delete contact" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("keeps the dialog open on failure and shows the error", () => {
    render(
      <ConfirmDialog
        open
        onOpenChange={() => {}}
        title="Delete deal?"
        message="This deletes 3 activities."
        error="Couldn't delete the deal."
        onConfirm={() => {}}
      />,
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Couldn't delete the deal.");
    expect(screen.getByRole("button", { name: "Delete" })).toBeDisabled();
  });
});
