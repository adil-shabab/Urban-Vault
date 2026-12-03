import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import StatusRail from "../components/StatusRail";
import { renderWithProviders } from "./utils";

describe("StatusRail", () => {
  it("marks the current step and everything before it", () => {
    renderWithProviders(<StatusRail status="PENDING_ASSESSMENT" />);
    const steps = within(screen.getByRole("list", { name: "Ticket progress" })).getAllByRole("listitem");
    expect(steps).toHaveLength(5);
    expect(steps[2]).toHaveAttribute("aria-current", "step");
    expect(steps[2]).toHaveTextContent("Technician on it");
    expect(steps.filter((s) => s.getAttribute("aria-current"))).toHaveLength(1);
  });

  it("has no current step once resolved", () => {
    renderWithProviders(<StatusRail status="RESOLVED" />);
    expect(screen.queryByRole("listitem", { current: "step" })).not.toBeInTheDocument();
  });
});
