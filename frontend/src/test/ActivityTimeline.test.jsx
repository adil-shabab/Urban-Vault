import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import ActivityTimeline from "../components/ActivityTimeline";
import { renderWithProviders } from "./utils";

const activities = [
  { id: 1, actor: null, action: "AUTO_ASSIGNED", from_value: "Unassigned", to_value: "Dhananjaya", comment: "", is_comment: false, created_at: "2026-12-01T10:00:00Z" },
  { id: 2, actor: { name: "Chaitanya M", role_label: "Client POC" }, action: "COMMENTED", from_value: "", to_value: "", comment: "Please hurry", is_comment: true, created_at: "2026-12-01T11:00:00Z" },
];

describe("ActivityTimeline", () => {
  it("filters between All, Actions and Comments", async () => {
    const user = userEvent.setup();
    renderWithProviders(<ActivityTimeline activities={activities} />);
    expect(screen.getByText("System")).toBeInTheDocument();
    expect(screen.getByText("Please hurry")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Comments (1)" }));
    expect(screen.queryByText("System")).not.toBeInTheDocument();
    expect(screen.getByText("Please hurry")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Actions" }));
    expect(screen.getByText("System")).toBeInTheDocument();
    expect(screen.queryByText("Please hurry")).not.toBeInTheDocument();
  });
});
