import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { Alert, Avatar, Box, Button, Chip, Divider, Paper, Skeleton, Stack, Typography } from "@mui/material";
import { useState } from "react";
import { Link as RouterLink, useLocation, useNavigate, useParams } from "react-router-dom";
import { useMeta, useTicket } from "../api/hooks";
import ActivityTimeline from "../components/ActivityTimeline";
import CommentBox from "../components/CommentBox";
import StatusChip, { ActionRequiredChip } from "../components/StatusChip";
import TicketActions from "../components/TicketActions";
import { formatDateTime, initials, issueSummary } from "../utils/format";

function Person({ label, person }) {
  if (!person) return null;
  return (
    <Box>
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
      <Stack direction="row" spacing={1} alignItems="center">
        <Avatar sx={{ width: 26, height: 26, fontSize: 11 }}>{initials(person.name)}</Avatar>
        <Typography variant="body2" fontWeight={600}>
          {person.name}{" "}
          <Typography component="span" variant="caption" color="text.secondary">
            ({person.role_label})
          </Typography>
        </Typography>
      </Stack>
    </Box>
  );
}

export default function TicketDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const ticketQuery = useTicket(id);
  const meta = useMeta();
  const [justCreated, setJustCreated] = useState(Boolean(location.state?.created));

  if (ticketQuery.isPending) {
    return (
      <Stack spacing={2} aria-label="Loading ticket">
        <Skeleton variant="rounded" height={140} />
        <Skeleton variant="rounded" height={260} />
      </Stack>
    );
  }
  if (ticketQuery.isError) {
    const notFound = ticketQuery.error.status === 404;
    return (
      <Alert
        severity={notFound ? "info" : "error"}
        action={
          <Button component={RouterLink} to="/tickets" color="inherit" size="small">
            Back to tickets
          </Button>
        }
      >
        {notFound ? "This ticket does not exist or you no longer have access to it." : ticketQuery.error.message}
      </Alert>
    );
  }

  const t = ticketQuery.data;
  const floors = t.floors.map((f) => f.label).join(", ");

  return (
    <Stack spacing={2}>
      <Button component={RouterLink} to="/tickets" startIcon={<ArrowBackIcon />} sx={{ alignSelf: "flex-start" }}>
        All tickets
      </Button>

      {justCreated && (
        <Alert severity="success" onClose={() => setJustCreated(false)}>
          Ticket created successfully. If the issue is resolved, you can mark it as resolved.
        </Alert>
      )}

      {/* Sticky header: summary + CTA panel */}
      <Paper sx={{ p: { xs: 2, md: 2.5 }, position: { md: "sticky" }, top: { md: 72 }, zIndex: 3 }}>
        <Stack direction={{ xs: "column", md: "row" }} spacing={2} justifyContent="space-between">
          <Box sx={{ minWidth: 0 }}>
            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
              <Chip size="small" label={`#${t.code}`} />
              <StatusChip status={t.status} label={t.status_label} />
              {t.action_required && <ActionRequiredChip />}
            </Stack>
            <Typography variant="h6" mt={1}>
              {issueSummary(t.issues)}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {t.office.label}
              {floors && ` (${floors})`} · {t.department.name} · Created {formatDateTime(t.created_at)}
            </Typography>
          </Box>
          <Stack spacing={1} sx={{ minWidth: { md: 240 } }}>
            <Person label="Current assignee" person={t.current_assignee} />
            <Person label="Facility manager" person={t.facility_manager} />
          </Stack>
        </Stack>
        <Box mt={2}>
          <TicketActions
            ticket={t}
            departments={meta.data?.departments}
            onForwarded={() => navigate("/tickets", { replace: true })}
          />
        </Box>
      </Paper>

      <Paper sx={{ p: { xs: 2, md: 2.5 } }}>
        <Typography variant="subtitle1" fontWeight={700} gutterBottom>
          Issue Description
        </Typography>
        <Typography variant="body2" sx={{ whiteSpace: "pre-wrap" }} color={t.description ? "text.primary" : "text.secondary"}>
          {t.description || "No description provided."}
        </Typography>
        <Stack direction="row" spacing={1} mt={1.5} flexWrap="wrap" useFlexGap>
          <Person label="Raised by" person={t.created_by} />
        </Stack>
        {t.assessments.length > 0 && (
          <>
            <Divider sx={{ my: 2 }} />
            <Typography variant="subtitle2" fontWeight={700} gutterBottom>
              Technician assessment
            </Typography>
            {t.assessments.map((a) => (
              <Box key={a.id} mb={1}>
                <Typography variant="body2">
                  <strong>{a.outcome_label}</strong> by {a.worker.name} · {formatDateTime(a.created_at)}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {a.comment}
                </Typography>
              </Box>
            ))}
          </>
        )}
      </Paper>

      <Paper sx={{ p: { xs: 2, md: 2.5 } }}>
        <Typography variant="subtitle1" fontWeight={700}>
          Activity
        </Typography>
        <ActivityTimeline activities={t.activities} />
      </Paper>

      <CommentBox ticketId={t.id} />
    </Stack>
  );
}
