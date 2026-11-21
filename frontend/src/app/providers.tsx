import { Component, type ErrorInfo, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { Button } from "../components/ui/Button";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 10_000,
      refetchOnWindowFocus: true,
      retry: 1,
    },
  },
});

class ErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Render error", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="grid min-h-screen place-items-center bg-page px-6">
          <div className="panel max-w-[440px] p-8 text-center">
            <p className="serif text-[24px] italic text-ink">
              Something went wrong on this screen.
            </p>
            <p className="mt-2 text-[13px] leading-6 text-ink-muted">
              Reload to get back to your data. Nothing was lost.
            </p>
            <Button className="mt-5" onClick={() => window.location.reload()}>
              Reload
            </Button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        {children}
        <Toaster
          position="bottom-right"
          theme="light"
          toastOptions={{
            style: {
              background: "#073B4C",
              color: "#CDD8DB",
              borderRadius: "14px",
              border: "none",
              maxWidth: "420px",
            },
          }}
        />
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
