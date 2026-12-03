import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import TicketActions from "../components/TicketActions";
import { jsonResponse, mockFetch, renderWithProviders } from "./utils";

afterEach(() => vi.unstubAllGlobals());

const ticket = (allowed_actions, extra = {}) => ({
  id: 7,
  code: "TKT-1007",
  department: { id: 1, name: "Technical" },
  action_required: allowed_actions.some((a) => a !== "comment" && a !== "resolve"),
  allowed_actions,
  ...extra,
});

describe("TicketActions (CTA panel)", () => {
  it("shows only the CTAs the backend allows for this user", () => {
    const { unmount } = renderWithProviders(<TicketActions ticket={ticket(["assign_worker", "change_department", "comment"])} />);
    expect(screen.getByRole("button", { name: "Assign Worker" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Change Department" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Mark Resolved" })).not.toBeInTheDocument();
    unmount();

    renderWithProviders(<TicketActions ticket={ticket(["resolve", "comment"])} />);
    expect(screen.getByRole("button", { name: "Mark Resolved" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Assign Worker" })).not.toBeInTheDocument();
  });

  it("renders nothing when the user has no actions", () => {
    const { container } = renderWithProviders(<TicketActions ticket={ticket(["comment"])} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("requires outcome + comment, then shows a 409 from the server as a warning", async () => {
    mockFetch({
      "POST /tickets/7/assessment/": () =>
        jsonResponse(409, { error: { code: "invalid_transition", message: "Cannot submit assessment now." } }),
    });
    const user = userEvent.setup();
    renderWithProviders(<TicketActions ticket={ticket(["submit_assessment", "comment"])} />);

    await user.click(screen.getByRole("button", { name: "Submit Assessment" }));
    const submit = screen.getByRole("button", { name: "Submit" });
    expect(submit).toBeDisabled();

    await user.click(screen.getByLabelText(/Mark Fully Resolved/));
    await user.type(screen.getByLabelText(/Comment/), "Fixed");
    expect(submit).toBeEnabled();

    await user.click(submit);
    expect(await screen.findByText("Cannot submit assessment now.")).toBeInTheDocument();
  });
});
