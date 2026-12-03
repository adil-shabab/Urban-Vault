import { useSyncExternalStore } from "react";

// "Recently viewed" tickets, kept per user in localStorage (max 5, newest first).
const MAX = 5;
const EVENT = "uv:recent-tickets";
const key = (userId) => `uv_recent_${userId}`;

function read(userId) {
  try {
    return JSON.parse(localStorage.getItem(key(userId))) || [];
  } catch {
    return [];
  }
}

// useSyncExternalStore needs a stable snapshot, so cache the parsed value per raw string.
const cache = new Map();
function snapshot(userId) {
  const raw = localStorage.getItem(key(userId)) || "[]";
  if (cache.get(userId)?.raw !== raw) cache.set(userId, { raw, value: read(userId) });
  return cache.get(userId).value;
}

export function rememberTicket(userId, ticket) {
  const entry = { id: ticket.id, code: ticket.code, title: ticket.issues.map((i) => i.name).join(", "), issue: ticket.issues[0]?.name, status: ticket.status };
  const next = [entry, ...read(userId).filter((t) => t.id !== ticket.id)].slice(0, MAX);
  localStorage.setItem(key(userId), JSON.stringify(next));
  window.dispatchEvent(new Event(EVENT));
}

/** Drop a ticket the user can no longer open (e.g. a department head forwarded it to another team). */
export function forgetTicket(userId, ticketId) {
  const list = read(userId);
  const next = list.filter((t) => String(t.id) !== String(ticketId));
  if (next.length === list.length) return;
  localStorage.setItem(key(userId), JSON.stringify(next));
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(callback) {
  window.addEventListener(EVENT, callback);
  window.addEventListener("storage", callback); // other tabs
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

export function useRecentTickets(userId) {
  return useSyncExternalStore(subscribe, () => snapshot(userId));
}
