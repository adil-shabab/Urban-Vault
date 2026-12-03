import { Avatar, Box, Button, Chip, Paper, Stack, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import { formatDateTime, initials, issueSummary } from "../utils/format";
import StatusChip, { ActionRequiredChip } from "./StatusChip";

export default function TicketCard({ ticket }) {
  const floors = ticket.floors.map((f) => f.label).join(", ");
  return (
    <Paper component="article" sx={{ p: 2 }} aria-label={`Ticket ${ticket.code}`}>
      <Stack direction={{ xs: "column", md: "row" }} spacing={2} justifyContent="space-between">
        <Box sx={{ minWidth: 0 }}>
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap mb={0.5}>
            <Typography variant="subtitle1" fontWeight={700} noWrap>
              {issueSummary(ticket.issues)}
            </Typography>
            {ticket.action_required && <ActionRequiredChip />}
          </Stack>
          <Typography variant="body2" color="text.secondary">
            {ticket.office.label}
            {floors && ` (${floors})`} · {ticket.department.name}
          </Typography>
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap mt={1}>
            <Chip size="small" label={`#${ticket.code}`} />
            <StatusChip status={ticket.status} label={ticket.status_label} />
            <Typography variant="caption" color="text.secondary">
              Created {formatDateTime(ticket.created_at)} by {ticket.created_by.name}
            </Typography>
          </Stack>
        </Box>
        <Stack direction="row" spacing={2} alignItems="center" justifyContent="space-between" flexShrink={0}>
          <Stack direction="row" spacing={1} alignItems="center">
            <Avatar sx={{ width: 32, height: 32, fontSize: 13 }}>{initials(ticket.current_assignee.name)}</Avatar>
            <Box>
              <Typography variant="body2" fontWeight={600} lineHeight={1.2}>
                {ticket.current_assignee.name}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {ticket.current_assignee.role_label}
              </Typography>
            </Box>
          </Stack>
          <Button component={RouterLink} to={`/tickets/${ticket.id}`} variant="outlined" size="small">
            View
          </Button>
        </Stack>
      </Stack>
    </Paper>
  );
}
