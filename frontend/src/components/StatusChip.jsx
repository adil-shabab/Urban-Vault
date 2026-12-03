import { faBell } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { Box } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { STATUS_ICONS } from "../icons";
import { tokens } from "../theme";

// Plain-language names for each status (the API labels are kept in tooltips/detail).
export const STATUS_TEXT = {
  PENDING_ASSIGNMENT: "Waiting for a technician",
  PENDING_ASSESSMENT: "Technician on it",
  PENDING_POC_REVIEW: "Back with department head",
  RESOLVED: "Resolved",
};

const pill = (color, textColor) => ({
  display: "inline-flex",
  alignItems: "center",
  gap: 0.75,
  px: 1.1,
  py: 0.35,
  borderRadius: "999px",
  fontSize: 12.5,
  fontWeight: 700,
  lineHeight: 1.4,
  whiteSpace: "nowrap",
  color: textColor || color,
  bgcolor: alpha(color, 0.1),
});

export default function StatusChip({ status, label }) {
  const color = tokens.status[status] || tokens.muted;
  return (
    <Box component="span" sx={pill(color, tokens.statusText[status])} title={label}>
      <FontAwesomeIcon icon={STATUS_ICONS[status]} />
      {STATUS_TEXT[status] || label}
    </Box>
  );
}

export function ActionRequiredChip() {
  return (
    <Box component="span" sx={{ ...pill(tokens.ink), bgcolor: tokens.accentSoft, color: tokens.ink }}>
      <FontAwesomeIcon icon={faBell} color={tokens.accent} />
      Your turn
    </Box>
  );
}
