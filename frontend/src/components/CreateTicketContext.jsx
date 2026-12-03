import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMeta } from "../api/hooks";
import CreateTicketDialog from "./CreateTicketDialog";
import { useToast } from "./ToastContext";

const CreateTicketContext = createContext({ canCreate: false, openCreate: () => {} });

/** One "Raise a ticket" dialog for the whole app, so any page or the nav can open it. */
export function CreateTicketProvider({ children }) {
  const meta = useMeta();
  const navigate = useNavigate();
  const notify = useToast();
  const [open, setOpen] = useState(false);
  const canCreate = Boolean(meta.data?.can_create);
  const openCreate = useCallback(() => canCreate && setOpen(true), [canCreate]);
  const value = useMemo(() => ({ canCreate, openCreate }), [canCreate, openCreate]);
  return (
    <CreateTicketContext.Provider value={value}>
      {children}
      {open && (
        <CreateTicketDialog
          meta={meta.data}
          onClose={() => setOpen(false)}
          onCreated={(ticket) => {
            notify(`Ticket #${ticket.code} raised. We've sent it to the ${ticket.department.name} team.`);
            navigate(`/tickets/${ticket.id}`);
          }}
        />
      )}
    </CreateTicketContext.Provider>
  );
}

export const useCreateTicketDialog = () => useContext(CreateTicketContext);
