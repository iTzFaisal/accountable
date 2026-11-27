import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { dashboard, list, meta, pipeline } from "../../test/fixtures";
import { jsonResponse, mockApi } from "../../test/api";
import { renderAt } from "../../test/render";

const ROUTES = [
  "/",
  "/organizations",
  "/organizations/1",
  "/contacts",
  "/contacts/1",
  "/deals",
  "/deals/1",
  "/pipeline",
  "/does-not-exist",
];

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("TopBar", () => {
  it.each(ROUTES)(
    "puts the search box at the left and the user menu at the right on %s",
    async (route) => {
      mockApi({
        "GET /dashboard": () => jsonResponse(dashboard()),
        "GET /meta": () => jsonResponse(meta),
        "GET /pipeline": () => jsonResponse(pipeline()),
        "GET /organizations": () => jsonResponse(list([])),
        "GET /contacts": () => jsonResponse(list([])),
        "GET /deals": () => jsonResponse(list([])),
      });
      renderAt(route);
      const bar = screen.getByRole("group", { name: "Top bar" });
      const search = within(bar).getByRole("combobox", { name: "Search all records" });
      const menu = await within(bar).findByRole("button", { name: "User menu, Priya Shah" });
      expect(search.compareDocumentPosition(menu) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(bar.closest("main")).toBeInTheDocument();
    },
  );
});
