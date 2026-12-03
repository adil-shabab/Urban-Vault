import { faArrowRightFromBracket, faBell, faClockRotateLeft, faGauge, faKeyboard, faPlus, faTicket } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  AppBar,
  Avatar,
  Badge,
  Box,
  Button,
  ButtonBase,
  Fab,
  IconButton,
  Paper,
  Stack,
  Toolbar,
  Tooltip,
  Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import { useCallback, useState } from "react";
import { Link as RouterLink, Outlet, useLocation } from "react-router-dom";
import { useSummary } from "../api/hooks";
import { useAuth } from "../auth/AuthContext";
import { issueIcon, ROLE_META } from "../icons";
import { useRecentTickets } from "../utils/recent";
import { tokens } from "../theme";
import { CreateTicketProvider, useCreateTicketDialog } from "./CreateTicketContext";
import { ShortcutsDialog, useKeyboardShortcuts } from "./KeyboardShortcuts";
import { ToastProvider } from "./ToastContext";
import VaultMark from "./VaultMark";

const SIDEBAR = 248;

function useNavItems() {
  const { user } = useAuth();
  const summary = useSummary();
  const staff = user.role === "DEPT_POC" || user.role === "WORKER";
  return [
    { to: "/dashboard", label: "Dashboard", icon: faGauge, match: (p) => p.startsWith("/dashboard") },
    {
      to: "/tickets",
      label: "Tickets",
      icon: faTicket,
      count: summary.data?.open,
      match: (p, q) => p.startsWith("/tickets") && !q.includes("waiting_on_me=true"),
    },
    staff && {
      to: "/tickets?waiting_on_me=true",
      label: "Waiting on you",
      icon: faBell,
      count: summary.data?.waiting_on_me,
      highlight: true,
      match: (p, q) => p.startsWith("/tickets") && q.includes("waiting_on_me=true"),
    },
  ].filter(Boolean);
}

function Brand({ to = "/dashboard" }) {
  return (
    <Stack component={RouterLink} to={to} direction="row" spacing={1.25} alignItems="center" sx={{ color: "inherit", textDecoration: "none", minWidth: 0 }}>
      <VaultMark size={34} />
      <Box sx={{ minWidth: 0 }}>
        <Typography noWrap sx={{ fontWeight: 800, fontSize: 16, lineHeight: 1.15 }}>
          Urban Vault
        </Typography>
        <Typography noWrap sx={{ fontWeight: 500, fontSize: 12.5, opacity: 0.65, lineHeight: 1.2 }}>
          Helpdesk
        </Typography>
      </Box>
    </Stack>
  );
}

function RecentTickets() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const recent = useRecentTickets(user.id);
  if (!recent.length) return null;
  return (
    <Box sx={{ mt: 3.5, minHeight: 0, overflow: "auto" }}>
      <Stack direction="row" spacing={1} alignItems="center" sx={{ px: 1.5, mb: 1, color: alpha("#fff", 0.55), fontSize: 12.5, fontWeight: 700 }}>
        <FontAwesomeIcon icon={faClockRotateLeft} />
        <span>Recently viewed</span>
      </Stack>
      <Stack component="ul" spacing={0.25} sx={{ listStyle: "none", m: 0, p: 0 }}>
        {recent.map((t) => {
          const active = pathname === `/tickets/${t.id}`;
          return (
            <li key={t.id}>
              <ButtonBase
                component={RouterLink}
                to={`/tickets/${t.id}`}
                aria-current={active ? "page" : undefined}
                sx={{
                  width: "100%",
                  justifyContent: "flex-start",
                  gap: 1.25,
                  px: 1.5,
                  py: 0.75,
                  borderRadius: "8px",
                  textAlign: "left",
                  color: active ? "#fff" : alpha("#fff", 0.72),
                  bgcolor: active ? alpha("#fff", 0.08) : "transparent",
                  "&:hover": { bgcolor: alpha("#fff", 0.07), color: "#fff" },
                }}
              >
                <Box sx={{ width: 16, textAlign: "center", flexShrink: 0, fontSize: 12, color: tokens.status[t.status] }}>
                  <FontAwesomeIcon icon={issueIcon(t.issue)} />
                </Box>
                <Box sx={{ minWidth: 0 }}>
                  <Typography noWrap sx={{ fontSize: 13.5, fontWeight: 650, lineHeight: 1.3 }}>
                    {t.title}
                  </Typography>
                  <Typography noWrap sx={{ fontSize: 11.5, opacity: 0.8 }}>
                    #{t.code}
                  </Typography>
                </Box>
              </ButtonBase>
            </li>
          );
        })}
      </Stack>
    </Box>
  );
}

function Sidebar({ onShowShortcuts }) {
  const { user, logout } = useAuth();
  const { pathname, search } = useLocation();
  const { canCreate, openCreate } = useCreateTicketDialog();
  const items = useNavItems();
  const role = ROLE_META[user.role];
  return (
    <Box
      component="nav"
      aria-label="Main"
      sx={{
        display: { xs: "none", md: "flex" },
        flexDirection: "column",
        position: "fixed",
        inset: "0 auto 0 0",
        width: SIDEBAR,
        bgcolor: "primary.main",
        color: "#fff",
        px: 2,
        py: 2.5,
        zIndex: 1200,
      }}
    >
      <Box sx={{ px: 1, mb: 3.5 }}>
        <Brand />
      </Box>

      {canCreate && (
        <Button
          variant="contained"
          color="secondary"
          size="large"
          startIcon={<FontAwesomeIcon icon={faPlus} />}
          onClick={openCreate}
          sx={{ mb: 2.5, fontWeight: 800 }}
        >
          Raise a ticket
        </Button>
      )}

      <Stack spacing={0.5} component="ul" sx={{ listStyle: "none", m: 0, p: 0 }}>
        {items.map((item) => {
          const active = item.match(pathname, search);
          return (
            <li key={item.label}>
              <ButtonBase
                component={RouterLink}
                to={item.to}
                aria-current={active ? "page" : undefined}
                sx={{
                  width: "100%",
                  justifyContent: "flex-start",
                  gap: 1.5,
                  px: 1.5,
                  py: 1.15,
                  borderRadius: "10px",
                  color: active ? "#fff" : alpha("#fff", 0.72),
                  bgcolor: active ? alpha("#fff", 0.1) : "transparent",
                  fontWeight: active ? 750 : 600,
                  fontSize: 15,
                  "&:hover": { bgcolor: alpha("#fff", 0.07), color: "#fff" },
                }}
              >
                <Box sx={{ width: 20, textAlign: "center", color: active ? tokens.brass : "inherit" }}>
                  <FontAwesomeIcon icon={item.icon} />
                </Box>
                <Box sx={{ flex: 1, textAlign: "left" }}>{item.label}</Box>
                {item.count > 0 && (
                  <Box
                    sx={{
                      minWidth: 24,
                      px: 0.75,
                      py: 0.1,
                      borderRadius: "999px",
                      fontSize: 12,
                      fontWeight: 800,
                      textAlign: "center",
                      bgcolor: item.highlight ? tokens.brass : alpha("#fff", 0.14),
                      color: item.highlight ? tokens.ink : "#fff",
                    }}
                  >
                    {item.count}
                  </Box>
                )}
              </ButtonBase>
            </li>
          );
        })}
      </Stack>

      <RecentTickets />

      <Box sx={{ flex: 1 }} />

      <ButtonBase
        onClick={onShowShortcuts}
        sx={{ justifyContent: "flex-start", gap: 1.25, px: 1.5, py: 1, mb: 1.5, borderRadius: "8px", color: alpha("#fff", 0.6), fontSize: 13, fontWeight: 650, "&:hover": { color: "#fff", bgcolor: alpha("#fff", 0.06) } }}
      >
        <FontAwesomeIcon icon={faKeyboard} />
        <span>Keyboard shortcuts</span>
        <Box component="kbd" sx={{ ml: "auto", px: 0.75, borderRadius: "5px", border: `1px solid ${alpha("#fff", 0.25)}`, fontFamily: "inherit", fontSize: 12 }}>
          ?
        </Box>
      </ButtonBase>

      <Paper sx={{ p: 1.5, bgcolor: alpha("#fff", 0.06), border: `1px solid ${alpha("#fff", 0.1)}`, color: "#fff" }}>
        <Stack direction="row" spacing={1.25} alignItems="center">
          <Avatar sx={{ width: 36, height: 36, bgcolor: tokens.brass, color: tokens.ink, fontSize: 15 }}>
            <FontAwesomeIcon icon={role?.icon} />
          </Avatar>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="body2" fontWeight={750} noWrap>
              {user.name}
            </Typography>
            <Typography variant="caption" sx={{ opacity: 0.7, display: "block" }} noWrap>
              {user.role_label}
              {user.department || user.client_office ? `, ${user.department || user.client_office}` : ""}
            </Typography>
          </Box>
        </Stack>
        <Button
          fullWidth
          size="small"
          onClick={logout}
          startIcon={<FontAwesomeIcon icon={faArrowRightFromBracket} />}
          sx={{ mt: 1.25, color: "#fff", bgcolor: alpha("#fff", 0.08), "&:hover": { bgcolor: alpha("#fff", 0.14) } }}
        >
          Switch user
        </Button>
      </Paper>
    </Box>
  );
}

function MobileTopBar() {
  const { user, logout } = useAuth();
  const summary = useSummary();
  const staff = user.role === "DEPT_POC" || user.role === "WORKER";
  return (
    <AppBar position="sticky" elevation={0} sx={{ display: { md: "none" } }}>
      <Toolbar sx={{ gap: 1, minHeight: 58 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Brand />
        </Box>
        {staff && (
          <Tooltip title="Waiting on you">
            <IconButton component={RouterLink} to="/tickets?waiting_on_me=true" color="inherit" aria-label={`Waiting on you: ${summary.data?.waiting_on_me ?? 0}`}>
              <Badge badgeContent={summary.data?.waiting_on_me} color="secondary" max={99}>
                <FontAwesomeIcon icon={faBell} />
              </Badge>
            </IconButton>
          </Tooltip>
        )}
        <Tooltip title="Switch user">
          <IconButton color="inherit" onClick={logout} aria-label="Switch user">
            <FontAwesomeIcon icon={faArrowRightFromBracket} />
          </IconButton>
        </Tooltip>
      </Toolbar>
    </AppBar>
  );
}

function MobileTabBar() {
  const { pathname, search } = useLocation();
  const { canCreate, openCreate } = useCreateTicketDialog();
  const items = useNavItems();
  return (
    <Paper
      component="nav"
      aria-label="Bottom navigation"
      square
      sx={{
        display: { xs: "flex", md: "none" },
        position: "fixed",
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 1100,
        borderTop: 1,
        borderColor: "divider",
        pb: "env(safe-area-inset-bottom)",
        justifyContent: "space-around",
        alignItems: "center",
        height: 64,
      }}
    >
      {items.slice(0, 1).concat(canCreate ? [{ create: true }] : [], items.slice(1)).map((item) =>
        item.create ? (
          <Fab key="create" color="secondary" aria-label="Raise a ticket" onClick={openCreate} sx={{ mt: -3.5, boxShadow: "0 6px 16px rgba(23,34,59,.25)" }}>
            <FontAwesomeIcon icon={faPlus} size="lg" />
          </Fab>
        ) : (
          <ButtonBase
            key={item.label}
            component={RouterLink}
            to={item.to}
            aria-current={item.match(pathname, search) ? "page" : undefined}
            sx={{
              flexDirection: "column",
              gap: 0.4,
              px: 1.5,
              py: 0.75,
              borderRadius: "10px",
              fontSize: 11.5,
              fontWeight: 700,
              color: item.match(pathname, search) ? "primary.main" : "text.secondary",
            }}
          >
            <Badge badgeContent={item.highlight ? item.count : 0} color="secondary" max={99}>
              <FontAwesomeIcon icon={item.icon} style={{ fontSize: 18 }} />
            </Badge>
            {item.label}
          </ButtonBase>
        ),
      )}
    </Paper>
  );
}

function Shell() {
  const [helpOpen, setHelpOpen] = useState(false);
  const openHelp = useCallback(() => setHelpOpen(true), []);
  const { canCreate } = useCreateTicketDialog();
  useKeyboardShortcuts({ onHelp: openHelp });
  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }}>
      <Box
        component="a"
        href="#main"
        sx={{
          position: "fixed",
          top: 8,
          left: 8,
          zIndex: 2000,
          px: 2,
          py: 1,
          borderRadius: "8px",
          bgcolor: tokens.brass,
          color: tokens.ink,
          fontWeight: 800,
          textDecoration: "none",
          transform: "translateY(-150%)",
          "&:focus": { transform: "none" },
        }}
      >
        Skip to content
      </Box>
      <Sidebar onShowShortcuts={openHelp} />
      <MobileTopBar />
      <Box
        component="main"
        id="main"
        tabIndex={-1}
        sx={{
          outline: "none",
          ml: { md: `${SIDEBAR}px` },
          px: { xs: 2, sm: 3, lg: 5 },
          pt: { xs: 2.5, md: 4 },
          pb: { xs: 12, md: 6 }, // room for the mobile tab bar
        }}
      >
        <Box sx={{ maxWidth: 1180, mx: "auto" }}>
          <Outlet />
        </Box>
      </Box>
      <MobileTabBar />
      <ShortcutsDialog open={helpOpen} onClose={() => setHelpOpen(false)} canCreate={canCreate} />
    </Box>
  );
}

export default function AppLayout() {
  return (
    <ToastProvider>
      <CreateTicketProvider>
        <Shell />
      </CreateTicketProvider>
    </ToastProvider>
  );
}
