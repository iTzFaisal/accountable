import { Route, Routes } from "react-router-dom";
import { AppShell } from "../components/layout/AppShell";
import { DashboardPage } from "../features/dashboard/DashboardPage";
import { OrganizationsPage } from "../features/organizations/OrganizationsPage";
import { OrganizationDetailPage } from "../features/organizations/OrganizationDetailPage";
import { ContactsPage } from "../features/contacts/ContactsPage";
import { ContactDetailPage } from "../features/contacts/ContactDetailPage";
import { DealsPage } from "../features/deals/DealsPage";
import { DealDetailPage } from "../features/deals/DealDetailPage";
import { PipelinePage } from "../features/pipeline/PipelinePage";
import { SessionGate } from "../features/sign-in/SessionGate";
import { NotFoundPage } from "./NotFoundPage";

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<SessionGate />}>
        <Route element={<AppShell />}>
          <Route index element={<DashboardPage />} />
          <Route path="organizations" element={<OrganizationsPage />} />
          <Route path="organizations/:id" element={<OrganizationDetailPage />} />
          <Route path="contacts" element={<ContactsPage />} />
          <Route path="contacts/:id" element={<ContactDetailPage />} />
          <Route path="deals" element={<DealsPage />} />
          <Route path="deals/:id" element={<DealDetailPage />} />
          <Route path="pipeline" element={<PipelinePage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
