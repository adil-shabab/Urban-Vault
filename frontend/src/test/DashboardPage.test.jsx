import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CreateTicketProvider } from "../components/CreateTicketContext";
import DashboardPage from "../pages/DashboardPage";
import { mockFetch, renderWithProviders } from "./utils";

afterEach(() => vi.unstubAllGlobals());

const DASH = {
  open: 23,
  waiting_on_me: 13,
  raised_this_week: 5,
  resolved_this_week: 1,
  avg_resolution_hours: 30,
  by_status: { PENDING_ASSIGNMENT: 12, PENDING_ASSESSMENT: 10, PENDING_POC_REVIEW: 1 },
  trend: Array.from({ length: 14 }, (_, i) => ({
    date: new Date(Date.UTC(2026, 10, 20 + i)).toISOString().slice(0, 10),
    count: i % 3,
  })),
  open_by_department: [{ id: 1, name: "Technical", count: 23 }],
  top_issues: [{ id: 1, name: "AC not cooling", count: 10 }],
  recent_activity: [],
};
const routes = (canCreate) => ({
  "GET /dashboard/": DASH,
  "GET /meta/": { can_create: canCreate, offices: [], issue_types: [], departments: [] },
  "GET /tickets/": { count: 0, results: [] },
});

describe("DashboardPage", () => {
  it("staff see what's waiting on them, an accessible trend table and an empty queue state", async () => {
    mockFetch(routes(false));
    renderWithProviders(<DashboardPage />, {
      user: { id: 3, name: "Dhananjaya Murthy", role: "DEPT_POC", role_label: "Technical Manager", department: "Technical" },
    });
    const tile = await screen.findByRole("link", { name: /Waiting on you\s*13/ });
    expect(tile).toHaveAttribute("href", "/tickets?waiting_on_me=true");
    expect(screen.getByText("1.3d")).toBeInTheDocument(); // 30 hours -> days
    expect(screen.getByRole("link", { name: /Open my queue/ })).toBeInTheDocument();
    expect(screen.getByText(/busiest day 2/)).toBeInTheDocument();
    const table = screen.getByRole("table", { name: /Tickets raised per day/ });
    expect(within(table).getAllByRole("row")).toHaveLength(14);
    expect(await screen.findByText("You're all caught up")).toBeInTheDocument();
  });

  it("clients see open tickets and team breakdown, without the staff queue button", async () => {
    mockFetch(routes(true));
    renderWithProviders(
      <CreateTicketProvider>
        <DashboardPage />
      </CreateTicketProvider>,
    );
    expect(await screen.findByText("Open tickets")).toBeInTheDocument();
    expect(screen.queryByText("Waiting on you")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Open my queue/ })).not.toBeInTheDocument();
    expect(screen.getByText("Open tickets by team")).toBeInTheDocument();
  });
});
