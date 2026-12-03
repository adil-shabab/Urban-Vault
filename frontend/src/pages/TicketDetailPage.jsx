import {
  faArrowLeft,
  faBuilding,
  faCircleCheck,
  faCircleExclamation,
  faClipboardCheck,
  faClockRotateLeft,
  faLayerGroup,
  faRotateRight,
  faUsers,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { Alert, Avatar, Box, Button, Skeleton, Snackbar, Stack, Tooltip, Typography } from "@mui/material";
import { useState } from "react";
import { Link as RouterLink, useLocation, useNavigate, useParams } from "react-router-dom";
import { useMeta, useTicket } from "../api/hooks";
import ActivityTimeline from "../components/ActivityTimeline";
import CommentBox from "../components/CommentBox";
import SectionCard from "../components/layout/SectionCard";
import IssueBadge from "../components/IssueBadge";
import StatusChip, { ActionRequiredChip } from "../components/StatusChip";
import StatusRail from "../components/StatusRail";
import TicketActions from "../components/TicketActions";
import { departmentIcon, issueIcon } from "../icons";
import { tokens } from "../theme";
import { formatDateTime, initials, issueSummary, timeAgo } from "../utils/format";

function Person({ label, person, highlight }) {
  if (!person) return null;
  return (
    <Stack direction="row" spacing={1.25} alignItems="center">
      <Avatar sx={{ width: 34, height: 34, fontSize: 13, bgcolor: highlight ? tokens.brass : "primary.main", color: highlight ? tokens.ink : "#fff" }}>
        {initials(person.name)}
      </Avatar>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="caption" color="text.secondary" component="div" lineHeight={1.2}>
          {label}
        </Typography>
        <Typography variant="body2" fontWeight={700} noWrap>
          {person.name}
        </Typography>
      </Box>
    </Stack>
  );
}

export default function TicketDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const ticketQuery = useTicket(id);
  const meta = useMeta();
  const [toast, setToast] = useState(location.state?.created ? "Ticket raised. We've sent it to the right team." : null);

  if (ticketQuery.isPending) {
    return (
      <Stack spacing={2} aria-label="Loading ticket">
        <Skeleton variant="rounded" height={190} />
        <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { md: "1fr 340px" } }}>
          <Skeleton variant="rounded" height={320} />
          <Skeleton variant="rounded" height={220} />
        </Box>
      </Stack>
    );
  }
  if (ticketQuery.isError) {
    const notFound = ticketQuery.error.status === 404;
    return (
      <SectionCard>
        <Stack spacing={1.5} alignItems="flex-start">
          <Typography variant="h5">{notFound ? "This ticket isn't available" : "Couldn't load this ticket"}</Typography>
          <Typography color="text.secondary">
            {notFound
              ? "It may have been forwarded to another team, or you don't have access to it."
              : ticketQuery.error.message}
          </Typography>
          <Stack direction="row" spacing={1}>
            <Button component={RouterLink} to="/tickets" variant="contained" startIcon={<FontAwesomeIcon icon={faArrowLeft} />}>
              Back to tickets
            </Button>
            {!notFound && (
              <Button onClick={() => ticketQuery.refetch()} startIcon={<FontAwesomeIcon icon={faRotateRight} />}>
                Try again
              </Button>
            )}
          </Stack>
        </Stack>
      </SectionCard>
    );
  }

  const t = ticketQuery.data;
  const floors = t.floors.map((f) => f.label).join(", ");

  return (
    <Stack spacing={2}>
      <Button component={RouterLink} to="/tickets" startIcon={<FontAwesomeIcon icon={faArrowLeft} />} sx={{ alignSelf: "flex-start", ml: -1 }} color="inherit">
        All tickets
      </Button>

      {/* Hero: what, where, and where it is in its journey */}
      <SectionCard component="header">
        <Stack direction="row" spacing={2} alignItems="flex-start">
          <IssueBadge name={t.issues[0]?.name} size={56} />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
              <Typography variant="body2" fontWeight={800} color="text.secondary">
                #{t.code}
              </Typography>
              <StatusChip status={t.status} label={t.status_label} />
              {t.action_required && <ActionRequiredChip />}
            </Stack>
            <Typography variant="h3" component="h1" sx={{ fontSize: { xs: "1.4rem", sm: "1.75rem" }, mt: 0.5 }}>
              {issueSummary(t.issues)}
            </Typography>
            <Stack direction="row" columnGap={2.5} rowGap={0.5} flexWrap="wrap" mt={1} sx={{ color: "text.secondary", fontSize: 14, "& > span": { display: "inline-flex", alignItems: "center", gap: 0.75 } }}>
              <span>
                <FontAwesomeIcon icon={faBuilding} /> {t.office.label}
              </span>
              {floors && (
                <span>
                  <FontAwesomeIcon icon={faLayerGroup} /> Floor {floors}
                </span>
              )}
              <span>
                <FontAwesomeIcon icon={departmentIcon(t.department.name)} /> {t.department.name} team
              </span>
              <Tooltip title={formatDateTime(t.created_at)}>
                <span>Raised {timeAgo(t.created_at)}</span>
              </Tooltip>
            </Stack>
          </Box>
        </Stack>
        <Box sx={{ mt: 3 }}>
          <StatusRail status={t.status} />
        </Box>
      </SectionCard>

      <Box sx={{ display: "grid", gap: { xs: 2, md: 3 }, gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) 340px" }, alignItems: "start" }}>
        {/* Sidebar first in the DOM on mobile so the next step is visible without scrolling */}
        <Stack spacing={2} sx={{ order: { md: 2 }, position: { md: "sticky" }, top: { md: 24 } }}>
          <TicketActions
            ticket={t}
            departments={meta.data?.departments}
            onNotify={setToast}
            onForwarded={(message) => navigate("/tickets", { replace: true, state: { toast: message } })}
          />
          <SectionCard title="People" icon={faUsers}>
            <Stack spacing={1.5}>
              <Person label="Currently with" person={t.current_assignee} highlight />
              <Person label="Raised by" person={t.created_by} />
              <Person label="Department head" person={t.department_poc} />
              {t.assigned_worker && <Person label="Technician" person={t.assigned_worker} />}
              <Person label="Facility manager" person={t.facility_manager} />
            </Stack>
          </SectionCard>
        </Stack>

        <Stack spacing={2} sx={{ order: { md: 1 }, minWidth: 0 }}>
          <SectionCard title="What's wrong" icon={faCircleExclamation}>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap mb={1.5}>
              {t.issues.map((issue) => (
                <Box key={issue.id} sx={{ display: "inline-flex", alignItems: "center", gap: 0.75, px: 1.25, py: 0.5, borderRadius: "8px", bgcolor: tokens.concrete, fontSize: 14, fontWeight: 650 }}>
                  <FontAwesomeIcon icon={issueIcon(issue.name)} /> {issue.name}
                </Box>
              ))}
            </Stack>
            <Typography sx={{ whiteSpace: "pre-wrap", maxWidth: "70ch" }} color={t.description ? "text.primary" : "text.secondary"}>
              {t.description || "No extra details were added."}
            </Typography>
          </SectionCard>

          {t.assessments.length > 0 && (
            <SectionCard title="Technician's report" icon={faClipboardCheck}>
              <Stack spacing={1.5}>
                {t.assessments.map((a) => (
                  <Box key={a.id} sx={{ pl: 1.5, borderLeft: `3px solid ${tokens.status.PENDING_POC_REVIEW}` }}>
                    <Typography variant="body2" fontWeight={750}>
                      <FontAwesomeIcon icon={faCircleCheck} color={tokens.status.PENDING_POC_REVIEW} /> {a.outcome_label.replace(/^Mark /, "")}
                    </Typography>
                    <Typography sx={{ my: 0.5 }}>{a.comment}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {a.worker.name}, {timeAgo(a.created_at)}
                    </Typography>
                  </Box>
                ))}
              </Stack>
            </SectionCard>
          )}

          <SectionCard title="Activity" icon={faClockRotateLeft}>
            <CommentBox ticketId={t.id} />
            <Box sx={{ mt: 2.5 }}>
              <ActivityTimeline activities={t.activities} />
            </Box>
          </SectionCard>
        </Stack>
      </Box>

      <Snackbar
        open={Boolean(toast)}
        autoHideDuration={4000}
        onClose={() => setToast(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
        sx={{ bottom: { xs: 84, md: 24 } }}
      >
        <Alert severity="success" variant="filled" onClose={() => setToast(null)} icon={<FontAwesomeIcon icon={faCircleCheck} />}>
          {toast}
        </Alert>
      </Snackbar>
    </Stack>
  );
}
