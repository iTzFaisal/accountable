import { useEffect, useRef, useState, type FormEvent } from "react";
import { FormField } from "../../components/forms/FormField";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { useSession, type SignInOutcome } from "../../app/SessionProvider";

const REFUSALS: Record<Exclude<SignInOutcome, "signed-in">, string> = {
  "wrong-password": "That email and password don't match. Try again.",
  "too-many-tries": "Too many tries. Wait a few minutes and try again.",
  failed: "Couldn't sign in. Check your connection and try again.",
};
export const SESSION_ENDED = "Your session has ended. Sign in again.";

interface FieldErrors {
  email?: string;
  password?: string;
}

function fieldErrorsFor(email: string, password: string): FieldErrors {
  return {
    email: email.trim() ? undefined : "Enter your email address.",
    password: password ? undefined : "Enter your password.",
  };
}

/** The only screen anyone signed out can reach, at whatever address they asked for (SI1). */
export function SignInPage() {
  const { status, signIn } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [refusal, setRefusal] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const notice = refusal ?? (status === "ended" ? SESSION_ENDED : null);
  const emailInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    emailInput.current?.focus();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = fieldErrorsFor(email, password);
    setErrors(found);
    if (found.email || found.password) return;
    setSubmitting(true);
    setRefusal(null);
    const outcome = await signIn(email.trim(), password);
    setSubmitting(false);
    if (outcome === "signed-in") return;
    setRefusal(REFUSALS[outcome]);
    setPassword("");
  }

  return (
    <main className="grid min-h-screen place-items-center bg-sidebar px-6 py-12">
      <div className="w-full max-w-[400px]">
        <div className="mb-8 text-center text-ink-on-dark">
          <p className="text-[28px] font-semibold tracking-[-0.025em]">
            Accountable<span className="text-primary">.</span>
          </p>
          <p className="serif mt-1 text-[20px] italic">Your sales at a glance.</p>
        </div>
        <form
          noValidate
          onSubmit={submit}
          aria-labelledby="sign-in-title"
          className="rounded-[24px] bg-surface p-8 shadow-[var(--panel-shadow)]"
        >
          <h1 id="sign-in-title" className="text-[20px] font-semibold text-ink">
            Sign in
          </h1>
          <div className="mt-5 space-y-4">
            <FormField label="Email" htmlFor="sign-in-email" error={errors.email}>
              <Input
                id="sign-in-email"
                type="email"
                ref={emailInput}
                autoComplete="username"
                value={email}
                invalid={Boolean(errors.email)}
                onChange={(event) => setEmail(event.target.value)}
              />
            </FormField>
            <FormField label="Password" htmlFor="sign-in-password" error={errors.password}>
              <Input
                id="sign-in-password"
                type="password"
                autoComplete="current-password"
                value={password}
                invalid={Boolean(errors.password)}
                onChange={(event) => setPassword(event.target.value)}
              />
            </FormField>
          </div>
          {notice ? (
            <p role="alert" className="mt-4 text-[13px] font-medium leading-5 text-alert-text">
              {notice}
            </p>
          ) : null}
          <Button type="submit" className="mt-5 w-full" disabled={submitting}>
            {submitting ? "Signing in" : "Sign in"}
          </Button>
          <p className="mt-5 text-[13px] leading-5 text-ink-muted">
            Need an account? Ask the person who runs Accountable.
          </p>
        </form>
      </div>
    </main>
  );
}
