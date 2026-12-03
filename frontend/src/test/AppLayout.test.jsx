import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AppLayout from "../components/AppLayout";
import { mockFetch, renderWithProviders } from "./utils";

afterEach(() => vi.unstubAllGlobals());

const summary = { open: 23, closed: 7, waiting_on_me: 13, by_status: {} };

describe("AppLayout navigation", () => {
  it("shows counts and a 'Waiting on you' entry for staff, without a create button", async () => {
    mockFetch({ "GET /tickets/summary/": summary, "GET /meta/": { can_create: false } });
    renderWithProviders(<AppLayout />, {
      user: { id: 3, name: "Dhananjaya Murthy", role: "DEPT_POC", role_label: "Technical Manager", department: "Technical" },
    });
    const [sidebar] = screen.getAllByRole("navigation", { name: "Main" });
    expect(await within(sidebar).findByRole("link", { name: /Waiting on you\s*13/ })).toHaveAttribute("href", "/tickets?waiting_on_me=true");
    expect(within(sidebar).getByRole("link", { name: /Tickets\s*23/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Raise a ticket" })).not.toBeInTheDocument();
  });

  it("gives clients a Raise a ticket button and no staff queue", async () => {
    mockFetch({ "GET /tickets/summary/": { ...summary, waiting_on_me: 0 }, "GET /meta/": { can_create: true, offices: [], issue_types: [], departments: [] } });
    renderWithProviders(<AppLayout />);
    expect((await screen.findAllByRole("button", { name: "Raise a ticket" })).length).toBeGreaterThan(0);
    expect(screen.queryByRole("link", { name: /Waiting on you/ })).not.toBeInTheDocument();
  });
});
