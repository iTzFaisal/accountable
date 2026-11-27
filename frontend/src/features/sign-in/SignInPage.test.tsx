import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SessionContext, type SignInOutcome } from "../../app/SessionProvider";
import { fakeSession } from "../../test/session";
import { SignInPage } from "./SignInPage";

function renderPage(status: "signed-out" | "ended" = "signed-out") {
  const session = fakeSession(status);
  render(
    <SessionContext.Provider value={session}>
      <SignInPage />
    </SessionContext.Provider>,
  );
  return session;
}

async function fillAndSubmit(email = "priya.shah@acme.test", password = "secret") {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Email"), email);
  await user.type(screen.getByLabelText("Password"), password);
  await user.click(screen.getByRole("button", { name: "Sign in" }));
}

describe("SignInPage", () => {
  it("labels its fields, fills them from the password manager and focuses Email", () => {
    renderPage();
    expect(screen.getByRole("main")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Sign in" })).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveAttribute("autocomplete", "username");
    expect(screen.getByLabelText("Password")).toHaveAttribute("autocomplete", "current-password");
    expect(screen.getByLabelText("Email")).toHaveFocus();
    expect(screen.getByText("Your sales at a glance.")).toBeInTheDocument();
    expect(screen.getByText(/Need an account\? Ask the person/)).toBeInTheDocument();
  });

  it("asks for both fields before sending anything", async () => {
    const session = renderPage();
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(screen.getByText("Enter your email address.")).toBeInTheDocument();
    expect(screen.getByText("Enter your password.")).toBeInTheDocument();
    expect(session.signIn).not.toHaveBeenCalled();
  });

  it("submits with Enter and shows Signing in with the button disabled", async () => {
    const session = renderPage();
    let finish: (outcome: SignInOutcome) => void = () => {};
    vi.mocked(session.signIn).mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Email"), "priya.shah@acme.test");
    await user.type(screen.getByLabelText("Password"), "secret{Enter}");
    expect(screen.getByRole("button", { name: "Signing in" })).toBeDisabled();
    expect(session.signIn).toHaveBeenCalledWith("priya.shah@acme.test", "secret");
    finish("signed-in");
    expect(await screen.findByRole("button", { name: "Sign in" })).toBeEnabled();
  });

  it.each([
    ["wrong-password", "That email and password don't match. Try again."],
    ["too-many-tries", "Too many tries. Wait a few minutes and try again."],
    ["failed", "Couldn't sign in. Check your connection and try again."],
  ] as const)("explains %s, announced, keeping the email", async (outcome, message) => {
    const session = renderPage();
    vi.mocked(session.signIn).mockResolvedValue(outcome);
    await fillAndSubmit();
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.getByLabelText("Email")).toHaveValue("priya.shah@acme.test");
    expect(screen.getByLabelText("Password")).toHaveValue("");
  });

  it("says when the session has ended", () => {
    renderPage("ended");
    expect(screen.getByRole("alert")).toHaveTextContent("Your session has ended. Sign in again.");
  });
});
