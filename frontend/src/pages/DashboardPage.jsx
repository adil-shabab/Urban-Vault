import {
  faArrowRight,
  faBell,
  faCircleCheck,
  faClock,
  faFlag,
  faInbox,
  faRotateRight,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { Alert, Box, Button, ButtonBase, Skeleton, Stack, Tooltip, Typography } from "@mui/material";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import { useDashboard, useTickets } from "../api/hooks";
import { useAuth } from "../auth/AuthContext";
import { canBeWaitedOn, openStagesFor } from "../utils/roles";
import { useCreateTicketDialog } from "../components/CreateTicketContext";
import { BarList, TrendBars } from "../components/dashboard/charts";
import StageBar from "../components/dashboard/StageBar";
import IssueBadge from "../components/IssueBadge";
import PageHeader from "../components/layout/PageHeader";
import SectionCard from "../components/layout/SectionCard";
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

function StatTile({ icon, value, label, hint, accent, to }) {
  // Minimal tile: label on top, one big number, a quiet hint. The one tile that needs you is black.
  const content = (
    <Box sx={{ width: "100%", textAlign: "left" }}>
      <Stack direction="row" spacing={1} alignItems="center" sx={{ color: accent ? "rgba(255,255,255,.8)" : "text.secondary", fontSize: 13.5, fontWeight: 650 }}>
        <FontAwesomeIcon icon={icon} style={{ color: accent ? tokens.accentOnDark : undefined }} />
        <span>{label}</span>
      </Stack>
      <Typography sx={{ fontSize: { xs: 30, md: 36 }, fontWeight: 700, lineHeight: 1.1, letterSpacing: "-0.03em", mt: 1.25 }}>{value}</Typography>
      {hint && (
        <Typography variant="caption" sx={{ display: "block", mt: 0.25, color: accent ? "rgba(255,255,255,.75)" : "text.secondary" }}>
          {hint}
        </Typography>
      )}
    </Box>
  );
  const sx = {
    p: { xs: 2, md: 2.5 },
    borderRadius: "20px",
    bgcolor: accent ? tokens.ink : "#fff",
    color: accent ? "#fff" : "text.primary",
    boxShadow: "0 1px 2px rgba(16,24,40,.04)",
    width: "100%",
    justifyContent: "flex-start",
    alignItems: "flex-start",
    transition: "box-shadow .15s, transform .15s",
  };
  return to ? (
    <ButtonBase component={RouterLink} to={to} sx={{ ...sx, "&:hover": { boxShadow: "0 8px 24px rgba(16,24,40,.10)", transform: "translateY(-1px)" } }}>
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
        <Box sx={{ fontSize: 28, color: tokens.accent }}>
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
          <Box sx={{ width: 30, height: 30, borderRadius: "50%", flexShrink: 0, display: "grid", placeItems: "center", fontSize: 12, bgcolor: a.actor ? tokens.ink : tokens.concrete, color: a.actor ? tokens.accent : tokens.muted }}>
            <FontAwesomeIcon icon={ACTIVITY_ICONS[a.action]} />
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="body2" sx={{ lineHeight: 1.45 }}>
              <strong>{a.actor ? a.actor.name : "System"}</strong> {ACTIVITY_VERBS[a.action]}{" "}
              <Box component={RouterLink} to={`/tickets/${a.ticket.id}`} sx={{ color: "inherit", fontWeight: 700, textDecorationColor: tokens.accent, textUnderlineOffset: 3 }}>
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
  const { canCreate } = useCreateTicketDialog();
  const dash = useDashboard();
  const staff = canBeWaitedOn(user.role);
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
    <Stack spacing={{ xs: 2.5, md: 3 }}>
      <PageHeader
        overline={todayFmt.format(new Date())}
        title={`${greeting()}, ${user.name.split(" ")[0]}`}
        subtitle={subtitle}
        actions={
          // Clients/FMs already have "Raise a ticket" in the sidebar (desktop) and tab bar (mobile).
          !canCreate && (
            <Button component={RouterLink} to="/tickets?waiting_on_me=true" variant="contained" size="large" endIcon={<FontAwesomeIcon icon={faArrowRight} />}>
              Open my queue
            </Button>
          )
        }
      />

      {/* Stat tiles */}
      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", md: "repeat(4, minmax(0, 1fr))" } }}>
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
      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1.25fr) minmax(0, 1fr)" } }}>
        <SectionCard
          title={staff ? "Needs your attention" : "Waiting the longest"}
          action={
            <Button component={RouterLink} to={staff ? "/tickets?waiting_on_me=true" : "/tickets?ordering=created_at"} endIcon={<FontAwesomeIcon icon={faArrowRight} />} sx={{ minHeight: 40 }}>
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
        </SectionCard>

        <SectionCard title="Tickets raised">
          {d ? <TrendBars data={d.trend} /> : <Skeleton variant="rounded" height={250} />}
        </SectionCard>
      </Box>

      {/* Breakdowns + activity */}
      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(3, minmax(0, 1fr))" } }}>
        <SectionCard title="Open tickets by stage">
          {d ? <StageBar byStatus={d.by_status} stages={openStagesFor(user.role)} onSelect={(s) => navigate(`/tickets?status=${s}`)} /> : <Skeleton variant="rounded" height={150} />}
        </SectionCard>
        <SectionCard title={user.role === "DEPT_POC" || user.role === "WORKER" ? "Most reported issues" : "Open tickets by team"}>
          {!d ? (
            <Skeleton variant="rounded" height={150} />
          ) : staff ? (
            <BarList items={d.top_issues} icon={(i) => <FontAwesomeIcon icon={issueIcon(i.name)} />} emptyText="No open issues." onSelect={(i) => navigate(`/tickets?search=${encodeURIComponent(i.name)}`)} />
          ) : (
            <BarList items={d.open_by_department} icon={(i) => <FontAwesomeIcon icon={departmentIcon(i.name)} />} emptyText="No open tickets." onSelect={(i) => navigate(`/tickets?department=${i.id}`)} />
          )}
        </SectionCard>
        <SectionCard title="Recent activity">{d ? <ActivityFeed items={d.recent_activity.slice(0, 4)} /> : <Skeleton variant="rounded" height={150} />}</SectionCard>
      </Box>

    </Stack>
  );
}
