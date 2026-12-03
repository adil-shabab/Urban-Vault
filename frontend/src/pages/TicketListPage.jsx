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
  faSliders,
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
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import { useEffect, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { useMeta, useSummary, useTickets } from "../api/hooks";
import { useAuth } from "../auth/AuthContext";
import { useCreateTicketDialog } from "../components/CreateTicketContext";
import PageHeader from "../components/layout/PageHeader";
import { canBeWaitedOn, filterKeysFor, openStagesFor } from "../utils/roles";
import { SEARCH_INPUT_ID } from "../components/KeyboardShortcuts";
import { STATUS_TEXT } from "../components/StatusChip";
import TicketCard from "../components/TicketCard";
import { STATUS_ICONS } from "../icons";
import { tokens } from "../theme";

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
  // A pill filter, like the buttons on urbanvault.in. Active = black pill.
  return (
    <ButtonBase
      onClick={onClick}
      aria-pressed={active}
      sx={{
        flexShrink: 0,
        gap: 1,
        pl: 1.5,
        pr: 0.75,
        height: 40,
        borderRadius: "999px",
        border: "1px solid",
        borderColor: active ? tokens.ink : highlight ? tokens.accent : "divider",
        bgcolor: active ? tokens.ink : highlight ? tokens.accentSoft : "#fff",
        color: active ? "#fff" : "text.primary",
        fontSize: 14,
        fontWeight: 650,
        whiteSpace: "nowrap",
        transition: "background-color .15s, border-color .15s",
        "&:hover": { borderColor: tokens.ink },
      }}
    >
      <FontAwesomeIcon icon={icon} style={{ color: active ? "#fff" : highlight ? tokens.accent : color, width: 14 }} />
      {label}
      <Box
        component="span"
        sx={{
          minWidth: 26,
          px: 0.75,
          py: 0.15,
          borderRadius: "999px",
          fontSize: 12.5,
          fontWeight: 800,
          textAlign: "center",
          bgcolor: active ? alpha("#fff", 0.18) : highlight ? tokens.accent : tokens.concrete,
          color: active || highlight ? "#fff" : "text.primary",
        }}
      >
        {count ?? "–"}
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
    <Paper sx={{ py: 6, px: 3, textAlign: "center", borderRadius: "20px", boxShadow: "0 1px 2px rgba(16,24,40,.04)" }}>
      <Box sx={{ fontSize: 34, color: tokens.accent, mb: 1 }}>
        <FontAwesomeIcon icon={icon} />
      </Box>
      <Typography variant="h5" component="h2">{title}</Typography>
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
  const meta = useMeta();
  const summary = useSummary();
  const { openCreate } = useCreateTicketDialog();
  const location = useLocation();

  // The URL is the single source of truth for list state (shareable, survives refresh/back).
  const tab = params.get("tab") || "open";
  const status = params.get("status") || "";
  const canBeWaitedOnMe = canBeWaitedOn(user.role);
  // Clients and facility managers never have tickets waiting on them, so ignore a stray ?waiting_on_me=true.
  const waitingOnMe = canBeWaitedOnMe && params.get("waiting_on_me") === "true";
  const page = Number(params.get("page") || 1);
  const ordering = params.get("ordering") || "-created_at";
  const search = params.get("search") || "";
  // Only the filters this role can see are applied, so an old link can never filter by something invisible.
  const filters = Object.fromEntries(FILTER_KEYS.map((k) => [k, filterKeysFor(user.role).includes(k) ? params.get(k) || "" : ""]));

  const update = (changes, { resetPage = true } = {}) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (resetPage) next.delete("page");
    setParams(next, { replace: true });
  };
  const showView = (view) => update({ tab: view.tab, status: view.status || "", waiting_on_me: view.waiting ? "true" : "" });

  // Debounce the search box so we don't hit the API on every keystroke.
  const [searchInput, setSearchInput] = useState(search);
  const [showFilters, setShowFilters] = useState(false);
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
  // Tickets can drop off while you're on a later page (resolved, forwarded); go back to page 1 instead of an error.
  const pageGone = page > 1 && query.error?.status === 404;
  useEffect(() => {
    if (pageGone) update({ page: "" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageGone]);

  const m = meta.data;
  const s = summary.data;
  const totalPages = query.data ? Math.max(1, Math.ceil(query.data.count / PAGE_SIZE)) : 1;

  const filterDefs = [
    { key: "client", label: "Client", icon: faBuilding, options: (m?.clients || []).map((c) => ({ value: c.id, label: c.name })) },
    { key: "department", label: "Department", icon: faSitemap, options: (m?.filter_departments || []).map((d) => ({ value: d.id, label: d.name })) },
    {
      key: "facility_manager",
      label: "Facility manager",
      icon: faBuildingUser,
      options: (m?.facility_managers || []).map((u) => ({ value: u.id, label: u.name })),
    },
  ]
    .filter((f) => filterKeysFor(user.role).includes(f.key)) // only filters that make sense for this role
    .filter((f) => f.options.length > 1 || filters[f.key]); // a filter with one option is noise

  const filterCount = filterDefs.filter((f) => filters[f.key]).length;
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
    canBeWaitedOnMe && { tab: "open", waiting: true, label: "Waiting on you", icon: faBell, color: tokens.accent, count: s?.waiting_on_me, highlight: true },
    { tab: "open", label: "All open", icon: faSitemap, color: tokens.ink, count: s?.open },
    ...openStagesFor(user.role).map((st) => ({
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
        <Button variant="contained" startIcon={<FontAwesomeIcon icon={faPlus} />} onClick={openCreate}>
          Raise a ticket
        </Button>
      ),
    };
  })();

  return (
    <Stack spacing={{ xs: 2.5, md: 3 }}>
      <PageHeader
        title={waitingOnMe ? "Waiting on you" : "Tickets"}
        subtitle={SUBTITLES[user.role]?.(user)}
      />

      <Box sx={{ display: "flex", flexWrap: { xs: "nowrap", md: "wrap" }, gap: 1, overflowX: { xs: "auto", md: "visible" }, pb: 0.5, mx: { xs: -2, sm: 0 }, px: { xs: 2, sm: 0 }, scrollbarWidth: "none", "&::-webkit-scrollbar": { display: "none" } }} role="group" aria-label="Ticket views">
        {views.map((v) => (
          <Counter
            key={v.label}
            {...v}
            active={viewIsActive(v)}
            onClick={() => (viewIsActive(v) && v.label !== "All open" ? showView({ tab: "open" }) : showView(v))}
          />
        ))}
      </Box>

      <Paper sx={{ p: { xs: 1.5, md: 2 }, borderRadius: "20px", boxShadow: "0 1px 2px rgba(16,24,40,.04)" }}>
        <Stack direction={{ xs: "column", md: "row" }} spacing={1.5} alignItems={{ md: "center" }}>
          <Stack direction="row" spacing={1} sx={{ flexGrow: 1, minWidth: 0 }}>
          <TextField
            size="small"
            id={SEARCH_INPUT_ID}
            autoFocus={Boolean(location.state?.focusSearch)}
            placeholder="Search issues"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            sx={{ flexGrow: 1, minWidth: 0 }}
            inputProps={{ "aria-label": "Search tickets" }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <FontAwesomeIcon icon={faMagnifyingGlass} color={tokens.muted} />
                </InputAdornment>
              ),
              endAdornment: searchInput ? (
                <InputAdornment position="end">
                  <IconButton size="small" aria-label="Clear search" onClick={() => setSearchInput("")}>
                    <FontAwesomeIcon icon={faXmark} />
                  </IconButton>
                </InputAdornment>
              ) : (
                <InputAdornment position="end" sx={{ display: { xs: "none", md: "flex" } }}>
                  <Box component="kbd" title="Press / to search" sx={{ px: 0.9, py: 0.1, borderRadius: "6px", border: 1, borderColor: "divider", fontFamily: "inherit", fontSize: 12, fontWeight: 700, color: "text.secondary" }}>
                    /
                  </Box>
                </InputAdornment>
              ),
            }}
          />
            <Button
              variant="outlined"
              color="inherit"
              onClick={() => setShowFilters((v) => !v)}
              aria-expanded={showFilters}
              aria-controls="ticket-filters"
              startIcon={<FontAwesomeIcon icon={faSliders} />}
              sx={{ display: { md: "none" }, borderColor: "divider", flexShrink: 0 }}
            >
              Filters{filterCount ? ` (${filterCount})` : ""}
            </Button>
          </Stack>
          <Stack
            id="ticket-filters"
            direction={{ xs: "column", md: "row" }}
            spacing={1.5}
            alignItems={{ md: "center" }}
            sx={{ display: { xs: showFilters ? "flex" : "none", md: "flex" } }}
          >
          {filterDefs.map((f) => (
            <FilterSelect key={f.key} label={f.label} icon={f.icon} options={f.options} value={filters[f.key]} onChange={(v) => update({ [f.key]: v })} />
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

      {query.isError && !pageGone && (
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


    </Stack>
  );
}
