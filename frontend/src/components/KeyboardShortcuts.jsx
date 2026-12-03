import { faKeyboard } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { Box, Dialog, DialogContent, DialogTitle, Stack, Typography } from "@mui/material";
import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { tokens } from "../theme";
import { useCreateTicketDialog } from "./CreateTicketContext";

export const SEARCH_INPUT_ID = "ticket-search";

const isTyping = (el) => el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));

/** Global single-key shortcuts. Ignored while typing, with modifier keys, or while a dialog is open. */
export function useKeyboardShortcuts({ onHelp }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { canCreate, openCreate } = useCreateTicketDialog();
  const pendingG = useRef(0);

  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented || isTyping(e.target)) return;
      if (document.querySelector(".MuiDialog-root")) return;
      const k = e.key.toLowerCase();
      if (Date.now() - pendingG.current < 1000) {
        pendingG.current = 0;
        if (k === "d") return navigate("/dashboard");
        if (k === "t") return navigate("/tickets");
      }
      if (k === "g") {
        pendingG.current = Date.now();
      } else if (k === "n" && canCreate) {
        e.preventDefault();
        openCreate();
      } else if (e.key === "/") {
        e.preventDefault();
        const input = document.getElementById(SEARCH_INPUT_ID);
        if (input) input.focus();
        else navigate("/tickets", { state: { focusSearch: true } });
      } else if (e.key === "?") {
        e.preventDefault();
        onHelp();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate, pathname, canCreate, openCreate, onHelp]);
}

function Key({ children }) {
  return (
    <Box
      component="kbd"
      sx={{
        minWidth: 28,
        px: 0.75,
        py: 0.25,
        borderRadius: "6px",
        border: `1px solid ${tokens.line}`,
        borderBottomWidth: 3,
        bgcolor: "#fff",
        fontFamily: "inherit",
        fontSize: 13,
        fontWeight: 800,
        textAlign: "center",
        display: "inline-block",
      }}
    >
      {children}
    </Box>
  );
}

export function ShortcutsDialog({ open, onClose, canCreate }) {
  const rows = [
    canCreate && { keys: ["N"], label: "Raise a new ticket" },
    { keys: ["/"], label: "Search tickets" },
    { keys: ["G", "D"], label: "Go to the dashboard" },
    { keys: ["G", "T"], label: "Go to tickets" },
    { keys: ["?"], label: "Show this list" },
    { keys: ["Ctrl", "Enter"], label: "Post a comment (while typing)" },
  ].filter(Boolean);
  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 1.25 }}>
        <FontAwesomeIcon icon={faKeyboard} /> Keyboard shortcuts
      </DialogTitle>
      <DialogContent>
        <Stack component="dl" spacing={1.5} sx={{ m: 0 }}>
          {rows.map((r) => (
            <Stack key={r.label} direction="row" justifyContent="space-between" alignItems="center" spacing={2}>
              <Typography component="dt" variant="body2">
                {r.label}
              </Typography>
              <Stack component="dd" direction="row" spacing={0.5} alignItems="center" sx={{ m: 0, flexShrink: 0 }}>
                {r.keys.map((key, i) => (
                  <Stack key={key} direction="row" spacing={0.5} alignItems="center">
                    {i > 0 && (
                      <Typography variant="caption" color="text.secondary">
                        {r.keys[0] === "G" ? "then" : "+"}
                      </Typography>
                    )}
                    <Key>{key}</Key>
                  </Stack>
                ))}
              </Stack>
            </Stack>
          ))}
        </Stack>
      </DialogContent>
    </Dialog>
  );
}
