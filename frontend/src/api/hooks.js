import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";

export const useMeta = () => useQuery({ queryKey: ["meta"], queryFn: () => api("/meta/"), staleTime: 5 * 60_000 });

export const useTickets = (params) =>
  useQuery({
    queryKey: ["tickets", params],
    queryFn: () => api("/tickets/", { params }),
    placeholderData: keepPreviousData, // keep the old page visible while the next one loads
  });

export const useDashboard = () => useQuery({ queryKey: ["tickets", "dashboard"], queryFn: () => api("/dashboard/") });

export const useSummary = () => useQuery({ queryKey: ["tickets", "summary"], queryFn: () => api("/tickets/summary/") });

export const useTicket = (id) => useQuery({ queryKey: ["ticket", String(id)], queryFn: () => api(`/tickets/${id}/`) });

export const useQuickIssues = (officeId) =>
  useQuery({
    queryKey: ["quick-issues", officeId],
    queryFn: () => api("/meta/quick-issues/", { params: { office: officeId } }),
    enabled: Boolean(officeId),
  });

export const useAssignableWorkers = (ticketId, enabled) =>
  useQuery({
    queryKey: ["workers", String(ticketId)],
    queryFn: () => api(`/tickets/${ticketId}/assignable-workers/`),
    enabled,
  });

/** POST a ticket action; on success refresh the ticket and every ticket list. */
export function useTicketAction(ticketId, path) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body) => api(`/tickets/${ticketId}/${path}/`, { method: "POST", body: body ?? {} }),
    onSuccess: (data) => {
      if (data && !data.forwarded && data.code) queryClient.setQueryData(["ticket", String(ticketId)], data);
      else queryClient.invalidateQueries({ queryKey: ["ticket", String(ticketId)] });
      queryClient.invalidateQueries({ queryKey: ["tickets"] });
    },
  });
}

export function useCreateTicket() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body) => api("/tickets/", { method: "POST", body }),
    onSuccess: (ticket) => {
      queryClient.setQueryData(["ticket", String(ticket.id)], ticket);
      queryClient.invalidateQueries({ queryKey: ["tickets"] });
      queryClient.invalidateQueries({ queryKey: ["quick-issues"] });
    },
  });
}
