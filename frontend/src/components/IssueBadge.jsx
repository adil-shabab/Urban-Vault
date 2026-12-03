import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { Box } from "@mui/material";
import { issueIcon } from "../icons";
import { tokens } from "../theme";

/** Square icon tile for an issue type (first issue of a ticket). */
export default function IssueBadge({ name, size = 44 }) {
  return (
    <Box
      aria-hidden
      sx={{
        width: size,
        height: size,
        flexShrink: 0,
        borderRadius: "12px",
        display: "grid",
        placeItems: "center",
        bgcolor: tokens.concrete,
        color: tokens.ink,
        fontSize: size * 0.42,
      }}
    >
      <FontAwesomeIcon icon={issueIcon(name)} />
    </Box>
  );
}
