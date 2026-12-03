import AddIcon from "@mui/icons-material/Add";
import SearchIcon from "@mui/icons-material/Search";
import {
  Alert,
  Box,
  Button,
  InputAdornment,
  MenuItem,
  Pagination,
  Paper,
  Skeleton,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useMeta, useTickets } from "../api/hooks";
import CreateTicketDialog from "../components/CreateTicketDialog";
import TicketCard from "../components/TicketCard";

const PAGE_SIZE = 10;
const FILTER_KEYS = ["client", "department", "facility_manager", "status"];

function FilterSelect({ label, value, onChange, options }) {
  return (
    <TextField select size="small" label={label} value={value} onChange={(e) => onChange(e.target.value)} sx={{ minWidth: 170 }}>
      <MenuItem value="">All</MenuItem>
      {options.map((o) => (
        <MenuItem key={o.value} value={String(o.value)}>
          {o.label}
        </MenuItem>
      ))}
    </TextField>
  );
}

export default function TicketListPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const meta = useMeta();
  const [createOpen, setCreateOpen] = useState(false);

  // URL is the single source of truth for list state (shareable, survives refresh/back).
  const tab = params.get("tab") || "open";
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

  // Debounce the search box so we don't hit the API on every keystroke.
  const [searchInput, setSearchInput] = useState(search);
  useEffect(() => setSearchInput(search), [search]);
  useEffect(() => {
    const id = setTimeout(() => searchInput !== search && update({ search: searchInput.trim() }), 350);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  const query = useTickets({ tab, page, ordering, search, page_size: PAGE_SIZE, ...filters });
  const m = meta.data;
  const totalPages = query.data ? Math.max(1, Math.ceil(query.data.count / PAGE_SIZE)) : 1;
  const hasFilters = search || FILTER_KEYS.some((k) => filters[k]);

  return (
    <Stack spacing={2}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="h5" fontWeight={700}>
          Tickets
        </Typography>
        {m?.can_create && (
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setCreateOpen(true)}>
            Create New Ticket
          </Button>
        )}
      </Stack>

      <Paper sx={{ px: 2 }}>
        <Tabs value={tab} onChange={(_, value) => update({ tab: value, status: "" })}>
          <Tab value="open" label="Open Tickets" />
          <Tab value="closed" label="Closed Tickets" />
        </Tabs>
      </Paper>

      <Paper sx={{ p: 2 }}>
        <Stack direction={{ xs: "column", md: "row" }} spacing={1.5} flexWrap="wrap" useFlexGap>
          <TextField
            size="small"
            placeholder="Search by issue…"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            sx={{ flexGrow: 1, minWidth: 220 }}
            inputProps={{ "aria-label": "Search tickets" }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" />
                </InputAdornment>
              ),
            }}
          />
          <FilterSelect
            label="Client"
            value={filters.client}
            onChange={(v) => update({ client: v })}
            options={(m?.clients || []).map((c) => ({ value: c.id, label: c.name }))}
          />
          <FilterSelect
            label="Department"
            value={filters.department}
            onChange={(v) => update({ department: v })}
            options={(m?.departments || []).map((d) => ({ value: d.id, label: d.name }))}
          />
          <FilterSelect
            label="Facility Manager"
            value={filters.facility_manager}
            onChange={(v) => update({ facility_manager: v })}
            options={(m?.facility_managers || []).map((u) => ({ value: u.id, label: u.name }))}
          />
          <FilterSelect
            label="Status"
            value={filters.status}
            onChange={(v) => update({ status: v })}
            options={(m?.statuses || [])
              .filter((s) => (tab === "open" ? s.value !== "RESOLVED" : s.value === "RESOLVED"))
              .map((s) => ({ value: s.value, label: s.label }))}
          />
          <TextField
            select
            size="small"
            label="Sort"
            value={ordering}
            onChange={(e) => update({ ordering: e.target.value })}
            sx={{ minWidth: 150 }}
          >
            <MenuItem value="-created_at">Newest first</MenuItem>
            <MenuItem value="created_at">Oldest first</MenuItem>
          </TextField>
        </Stack>
      </Paper>

      {query.isError && (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => query.refetch()}>
              Retry
            </Button>
          }
        >
          {query.error.message}
        </Alert>
      )}

      {query.isPending ? (
        <Stack spacing={1.5} aria-label="Loading tickets">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} variant="rounded" height={96} />
          ))}
        </Stack>
      ) : query.data?.results.length === 0 ? (
        <Paper sx={{ p: 5, textAlign: "center" }}>
          <Typography fontWeight={600}>No tickets found</Typography>
          <Typography color="text.secondary" variant="body2">
            {hasFilters ? "Try changing the search or filters." : `There are no ${tab} tickets right now.`}
          </Typography>
          {hasFilters && (
            <Button sx={{ mt: 1 }} onClick={() => update({ search: "", client: "", department: "", facility_manager: "", status: "" })}>
              Clear filters
            </Button>
          )}
        </Paper>
      ) : (
        <Box sx={{ opacity: query.isPlaceholderData ? 0.6 : 1, transition: "opacity .2s" }}>
          <Typography variant="body2" color="text.secondary" mb={1}>
            {query.data.count} ticket{query.data.count === 1 ? "" : "s"}
          </Typography>
          <Stack spacing={1.5}>
            {query.data.results.map((t) => (
              <TicketCard key={t.id} ticket={t} />
            ))}
          </Stack>
          {totalPages > 1 && (
            <Stack alignItems="center" mt={2}>
              <Pagination
                count={totalPages}
                page={Math.min(page, totalPages)}
                onChange={(_, p) => update({ page: p > 1 ? String(p) : "" }, { resetPage: false })}
                color="primary"
              />
            </Stack>
          )}
        </Box>
      )}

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
