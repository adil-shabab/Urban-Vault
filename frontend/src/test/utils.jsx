import { ThemeProvider } from "@mui/material";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { vi } from "vitest";
import { AuthProvider } from "../auth/AuthContext";
import { theme } from "../theme";

export const USERS = {
  client: { id: 1, name: "Chaitanya M", role: "CLIENT", role_label: "Client POC" },
  fm: { id: 2, name: "Chandan S", role: "FACILITY_MANAGER", role_label: "Facility Manager" },
};

/** Render inside every provider the app uses, logged in as `user`. */
export function renderWithProviders(ui, { user = USERS.client, route = "/" } = {}) {
  if (user) {
    localStorage.setItem("uv_token", "test-token");
    localStorage.setItem("uv_user", JSON.stringify(user));
  }
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ThemeProvider theme={theme}>
        <MemoryRouter initialEntries={[route]}>
          <AuthProvider>{ui}</AuthProvider>
        </MemoryRouter>
      </ThemeProvider>
    </QueryClientProvider>,
  );
}

/** Mock fetch with a router: { "GET /meta/quick-issues/": data | (url, init) => Response-like }. */
export function mockFetch(routes) {
  const fn = vi.fn(async (url, init = {}) => {
    const { pathname } = new URL(url);
    const key = `${init.method || "GET"} ${pathname.replace(/^\/api/, "")}`;
    const handler = routes[key];
    if (handler === undefined) return { ok: true, status: 200, json: async () => [] };
    if (typeof handler === "function") return handler(url, init);
    return { ok: true, status: 200, json: async () => handler };
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}

export const jsonResponse = (status, body) => ({ ok: status < 400, status, json: async () => body });
