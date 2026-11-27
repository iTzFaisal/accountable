import { Outlet } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { SkipLink } from "./SkipLink";
import { TopBar } from "./TopBar";

export function AppShell() {
  return (
    <div className="flex min-h-screen bg-page">
      <SkipLink />
      <Sidebar />
      <main id="main-content" tabIndex={-1} className="min-w-0 flex-1 px-8 py-8 focus:outline-none">
        <TopBar />
        <Outlet />
      </main>
    </div>
  );
}
