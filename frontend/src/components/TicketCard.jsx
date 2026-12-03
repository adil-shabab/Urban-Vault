import { faBuilding, faLayerGroup } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { Avatar, Box, CardActionArea, Paper, Stack, Tooltip, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import { departmentIcon } from "../icons";
import { tokens } from "../theme";
import { formatDateTime, initials, issueSummary, timeAgo } from "../utils/format";
import IssueBadge from "./IssueBadge";
import StatusChip, { ActionRequiredChip } from "./StatusChip";

function Meta({ icon, children }) {
  return (
    <Stack direction="row" spacing={0.75} alignItems="center" sx={{ color: "text.secondary", fontSize: 13.5, minWidth: 0 }}>
      <FontAwesomeIcon icon={icon} style={{ width: 13 }} />
      <Box component="span" sx={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
        {children}
      </Box>
    </Stack>
  );
}

export default function TicketCard({ ticket }) {
  const floors = ticket.floors.map((f) => f.label).join(", ");
  return (
    <Paper
      component="article"
      aria-label={`Ticket ${ticket.code}`}
      sx={{
        overflow: "hidden",
        borderRadius: "20px",
        boxShadow: ticket.action_required ? `inset 0 0 0 1.5px ${tokens.accent}` : "0 1px 2px rgba(16,24,40,.04)",
        transition: "box-shadow .15s, transform .15s",
        "&:hover": { transform: "translateY(-1px)", boxShadow: `${ticket.action_required ? `inset 0 0 0 1.5px ${tokens.accent}, ` : ""}0 8px 24px rgba(16,24,40,.08)` },
      }}
    >
      <CardActionArea component={RouterLink} to={`/tickets/${ticket.id}`} sx={{ p: { xs: 2, sm: 2.5 } }}>
        <Stack direction="row" spacing={2} alignItems="flex-start">
          <IssueBadge name={ticket.issues[0]?.name} />

          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
              <Typography variant="subtitle1" component="h2" sx={{ fontWeight: 700, lineHeight: 1.3 }}>
                {issueSummary(ticket.issues)}
              </Typography>
              {ticket.action_required && <ActionRequiredChip />}
            </Stack>

            <Stack direction="row" columnGap={2} rowGap={0.5} flexWrap="wrap" mt={0.5}>
              <Meta icon={faBuilding}>{ticket.office.label}</Meta>
              {floors && <Meta icon={faLayerGroup}>{floors}</Meta>}
              <Meta icon={departmentIcon(ticket.department.name)}>{ticket.department.name}</Meta>
            </Stack>

            <Stack direction="row" spacing={1.25} alignItems="center" flexWrap="wrap" useFlexGap mt={1.25}>
              <StatusChip status={ticket.status} label={ticket.status_label} />
              <Typography variant="caption" color="text.secondary">
                <Box component="span" sx={{ fontWeight: 700, color: "text.primary" }}>
                  #{ticket.code}
                </Box>{" "}
                <Tooltip title={formatDateTime(ticket.created_at)}>
                  <span>
                    raised {timeAgo(ticket.created_at)} by {ticket.created_by.name}
                  </span>
                </Tooltip>
              </Typography>
            </Stack>
          </Box>

          <Tooltip title={`With ${ticket.current_assignee.name} (${ticket.current_assignee.role_label})`}>
            <Stack alignItems="center" spacing={0.5} sx={{ width: { xs: 40, sm: 96 }, flexShrink: 0 }}>
              <Avatar sx={{ width: 36, height: 36, fontSize: 13, bgcolor: "primary.main" }}>
                {initials(ticket.current_assignee.name)}
              </Avatar>
              <Typography
                variant="caption"
                sx={{ display: { xs: "none", sm: "block" }, textAlign: "center", lineHeight: 1.25, fontWeight: 650 }}
              >
                {ticket.current_assignee.name}
              </Typography>
            </Stack>
          </Tooltip>
        </Stack>
      </CardActionArea>
    </Paper>
  );
}
