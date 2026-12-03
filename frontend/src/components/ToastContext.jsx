import { faCircleCheck, faCircleExclamation, faCircleInfo } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { Alert, Snackbar } from "@mui/material";
import { createContext, useCallback, useContext, useState } from "react";

const ToastContext = createContext(() => {});
const ICONS = { success: faCircleCheck, error: faCircleExclamation, info: faCircleInfo };

/**
 * One toast for the whole app. It lives above the routes, so a message survives navigation
 * ("Forwarded to IT" shows on the list page you land on). Sits above the mobile tab bar.
 */
export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const notify = useCallback((message, severity = "success") => setToast({ message, severity, key: Date.now() }), []);
  const close = (_, reason) => reason !== "clickaway" && setToast(null);
  return (
    <ToastContext.Provider value={notify}>
      {children}
      <Snackbar
        key={toast?.key}
        open={Boolean(toast)}
        autoHideDuration={toast?.severity === "error" ? 7000 : 4500}
        onClose={close}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
        sx={{ bottom: { xs: 84, md: 24 } }}
      >
        {toast ? (
          <Alert
            severity={toast.severity}
            variant="filled"
            onClose={close}
            icon={<FontAwesomeIcon icon={ICONS[toast.severity]} />}
            sx={{ alignItems: "center", minWidth: { sm: 360 }, boxShadow: "0 10px 30px rgba(23,34,59,.25)" }}
          >
            {toast.message}
          </Alert>
        ) : (
          <span />
        )}
      </Snackbar>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
