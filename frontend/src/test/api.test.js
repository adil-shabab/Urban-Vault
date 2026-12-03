import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, api, setUnauthorizedHandler } from "../api/client";
import { jsonResponse, mockFetch } from "./utils";

afterEach(() => vi.unstubAllGlobals());

describe("api client", () => {
  it("sends the token and query params, skipping empty values", async () => {
    localStorage.setItem("uv_token", "abc");
    const fetch = mockFetch({ "GET /tickets/": { count: 0, results: [] } });
    await api("/tickets/", { params: { tab: "open", search: "", page: 2 } });
    const [url, init] = fetch.mock.calls[0];
    expect(url.search).toBe("?tab=open&page=2");
    expect(init.headers.Authorization).toBe("Token abc");
  });

  it("turns the backend error envelope into an ApiError with field errors", async () => {
    mockFetch({
      "POST /tickets/": () =>
        jsonResponse(400, { error: { code: "validation_error", message: "Invalid", details: { floors: ["Pick a floor"] } } }),
    });
    const err = await api("/tickets/", { method: "POST", body: {} }).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(400);
    expect(err.code).toBe("validation_error");
    expect(err.fieldError("floors")).toBe("Pick a floor");
  });

  it("calls the unauthorized handler on 401 and reports network errors clearly", async () => {
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);
    mockFetch({ "GET /auth/me/": () => jsonResponse(401, { error: { code: "not_authenticated", message: "Login" } }) });
    await expect(api("/auth/me/")).rejects.toMatchObject({ status: 401 });
    expect(onUnauthorized).toHaveBeenCalledOnce();

    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(api("/auth/me/")).rejects.toMatchObject({ code: "network_error" });
  });
});
