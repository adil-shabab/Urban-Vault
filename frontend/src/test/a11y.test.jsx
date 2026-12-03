import axe from "axe-core";
import { screen } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import AppLayout from "../components/AppLayout";
import DashboardPage from "../pages/DashboardPage";
import { mockFetch, renderWithProviders } from "./utils";

afterEach(() => vi.unstubAllGlobals());

// Structural rules only: jsdom has no layout, so colour contrast is checked in the real browser instead (README).
const audit = async (container) => {
  const { violations } = await axe.run(container, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
  return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
};

describe("accessibility", () => {
  it("the app shell + dashboard have no axe violations and a skip link", async () => {
    mockFetch({
      "GET /meta/": { can_create: true, offices: [], issue_types: [], departments: [] },
      "GET /tickets/summary/": { open: 3, closed: 1, waiting_on_me: 0, by_status: {} },
      "GET /dashboard/": {
        open: 3, waiting_on_me: 0, raised_this_week: 2, resolved_this_week: 1, avg_resolution_hours: 5,
        by_status: { PENDING_ASSIGNMENT: 2, PENDING_ASSESSMENT: 1 },
        trend: Array.from({ length: 14 }, (_, i) => ({ date: new Date(Date.UTC(2026, 10, 20 + i)).toISOString().slice(0, 10), count: i % 2 })),
        open_by_department: [{ id: 1, name: "Technical", count: 3 }],
        top_issues: [],
        recent_activity: [],
      },
      "GET /tickets/": { count: 0, results: [] },
    });
    const { container } = renderWithProviders(
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="*" element={<DashboardPage />} />
        </Route>
      </Routes>,
    );
    await screen.findByText("Raised this week");
    expect(screen.getByRole("link", { name: "Skip to content" })).toHaveAttribute("href", "#main");
    expect(await audit(container)).toEqual([]);
  });
});
