import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import TicketActions from "../components/TicketActions";
import { jsonResponse, mockFetch, renderWithProviders } from "./utils";

afterEach(() => vi.unstubAllGlobals());

const ticket = (allowed_actions, extra = {}) => ({
  id: 7,
  code: "TKT-1007",
  status: "PENDING_ASSIGNMENT",
  department: { id: 1, name: "Technical" },
  department_poc: { name: "Dhananjaya Murthy" },
  assigned_worker: null,
  action_required: allowed_actions.some((a) => a !== "comment" && a !== "resolve"),
  allowed_actions,
  ...extra,
});

describe("TicketActions (next-step panel)", () => {
  it("shows only the actions the backend allows for this user", () => {
    const { unmount } = renderWithProviders(<TicketActions ticket={ticket(["assign_worker", "change_department", "comment"])} />);
    expect(screen.getByText("Your next step")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Assign technician" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Forward to another team" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Mark resolved" })).not.toBeInTheDocument();
    unmount();

    renderWithProviders(<TicketActions ticket={ticket(["resolve", "comment"])} />);
    expect(screen.getByRole("button", { name: "Mark resolved" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Assign technician" })).not.toBeInTheDocument();
  });

  it("tells users without actions who the ticket is waiting on", () => {
    renderWithProviders(<TicketActions ticket={ticket(["comment"])} />);
    expect(screen.getByText("Where this stands")).toBeInTheDocument();
    expect(screen.getByText("Waiting for Dhananjaya Murthy to assign a technician.")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("requires an outcome and a comment, then shows a 409 from the server as a warning", async () => {
    mockFetch({
      "POST /tickets/7/assessment/": () =>
        jsonResponse(409, { error: { code: "invalid_transition", message: "Cannot submit assessment now." } }),
    });
    const user = userEvent.setup();
    renderWithProviders(
      <TicketActions ticket={ticket(["submit_assessment", "comment"], { status: "PENDING_ASSESSMENT" })} />,
    );

    await user.click(screen.getByRole("button", { name: "Submit assessment" }));
    const submit = screen.getByRole("button", { name: "Submit assessment" });
    expect(submit).toBeDisabled();

    await user.click(screen.getByRole("radio", { name: /Fully resolved/ }));
    expect(screen.getByRole("radio", { name: /Fully resolved/ })).toHaveAttribute("aria-checked", "true");
    await user.type(screen.getByLabelText(/What did you find/), "Fixed");
    expect(submit).toBeEnabled();

    await user.click(submit);
    expect(await screen.findByText(/Cannot submit assessment now\. Refresh/)).toBeInTheDocument();
  });
});
