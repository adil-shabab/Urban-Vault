import { act, fireEvent, renderHook, screen } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import AppLayout from "../components/AppLayout";
import { rememberTicket, useRecentTickets } from "../utils/recent";
import { mockFetch, renderWithProviders } from "./utils";

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

const meta = { can_create: true, offices: [], issue_types: [], departments: [] };
const summary = { open: 2, closed: 0, waiting_on_me: 0, by_status: {} };

function renderApp(page = <input aria-label="Some field" />) {
  mockFetch({ "GET /meta/": meta, "GET /tickets/summary/": summary, "GET /meta/quick-issues/": [] });
  return renderWithProviders(
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="*" element={page} />
      </Route>
    </Routes>,
  );
}

describe("keyboard shortcuts", () => {
  it("? opens the shortcuts help", async () => {
    renderApp();
    await screen.findAllByRole("button", { name: "Raise a ticket" });
    fireEvent.keyDown(window, { key: "?" });
    expect(await screen.findByRole("dialog", { name: /Keyboard shortcuts/ })).toBeInTheDocument();
    expect(screen.getByText("Raise a new ticket")).toBeInTheDocument();
  });

  it("N opens the create-ticket dialog, but not while typing in a field", async () => {
    renderApp();
    await screen.findAllByRole("button", { name: "Raise a ticket" });

    const field = screen.getByRole("textbox", { name: "Some field" });
    field.focus();
    fireEvent.keyDown(field, { key: "n" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    fireEvent.keyDown(document.body, { key: "n" });
    expect(await screen.findByRole("dialog", { name: /Raise a ticket/i })).toBeInTheDocument();
  });

  it("/ focuses the ticket search box when it is on the page", async () => {
    renderApp(<input id="ticket-search" aria-label="Search tickets" />);
    await screen.findAllByRole("button", { name: "Raise a ticket" });
    fireEvent.keyDown(document.body, { key: "/" });
    expect(screen.getByRole("textbox", { name: "Search tickets" })).toHaveFocus();
  });
});

describe("recently viewed tickets", () => {
  const ticket = (id, name) => ({ id, code: `TKT-${1000 + id}`, status: "PENDING_ASSIGNMENT", issues: [{ id: 1, name }] });

  it("keeps the newest first, de-duplicates and caps at five, per user", () => {
    const { result } = renderHook(() => useRecentTickets(7));
    act(() => {
      for (let i = 1; i <= 6; i++) rememberTicket(7, ticket(i, `Issue ${i}`));
      rememberTicket(7, ticket(3, "Issue 3"));
    });
    expect(result.current.map((t) => t.id)).toEqual([3, 6, 5, 4, 2]);
    expect(result.current[0]).toMatchObject({ code: "TKT-1003", title: "Issue 3" });

    const other = renderHook(() => useRecentTickets(8));
    expect(other.result.current).toEqual([]);
  });

  it("shows up in the sidebar", async () => {
    rememberTicket(1, ticket(42, "AC not cooling"));
    renderApp();
    expect(await screen.findByRole("link", { name: /AC not cooling\s*#TKT-1042/ })).toHaveAttribute("href", "/tickets/42");
  });
});
