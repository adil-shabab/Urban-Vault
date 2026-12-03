import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import CreateTicketDialog from "../components/CreateTicketDialog";
import { USERS, mockFetch, renderWithProviders } from "./utils";

afterEach(() => vi.unstubAllGlobals());

const ac = { id: 11, name: "AC not cooling", department: 1 };
const wifi = { id: 12, name: "Wi-Fi slow", department: 2 };
const meta = (floors) => ({
  offices: [{ id: 5, label: "Harness-1317", client: "Harness", floors }],
  issue_types: [ac, wifi],
  departments: [
    { id: 1, name: "Technical", poc: { name: "Dhananjaya" } },
    { id: 2, name: "IT", poc: { name: "Abdul" } },
  ],
});
const TWO_FLOORS = [
  { id: 1, label: "2F" },
  { id: 2, label: "3F" },
];

describe("CreateTicketDialog", () => {
  it("asks for floors only when the office has more than one", () => {
    mockFetch({});
    const { unmount } = renderWithProviders(<CreateTicketDialog meta={meta(TWO_FLOORS)} onClose={() => {}} />);
    expect(screen.getByRole("group", { name: "Which floor?" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Floor 3F" })).toHaveAttribute("aria-pressed", "false");
    unmount();

    renderWithProviders(<CreateTicketDialog meta={meta([{ id: 1, label: "4F" }])} onClose={() => {}} />);
    expect(screen.queryByRole("group", { name: "Which floor?" })).not.toBeInTheDocument();
  });

  it("validates before sending: issues and floors required, description required for a facility manager", async () => {
    const fetch = mockFetch({});
    const user = userEvent.setup();
    renderWithProviders(<CreateTicketDialog meta={meta(TWO_FLOORS)} onClose={() => {}} />, { user: USERS.fm });

    await user.click(screen.getByRole("button", { name: "Raise ticket" }));
    expect(screen.getByText("Select at least one issue.")).toBeInTheDocument();
    expect(screen.getByText("Select the floor(s) where the issue is.")).toBeInTheDocument();
    expect(screen.getByText("Description is required.")).toBeInTheDocument();
    expect(fetch.mock.calls.filter(([, init]) => init?.method === "POST")).toHaveLength(0);
  });

  it("uses quick issues and disables Submit while the request is in flight (no double submit)", async () => {
    let release;
    const fetch = mockFetch({
      "GET /meta/quick-issues/": [ac],
      "POST /tickets/": () => new Promise((resolve) => (release = resolve)),
    });
    // pointerEventsCheck: 0 lets us *try* clicking the disabled button, like an impatient user.
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const onCreated = vi.fn();
    renderWithProviders(<CreateTicketDialog meta={meta([{ id: 1, label: "4F" }])} onClose={() => {}} onCreated={onCreated} />);

    await screen.findByText("Often reported here");
    await user.click(screen.getByRole("button", { name: "AC not cooling" }));
    // Picking a Technical issue routes to that team and locks out other teams' issues.
    expect(screen.getByText(/Goes to the/)).toHaveTextContent("Goes to the Technical team, handled by Dhananjaya");
    expect(screen.getByRole("button", { name: "Wi-Fi slow" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Raise ticket" }));

    const pending = await screen.findByRole("button", { name: "Raising ticket…" });
    expect(pending).toBeDisabled();
    await user.click(pending);
    const posts = fetch.mock.calls.filter(([, init]) => init?.method === "POST");
    expect(posts).toHaveLength(1);
    expect(JSON.parse(posts[0][1].body)).toMatchObject({ office: 5, issues: [11] });

    release({ ok: true, status: 201, json: async () => ({ id: 99, code: "TKT-1099" }) });
    await vi.waitFor(() => expect(onCreated).toHaveBeenCalledWith(expect.objectContaining({ id: 99 })));
  });
});
