import { screen, waitFor } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import TicketDetailPage from "../pages/TicketDetailPage";
import { rememberTicket } from "../utils/recent";
import { jsonResponse, mockFetch, renderWithProviders } from "./utils";

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

const WORKER = { id: 21, name: "Prakash Kumar", role: "WORKER", role_label: "Technician", department: "Technical" };

describe("ticket you can't open", () => {
  it("says so under a real page heading and drops it from recently viewed", async () => {
    rememberTicket(WORKER.id, { id: 81, code: "TKT-1081", status: "PENDING_ASSESSMENT", issues: [{ id: 1, name: "AC not cooling" }] });
    mockFetch({
      "GET /meta/": { departments: [] },
      "GET /tickets/81/": () => jsonResponse(404, { error: { code: "not_found", message: "Not found.", details: {} } }),
    });
    renderWithProviders(
      <Routes>
        <Route path="/tickets/:id" element={<TicketDetailPage />} />
      </Routes>,
      { user: WORKER, route: "/tickets/81" },
    );
    expect(await screen.findByRole("heading", { level: 1, name: "This ticket isn't available" })).toBeInTheDocument();
    await waitFor(() => expect(JSON.parse(localStorage.getItem(Object.keys(localStorage)[0]) || "[]")).toEqual([]));
  });
});
