import {
  faArrowDownWideShort,
  faArrowUpWideShort,
  faBell,
  faBuilding,
  faBuildingUser,
  faCircleCheck,
  faMagnifyingGlass,
  faPlus,
  faRotateRight,
  faSitemap,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  Alert,
  Box,
  Button,
  ButtonBase,
  Chip,
  IconButton,
  InputAdornment,
  MenuItem,
  Pagination,
  Paper,
  Skeleton,
  Snackbar,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import { useEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useMeta, useSummary, useTickets } from "../api/hooks";
import { useAuth } from "../auth/AuthContext";
import CreateTicketDialog from "../components/CreateTicketDialog";
import { STATUS_TEXT } from "../components/StatusChip";
import TicketCard from "../components/TicketCard";
import { STATUS_ICONS } from "../icons";
import { tokens } from "../theme";
import { greeting } from "../utils/format";

const PAGE_SIZE = 10;
const FILTER_KEYS = ["client", "department", "facility_manager"];

const SUBTITLES = {
  CLIENT: (u) => `Everything raised for ${u.client_office}.`,
  FACILITY_MANAGER: () => "Tickets across the buildings you manage.",
  DEPT_POC: (u) => `Tickets routed to the ${u.department} team.`,
  WORKER: () => "Jobs assigned to you.",
};

/** One counter in the status strip. It is also a filter toggle. */
function Counter({ icon, label, count, color, active, onClick, highlight }) {
  return (
    <ButtonBase
      onClick={onClick}
      aria-pressed={active}
      sx={{
        flex: "1 0 150px",
        justifyContent: "flex-start",
        gap: 1.5,
        p: 1.5,
        borderRadius: "14px",
        border: "1.5px solid",
        borderColor: active ? color : highlight ? tokens.brass : "divider",
        bgcolor: active ? alpha(color, 0.08) : highlight ? tokens.brassSoft : "#fff",
        textAlign: "left",
        transition: "border-color .15s, background-color .15s",
        "&:hover": { borderColor: color },
      }}
    >
      <Box
        sx={{
          width: 36,
          height: 36,
          borderRadius: "10px",
          display: "grid",
          placeItems: "center",
          color: highlight ? tokens.ink : color,
          bgcolor: highlight ? tokens.brass : alpha(color, 0.12),
          flexShrink: 0,
        }}
      >
        <FontAwesomeIcon icon={icon} />
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography sx={{ fontSize: 22, fontWeight: 800, lineHeight: 1.1 }}>{count ?? "–"}</Typography>
        <Typography variant="caption" sx={{ color: "text.secondary", fontWeight: 650, lineHeight: 1.2, display: "block" }}>
          {label}
        </Typography>
      </Box>
    </ButtonBase>
  );
}

function FilterSelect({ label, icon, value, onChange, options }) {
  return (
    <TextField
      select
      size="small"
      label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      sx={{ minWidth: { xs: "100%", sm: 180 } }}
      SelectProps={{ displayEmpty: true }}
      InputLabelProps={{ shrink: true }}
      InputProps={{
        startAdornment: (
          <InputAdornment position="start">
            <FontAwesomeIcon icon={icon} color={tokens.muted} />
          </InputAdornment>
        ),
      }}
    >
      <MenuItem value="">All</MenuItem>
      {options.map((o) => (
        <MenuItem key={o.value} value={String(o.value)}>
          {o.label}
        </MenuItem>
      ))}
    </TextField>
  );
}

function EmptyState({ icon, title, text, action }) {
  return (
    <Paper variant="outlined" sx={{ py: 6, px: 3, textAlign: "center" }}>
      <Box sx={{ fontSize: 34, color: tokens.brass, mb: 1 }}>
        <FontAwesomeIcon icon={icon} />
      </Box>
      <Typography variant="h5">{title}</Typography>
      <Typography color="text.secondary" sx={{ maxWidth: 420, mx: "auto", mt: 0.5 }}>
        {text}
      </Typography>
      {action && <Box mt={2}>{action}</Box>}
    </Paper>
  );
}

export default function TicketListPage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const meta = useMeta();
  const summary = useSummary();
  const [createOpen, setCreateOpen] = useState(false);
  const location = useLocation();
  const [toast, setToast] = useState(location.state?.toast || null);

  // The URL is the single source of truth for list state (shareable, survives refresh/back).
  const tab = params.get("tab") || "open";
  const status = params.get("status") || "";
  const waitingOnMe = params.get("waiting_on_me") === "true";
  const page = Number(params.get("page") || 1);
  const ordering = params.get("ordering") || "-created_at";
  const search = params.get("search") || "";
  const filters = Object.fromEntries(FILTER_KEYS.map((k) => [k, params.get(k) || ""]));

  const update = (changes, { resetPage = true } = {}) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (resetPage) next.delete("page");
    setParams(next, { replace: true });
  };
  const showView = (view) => update({ tab: view.tab, status: view.status || "", waiting_on_me: view.waiting ? "true" : "" });

  // Debounce the search box so we don't hit the API on every keystroke.
  const [searchInput, setSearchInput] = useState(search);
  useEffect(() => setSearchInput(search), [search]);
  useEffect(() => {
    const id = setTimeout(() => searchInput.trim() !== search && update({ search: searchInput.trim() }), 350);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  const query = useTickets({
    tab,
    status,
    waiting_on_me: waitingOnMe ? "true" : "",
    page,
    ordering,
    search,
    page_size: PAGE_SIZE,
    ...filters,
  });
  const m = meta.data;
  const s = summary.data;
  const totalPages = query.data ? Math.max(1, Math.ceil(query.data.count / PAGE_SIZE)) : 1;
  const canBeWaitedOn = user.role === "DEPT_POC" || user.role === "WORKER";

  const filterDefs = [
    { key: "client", label: "Client", icon: faBuilding, options: (m?.clients || []).map((c) => ({ value: c.id, label: c.name })) },
    { key: "department", label: "Department", icon: faSitemap, options: (m?.filter_departments || []).map((d) => ({ value: d.id, label: d.name })) },
    {
      key: "facility_manager",
      label: "Facility manager",
      icon: faBuildingUser,
      options: (m?.facility_managers || []).map((u) => ({ value: u.id, label: u.name })),
    },
  ].filter((f) => f.options.length > 1 || filters[f.key]); // a filter with one option is noise

  const activeChips = [
    search && { key: "search", label: `“${search}”` },
    ...filterDefs.filter((f) => filters[f.key]).map((f) => ({
      key: f.key,
      label: `${f.label}: ${f.options.find((o) => String(o.value) === filters[f.key])?.label ?? "…"}`,
    })),
  ].filter(Boolean);
  const clearAll = () => update({ search: "", client: "", department: "", facility_manager: "" });

  const viewIsActive = (v) => v.tab === tab && (v.status || "") === status && Boolean(v.waiting) === waitingOnMe;
  const views = [
    canBeWaitedOn && { tab: "open", waiting: true, label: "Waiting on you", icon: faBell, color: tokens.brass, count: s?.waiting_on_me, highlight: true },
    { tab: "open", label: "All open", icon: faSitemap, color: tokens.ink, count: s?.open },
    ...["PENDING_ASSIGNMENT", "PENDING_ASSESSMENT", "PENDING_POC_REVIEW"].map((st) => ({
      tab: "open",
      status: st,
      label: STATUS_TEXT[st],
      icon: STATUS_ICONS[st],
      color: tokens.status[st],
      count: s?.by_status[st],
    })),
    { tab: "closed", label: "Resolved", icon: faCircleCheck, color: tokens.status.RESOLVED, count: s?.closed },
  ].filter(Boolean);

  const empty = (() => {
    if (activeChips.length)
      return { icon: faMagnifyingGlass, title: "No tickets match", text: "Try a different word or remove a filter.", action: <Button onClick={clearAll}>Clear filters</Button> };
    if (waitingOnMe) return { icon: faCircleCheck, title: "You're all caught up", text: "Nothing is waiting on you right now." };
    if (tab === "closed") return { icon: faCircleCheck, title: "No resolved tickets yet", text: "Tickets show up here once they are marked resolved." };
    return {
      icon: faCircleCheck,
      title: "No open tickets",
      text: m?.can_create ? "Everything is working. If something breaks, raise a ticket." : "Nothing here right now.",
      action: m?.can_create && (
        <Button variant="contained" startIcon={<FontAwesomeIcon icon={faPlus} />} onClick={() => setCreateOpen(true)}>
          Raise a ticket
        </Button>
      ),
    };
  })();

  return (
    <Stack spacing={2.5}>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2} justifyContent="space-between" alignItems={{ sm: "flex-end" }}>
        <Box>
          <Typography variant="h3" component="h1" sx={{ fontSize: { xs: "1.5rem", sm: "1.75rem" } }}>
            {greeting()}, {user.name.split(" ")[0]}
          </Typography>
          <Typography color="text.secondary">{SUBTITLES[user.role]?.(user)}</Typography>
        </Box>
        {m?.can_create && (
          <Button variant="contained" size="large" startIcon={<FontAwesomeIcon icon={faPlus} />} onClick={() => setCreateOpen(true)}>
            Raise a ticket
          </Button>
        )}
      </Stack>

      <Box sx={{ display: "flex", gap: 1.25, overflowX: "auto", pb: 0.5, mx: { xs: -2, sm: 0 }, px: { xs: 2, sm: 0 } }} role="group" aria-label="Ticket views">
        {views.map((v) => (
          <Counter
            key={v.label}
            {...v}
            active={viewIsActive(v)}
            onClick={() => (viewIsActive(v) && v.label !== "All open" ? showView({ tab: "open" }) : showView(v))}
          />
        ))}
      </Box>

      <Paper variant="outlined" sx={{ p: 1.5 }}>
        <Stack direction={{ xs: "column", md: "row" }} spacing={1.25} alignItems={{ md: "center" }}>
          <TextField
            size="small"
            placeholder="Search issues, e.g. AC or Wi-Fi"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            sx={{ flexGrow: 1 }}
            inputProps={{ "aria-label": "Search tickets" }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <FontAwesomeIcon icon={faMagnifyingGlass} color={tokens.muted} />
                </InputAdornment>
              ),
              endAdornment: searchInput && (
                <InputAdornment position="end">
                  <IconButton size="small" aria-label="Clear search" onClick={() => setSearchInput("")}>
                    <FontAwesomeIcon icon={faXmark} />
                  </IconButton>
                </InputAdornment>
              ),
            }}
          />
          {filterDefs.map((f) => (
            <FilterSelect key={f.key} {...f} value={filters[f.key]} onChange={(v) => update({ [f.key]: v })} />
          ))}
          <Button
            variant="outlined"
            color="inherit"
            onClick={() => update({ ordering: ordering === "-created_at" ? "created_at" : "-created_at" })}
            startIcon={<FontAwesomeIcon icon={ordering === "-created_at" ? faArrowDownWideShort : faArrowUpWideShort} />}
            sx={{ borderColor: "divider", whiteSpace: "nowrap", flexShrink: 0 }}
          >
            {ordering === "-created_at" ? "Newest first" : "Oldest first"}
          </Button>
        </Stack>
        {activeChips.length > 0 && (
          <Stack direction="row" spacing={1} mt={1.25} flexWrap="wrap" useFlexGap alignItems="center">
            {activeChips.map((c) => (
              <Chip key={c.key} size="small" label={c.label} onDelete={() => (c.key === "search" ? setSearchInput("") : update({ [c.key]: "" }))} />
            ))}
            <Button size="small" onClick={clearAll}>
              Clear all
            </Button>
          </Stack>
        )}
      </Paper>

      {query.isError && (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" startIcon={<FontAwesomeIcon icon={faRotateRight} />} onClick={() => query.refetch()}>
              Try again
            </Button>
          }
        >
          Couldn't load tickets. {query.error.message}
        </Alert>
      )}

      {query.isPending ? (
        <Stack spacing={1.25} aria-label="Loading tickets">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} variant="rounded" height={104} />
          ))}
        </Stack>
      ) : query.data?.results.length === 0 ? (
        <EmptyState {...empty} />
      ) : (
        query.data && (
          <Box sx={{ opacity: query.isPlaceholderData ? 0.55 : 1, transition: "opacity .2s" }}>
            <Typography variant="body2" color="text.secondary" mb={1} aria-live="polite">
              {query.data.count} ticket{query.data.count === 1 ? "" : "s"}
            </Typography>
            <Stack spacing={1.25}>
              {query.data.results.map((t) => (
                <TicketCard key={t.id} ticket={t} />
              ))}
            </Stack>
            {totalPages > 1 && (
              <Stack alignItems="center" mt={3}>
                <Pagination
                  count={totalPages}
                  page={Math.min(page, totalPages)}
                  onChange={(_, p) => update({ page: p > 1 ? String(p) : "" }, { resetPage: false })}
                  shape="rounded"
                  color="primary"
                />
              </Stack>
            )}
          </Box>
        )
      )}

      <Snackbar open={Boolean(toast)} autoHideDuration={4000} onClose={() => setToast(null)} anchorOrigin={{ vertical: "bottom", horizontal: "center" }}>
        <Alert severity="success" variant="filled" onClose={() => setToast(null)}>
          {toast}
        </Alert>
      </Snackbar>

      {createOpen && (
        <CreateTicketDialog
          meta={m}
          onClose={() => setCreateOpen(false)}
          onCreated={(ticket) => navigate(`/tickets/${ticket.id}`, { state: { created: true } })}
        />
      )}
    </Stack>
  );
}
