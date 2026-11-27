import { Outlet } from "react-router-dom";
import { Button } from "../../components/ui/Button";
import { useSession } from "../../app/SessionProvider";
import { SignInPage } from "./SignInPage";

function LoadFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <main className="grid min-h-screen place-items-center bg-sidebar px-6">
      <div role="alert" className="rounded-[24px] bg-surface p-8 text-center">
        <p className="text-[15px] font-semibold text-ink">Couldn&apos;t load Accountable.</p>
        <Button className="mt-4" onClick={onRetry}>
          Retry
        </Button>
      </div>
    </main>
  );
}

/**
 * Nothing behind it renders until the session is known. Signed out, every
 * address shows the sign-in screen and keeps the address, so signing in lands
 * on the page that was asked for (SI1, SI7).
 */
export function SessionGate() {
  const { status, retry } = useSession();
  if (status === "checking") {
    // A quiet wait: neither the app nor the form flashes while a saved session is read.
    return <div className="min-h-screen bg-sidebar" aria-busy="true" />;
  }
  if (status === "failed") return <LoadFailed onRetry={retry} />;
  if (status === "signed-in") return <Outlet />;
  return <SignInPage />;
}
