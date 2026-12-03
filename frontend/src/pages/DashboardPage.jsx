import {
  faArrowRight,
  faBell,
  faCircleCheck,
  faClock,
  faFlag,
  faInbox,
  faPlus,
  faRotateRight,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { Alert, Box, Button, ButtonBase, Paper, Skeleton, Stack, Tooltip, Typography } from "@mui/material";
import { useState } from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import { useDashboard, useMeta, useTickets } from "../api/hooks";
import { useAuth } from "../auth/AuthContext";
import CreateTicketDialog from "../components/CreateTicketDialog";
import { BarList, TrendBars } from "../components/dashboard/charts";
import StageBar from "../components/dashboard/StageBar";
import IssueBadge from "../components/IssueBadge";
import StatusChip from "../components/StatusChip";
import { ACTIVITY_ICONS, departmentIcon, issueIcon } from "../icons";
import { tokens } from "../theme";
import { formatDateTime, greeting, issueSummary, timeAgo } from "../utils/format";

const todayFmt = new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long" });
const ACTIVITY_VERBS = {
  CREATED: "raised",
  AUTO_ASSIGNED: "routed",
  WORKER_ASSIGNED: "assigned a technician to",
  DEPARTMENT_CHANGED: "forwarded",
  STATUS_CHANGED: "submitted an assessment on",
  RESOLVED: "resolved",
  COMMENTED: "commented on",
};

function Panel({ title, action, children, sx }) {
  return (
    <Paper variant="outlined" sx={{ p: { xs: 2, md: 2.5 }, display: "flex", flexDirection: "column", ...sx }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={2} spacing={1}>
        <Typography variant="h6" component="h2">
          {title}
        </Typography>
        {action}
      </Stack>
      <Box sx={{ flex: 1 }}>{children}</Box>
    </Paper>
  );
}

function StatTile({ icon, value, label, hint, accent, to }) {
  const content = (
    <Stack direction="row" spacing={1.75} alignItems="center" sx={{ width: "100%" }}>
      <Box
        sx={{
          width: 46,
          height: 46,
          borderRadius: "12px",
          display: "grid",
          placeItems: "center",
          flexShrink: 0,
          fontSize: 18,
          bgcolor: accent ? tokens.brass : tokens.concrete,
          color: tokens.ink,
        }}
      >
        <FontAwesomeIcon icon={icon} />
      </Box>
      <Box sx={{ minWidth: 0, textAlign: "left" }}>
        <Typography sx={{ fontSize: 28, fontWeight: 800, lineHeight: 1.05, letterSpacing: "-0.02em" }}>{value}</Typography>
        <Typography variant="body2" fontWeight={650}>
          {label}
        </Typography>
        {hint && (
          <Typography variant="caption" color="text.secondary">
            {hint}
          </Typography>
        )}
      </Box>
    </Stack>
  );
  const sx = {
    p: 2,
    borderRadius: "14px",
    border: "1.5px solid",
    borderColor: accent ? tokens.brass : "divider",
    bgcolor: accent ? tokens.brassSoft : "#fff",
    width: "100%",
    justifyContent: "flex-start",
  };
  return to ? (
    <ButtonBase component={RouterLink} to={to} sx={{ ...sx, "&:hover": { borderColor: tokens.ink } }}>
      {content}
    </ButtonBase>
  ) : (
    <Box sx={sx}>{content}</Box>
  );
}

function AttentionList({ tickets, emptyText }) {
  if (!tickets.length) {
    return (
      <Stack alignItems="center" spacing={1} sx={{ py: 4, textAlign: "center" }}>
        <Box sx={{ fontSize: 28, color: tokens.brass }}>
          <FontAwesomeIcon icon={faCircleCheck} />
        </Box>
        <Typography fontWeight={700}>You're all caught up</Typography>
        <Typography variant="body2" color="text.secondary">
          {emptyText}
        </Typography>
      </Stack>
    );
  }
  return (
    <Stack component="ul" spacing={0.5} sx={{ listStyle: "none", m: 0, p: 0 }}>
      {tickets.map((t) => (
        <li key={t.id}>
          <ButtonBase
            component={RouterLink}
            to={`/tickets/${t.id}`}
            sx={{ width: "100%", justifyContent: "flex-start", gap: 1.5, p: 1.25, mx: -1.25, borderRadius: "10px", textAlign: "left", "&:hover": { bgcolor: tokens.concrete } }}
          >
            <IssueBadge name={t.issues[0]?.name} size={38} />
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="body2" fontWeight={750} noWrap>
                {issueSummary(t.issues)}
              </Typography>
              <Typography variant="caption" color="text.secondary" noWrap component="div">
                #{t.code}, {t.office.label}, raised {timeAgo(t.created_at)}
              </Typography>
            </Box>
            <Box sx={{ display: { xs: "none", sm: "block" } }}>
              <StatusChip status={t.status} label={t.status_label} />
            </Box>
          </ButtonBase>
        </li>
      ))}
    </Stack>
  );
}

function ActivityFeed({ items }) {
  if (!items.length) {
    return (
      <Typography variant="body2" color="text.secondary">
        No activity yet.
      </Typography>
    );
  }
  return (
    <Stack component="ul" spacing={1.75} sx={{ listStyle: "none", m: 0, p: 0 }}>
      {items.map((a) => (
        <Stack component="li" key={a.id} direction="row" spacing={1.5} alignItems="flex-start">
          <Box sx={{ width: 30, height: 30, borderRadius: "50%", flexShrink: 0, display: "grid", placeItems: "center", fontSize: 12, bgcolor: a.actor ? tokens.ink : tokens.concrete, color: a.actor ? tokens.brass : tokens.muted }}>
            <FontAwesomeIcon icon={ACTIVITY_ICONS[a.action]} />
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="body2" sx={{ lineHeight: 1.45 }}>
              <strong>{a.actor ? a.actor.name : "System"}</strong> {ACTIVITY_VERBS[a.action]}{" "}
              <Box component={RouterLink} to={`/tickets/${a.ticket.id}`} sx={{ color: "inherit", fontWeight: 700, textDecorationColor: tokens.brass, textUnderlineOffset: 3 }}>
                {a.ticket.title}
              </Box>
            </Typography>
            <Tooltip title={formatDateTime(a.created_at)}>
              <Typography variant="caption" color="text.secondary">
                #{a.ticket.code}, {timeAgo(a.created_at)}
              </Typography>
            </Tooltip>
          </Box>
        </Stack>
      ))}
    </Stack>
  );
}

const formatHours = (h) => (h == null ? "–" : h < 24 ? `${Math.round(h)}h` : `${(h / 24).toFixed(1)}d`);

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const meta = useMeta();
  const dash = useDashboard();
  const [createOpen, setCreateOpen] = useState(false);
  const staff = user.role === "DEPT_POC" || user.role === "WORKER";
  // Staff see what's waiting on them; clients/FMs see the open tickets that have waited longest.
  const attention = useTickets(
    staff ? { waiting_on_me: "true", ordering: "created_at", page_size: 5 } : { tab: "open", ordering: "created_at", page_size: 5 },
  );
  const d = dash.data;

  const subtitle = {
    CLIENT: `Here's how things stand at ${user.client_office}.`,
    FACILITY_MANAGER: "Here's how things stand across your buildings.",
    DEPT_POC: `Here's what the ${user.department} team is handling.`,
    WORKER: "Here are the jobs on your plate.",
  }[user.role];

  if (dash.isError) {
    return (
      <Alert severity="error" action={<Button color="inherit" startIcon={<FontAwesomeIcon icon={faRotateRight} />} onClick={() => dash.refetch()}>Try again</Button>}>
        Couldn't load your dashboard. {dash.error.message}
      </Alert>
    );
  }

  return (
    <Stack spacing={3}>
      {/* Header */}
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2} justifyContent="space-between" alignItems={{ sm: "flex-end" }}>
        <Box>
          <Typography variant="body2" color="text.secondary" fontWeight={650}>
            {todayFmt.format(new Date())}
          </Typography>
          <Typography variant="h2" component="h1" sx={{ fontSize: { xs: "1.75rem", md: "2.2rem" }, mt: 0.25 }}>
            {greeting()}, {user.name.split(" ")[0]}
          </Typography>
          <Typography color="text.secondary" mt={0.5}>
            {subtitle}
          </Typography>
        </Box>
        {meta.data?.can_create ? (
          <Button variant="contained" size="large" startIcon={<FontAwesomeIcon icon={faPlus} />} onClick={() => setCreateOpen(true)}>
            Raise a ticket
          </Button>
        ) : (
          <Button component={RouterLink} to="/tickets?waiting_on_me=true" variant="contained" size="large" endIcon={<FontAwesomeIcon icon={faArrowRight} />}>
            Open my queue
          </Button>
        )}
      </Stack>

      {/* Stat tiles */}
      <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(4, 1fr)" } }}>
        {!d
          ? [0, 1, 2, 3].map((i) => <Skeleton key={i} variant="rounded" height={92} />)
          : [
              staff
                ? { icon: faBell, value: d.waiting_on_me, label: "Waiting on you", hint: d.waiting_on_me ? "Your next steps" : "All caught up", accent: d.waiting_on_me > 0, to: "/tickets?waiting_on_me=true" }
                : { icon: faInbox, value: d.open, label: "Open tickets", hint: "Being worked on", to: "/tickets" },
              { icon: faFlag, value: d.raised_this_week, label: "Raised this week", hint: "Last 7 days" },
              { icon: faCircleCheck, value: d.resolved_this_week, label: "Resolved this week", hint: "Last 7 days", to: "/tickets?tab=closed" },
              { icon: faClock, value: formatHours(d.avg_resolution_hours), label: "Average fix time", hint: "From raised to resolved" },
            ].map((tile) => <StatTile key={tile.label} {...tile} />)}
      </Box>

      {/* Attention + trend */}
      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { md: "minmax(0, 1.25fr) minmax(0, 1fr)" } }}>
        <Panel
          title={staff ? "Needs your attention" : "Waiting the longest"}
          action={
            <Button component={RouterLink} to={staff ? "/tickets?waiting_on_me=true" : "/tickets?ordering=created_at"} size="small" endIcon={<FontAwesomeIcon icon={faArrowRight} />}>
              See all
            </Button>
          }
        >
          {attention.isPending ? (
            <Stack spacing={1}>
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} variant="rounded" height={52} />
              ))}
            </Stack>
          ) : (
            <AttentionList tickets={attention.data?.results || []} emptyText={staff ? "Nothing is waiting on you right now." : "There are no open tickets."} />
          )}
        </Panel>

        <Panel title="Tickets raised">
          {d ? <TrendBars data={d.trend} /> : <Skeleton variant="rounded" height={250} />}
        </Panel>
      </Box>

      {/* Breakdowns + activity */}
      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { md: "repeat(3, minmax(0, 1fr))" } }}>
        <Panel title="Open tickets by stage">
          {d ? <StageBar byStatus={d.by_status} onSelect={(s) => navigate(`/tickets?status=${s}`)} /> : <Skeleton variant="rounded" height={150} />}
        </Panel>
        <Panel title={user.role === "DEPT_POC" || user.role === "WORKER" ? "Most reported issues" : "Open tickets by team"}>
          {!d ? (
            <Skeleton variant="rounded" height={150} />
          ) : staff ? (
            <BarList items={d.top_issues} icon={(i) => <FontAwesomeIcon icon={issueIcon(i.name)} />} emptyText="No open issues." onSelect={(i) => navigate(`/tickets?search=${encodeURIComponent(i.name)}`)} />
          ) : (
            <BarList items={d.open_by_department} icon={(i) => <FontAwesomeIcon icon={departmentIcon(i.name)} />} emptyText="No open tickets." onSelect={(i) => navigate(`/tickets?department=${i.id}`)} />
          )}
        </Panel>
        <Panel title="Recent activity">{d ? <ActivityFeed items={d.recent_activity.slice(0, 4)} /> : <Skeleton variant="rounded" height={150} />}</Panel>
      </Box>

      {createOpen && (
        <CreateTicketDialog meta={meta.data} onClose={() => setCreateOpen(false)} onCreated={(t) => navigate(`/tickets/${t.id}`, { state: { created: true } })} />
      )}
    </Stack>
  );
}
