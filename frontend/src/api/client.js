// Thin fetch wrapper: adds the auth token and turns every non-2xx response
// into an ApiError carrying the backend's { code, message, details } shape.

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api";
const TOKEN_KEY = "uv_token";

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export class ApiError extends Error {
  constructor(status, { code = "error", message = "Something went wrong.", details = {} } = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details || {};
  }

  /** First error message for a field, e.g. err.fieldError("floors"). */
  fieldError(field) {
    const value = this.details[field];
    return Array.isArray(value) ? value[0] : value;
  }
}

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => {
  onUnauthorized = fn;
};

export async function api(path, { method = "GET", body, params } = {}) {
  // Works for an absolute base (dev: http://localhost:8000/api) and a relative one (production: /api).
  const url = new URL(API_BASE_URL + path, window.location.origin);
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, value);
  });

  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const token = tokenStore.get();
  if (token) headers.Authorization = `Token ${token}`;

  let response;
  try {
    response = await fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiError(0, { code: "network_error", message: "Cannot reach the server. Check your connection." });
  }

  if (response.status === 204) return null;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401) onUnauthorized();
    throw new ApiError(response.status, data.error);
  }
  return data;
}
