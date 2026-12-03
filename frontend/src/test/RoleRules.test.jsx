import { act, renderHook, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import TicketListPage from "../pages/TicketListPage";
import { forgetTicket, rememberTicket, useRecentTickets } from "../utils/recent";
import { canBeWaitedOn, filterKeysFor, openStagesFor } from "../utils/roles";
import { jsonResponse, mockFetch, renderWithProviders } from "./utils";

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

const WORKER = { id: 21, name: "Prakash Kumar", role: "WORKER", role_label: "Technician", department: "Technical" };
const meta = {
  can_create: false,
  offices: [],
  issue_types: [],
  departments: [],
  filter_departments: [{ id: 1, name: "Technical" }],
  clients: [{ id: 1, name: "Harness" }, { id: 2, name: "Kite Health" }],
  facility_managers: [{ id: 5, name: "Chandan S" }, { id: 6, name: "Meera K" }],
  statuses: [],
};
const summary = { open: 6, closed: 4, waiting_on_me: 6, by_status: { PENDING_ASSIGNMENT: 0, PENDING_ASSESSMENT: 6, PENDING_POC_REVIEW: 0, RESOLVED: 4 } };

describe("role rules", () => {
  it("encode who can be waited on, which stages and which filters apply", () => {
    expect(canBeWaitedOn("WORKER") && canBeWaitedOn("DEPT_POC")).toBe(true);
    expect(canBeWaitedOn("CLIENT") || canBeWaitedOn("FACILITY_MANAGER")).toBe(false);
    expect(openStagesFor("WORKER")).not.toContain("PENDING_ASSIGNMENT");
    expect(openStagesFor("DEPT_POC")).toContain("PENDING_ASSIGNMENT");
    expect(filterKeysFor("WORKER")).toEqual(["client"]);
  });

  it("a technician gets no 'Waiting for a technician' view and no facility-manager filter, even from an old link", async () => {
    const fetch = mockFetch({ "GET /meta/": meta, "GET /tickets/summary/": summary, "GET /tickets/": { count: 0, results: [] } });
    renderWithProviders(<TicketListPage />, { user: WORKER, route: "/tickets?facility_manager=5" });
    expect(await screen.findByRole("button", { name: /Waiting on you\s*6/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Technician on it\s*6/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Waiting for a technician/ })).not.toBeInTheDocument();
    expect(screen.getByLabelText("Client")).toBeInTheDocument();
    expect(screen.queryByLabelText("Facility manager")).not.toBeInTheDocument();
    const listCalls = fetch.mock.calls.map(([url]) => new URL(url)).filter((u) => u.pathname === "/api/tickets/");
    expect(listCalls.every((u) => !u.searchParams.get("facility_manager"))).toBe(true);
  });

  it("clients opening a 'waiting on you' link just see their tickets", async () => {
    const fetch = mockFetch({ "GET /meta/": { ...meta, can_create: true }, "GET /tickets/summary/": summary, "GET /tickets/": { count: 0, results: [] } });
    renderWithProviders(<TicketListPage />, { route: "/tickets?waiting_on_me=true" });
    expect(await screen.findByRole("heading", { level: 1, name: "Tickets" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Waiting on you/ })).not.toBeInTheDocument();
    const listCalls = fetch.mock.calls.map(([url]) => new URL(url)).filter((u) => u.pathname === "/api/tickets/");
    expect(listCalls.every((u) => u.searchParams.get("waiting_on_me") !== "true")).toBe(true);
  });

  it("a page that no longer exists sends you back to page 1 instead of an error", async () => {
    const fetch = mockFetch({
      "GET /meta/": meta,
      "GET /tickets/summary/": summary,
      "GET /tickets/": (url) =>
        new URL(url).searchParams.get("page") === "3"
          ? jsonResponse(404, { error: { code: "not_found", message: "Invalid page.", details: {} } })
          : jsonResponse(200, { count: 0, results: [] }),
    });
    renderWithProviders(<TicketListPage />, { user: WORKER, route: "/tickets?page=3" });
    await waitFor(() => {
      const pages = fetch.mock.calls.map(([url]) => new URL(url)).filter((u) => u.pathname === "/api/tickets/").map((u) => u.searchParams.get("page"));
      expect(pages.at(-1)).toBe("1");
    });
    expect(screen.queryByText(/Couldn't load tickets/)).not.toBeInTheDocument();
  });

  it("forgets a recently viewed ticket the user can no longer open", () => {
    const { result } = renderHook(() => useRecentTickets(9));
    act(() => {
      rememberTicket(9, { id: 1, code: "TKT-1", status: "PENDING_ASSIGNMENT", issues: [{ id: 1, name: "AC" }] });
      rememberTicket(9, { id: 2, code: "TKT-2", status: "PENDING_ASSIGNMENT", issues: [{ id: 1, name: "AC" }] });
      forgetTicket(9, "1"); // route params are strings
    });
    expect(result.current.map((t) => t.id)).toEqual([2]);
  });
});
