import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import LoginPage, { DEMO_PASSWORD } from "../pages/LoginPage";
import { jsonResponse, mockFetch, renderWithProviders } from "./utils";

afterEach(() => vi.unstubAllGlobals());

const ACCOUNTS = [
  { id: 1, username: "client.chaitanya", name: "Chaitanya M", role: "CLIENT", role_label: "Client POC", client_office: "Harness-1317" },
  { id: 2, username: "worker.prakash", name: "Prakash Kumar", role: "WORKER", role_label: "Technician", department: "Technical" },
];

describe("LoginPage", () => {
  it("demo role tiles reveal people and sign in through the real login endpoint", async () => {
    const fetch = mockFetch({
      "GET /auth/demo-accounts/": ACCOUNTS,
      "POST /auth/login/": { token: "t", user: ACCOUNTS[1] },
    });
    const user = userEvent.setup();
    renderWithProviders(<LoginPage />, { user: null });

    const tile = await screen.findByRole("button", { name: "Technician" });
    expect(screen.queryByText("Prakash Kumar")).not.toBeInTheDocument();
    await user.click(tile);
    expect(tile).toHaveAttribute("aria-pressed", "true");

    await user.click(screen.getByRole("button", { name: /Prakash Kumar/ }));
    const login = fetch.mock.calls.find(([, init]) => init?.method === "POST");
    expect(JSON.parse(login[1].body)).toEqual({ username: "worker.prakash", password: DEMO_PASSWORD });
  });

  it("explains a wrong password and lets the user reveal what they typed", async () => {
    mockFetch({
      "GET /auth/demo-accounts/": [],
      "POST /auth/login/": () => jsonResponse(400, { error: { code: "invalid_credentials", message: "Invalid" } }),
    });
    const user = userEvent.setup();
    renderWithProviders(<LoginPage />, { user: null });

    await user.type(screen.getByLabelText(/Username/), "someone");
    const password = screen.getByLabelText(/Password/);
    await user.type(password, "nope");
    expect(password).toHaveAttribute("type", "password");
    await user.click(screen.getByRole("button", { name: "Show password" }));
    expect(password).toHaveAttribute("type", "text");

    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText(/don't match/)).toBeInTheDocument();
  });

  it("asks for both fields before calling the server", async () => {
    const fetch = mockFetch({ "GET /auth/demo-accounts/": [] });
    const user = userEvent.setup();
    renderWithProviders(<LoginPage />, { user: null });
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText("Enter your username and password.")).toBeInTheDocument();
    expect(fetch.mock.calls.some(([, init]) => init?.method === "POST")).toBe(false);
  });

  it("explains a rate-limited sign-in in plain words", async () => {
    mockFetch({
      "GET /auth/demo-accounts/": [],
      "POST /auth/login/": () => jsonResponse(429, { error: { code: "throttled", message: "Request was throttled.", details: {} } }),
    });
    const user = userEvent.setup();
    renderWithProviders(<LoginPage />, { user: null });
    await user.type(screen.getByLabelText(/Username/), "someone");
    await user.type(screen.getByLabelText(/Password/), "nope");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText(/Too many sign-in attempts/)).toBeInTheDocument();
  });
});
