import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { Box, ButtonBase, Stack, Tooltip, Typography } from "@mui/material";
import { STATUS_ICONS } from "../../icons";
import { tokens } from "../../theme";
import { STATUS_TEXT } from "../StatusChip";

const ALL_STAGES = ["PENDING_ASSIGNMENT", "PENDING_ASSESSMENT", "PENDING_POC_REVIEW"];

/** Open tickets split by stage. Status colours always come with icon + label + number. */
export default function StageBar({ byStatus, onSelect, stages: STAGES = ALL_STAGES }) {
  const total = STAGES.reduce((sum, s) => sum + (byStatus[s] || 0), 0);
  if (!total) {
    return (
      <Typography variant="body2" color="text.secondary">
        No open tickets. Everything is running.
      </Typography>
    );
  }
  return (
    <Box>
      <Box aria-hidden sx={{ display: "flex", gap: "2px", height: 14, borderRadius: "7px", overflow: "hidden" }}>
        {STAGES.filter((s) => byStatus[s]).map((s) => (
          <Tooltip key={s} title={`${STATUS_TEXT[s]}: ${byStatus[s]}`}>
            <Box sx={{ flex: byStatus[s], bgcolor: tokens.status[s] }} />
          </Tooltip>
        ))}
      </Box>
      <Stack spacing={0.5} mt={2}>
        {STAGES.map((s) => (
          <ButtonBase
            key={s}
            onClick={() => onSelect?.(s)}
            sx={{ justifyContent: "space-between", minHeight: 44, px: 1, py: 0.75, mx: -1, borderRadius: "8px", "&:hover": { bgcolor: tokens.concrete } }}
          >
            <Stack direction="row" spacing={1.25} alignItems="center">
              <Box sx={{ color: tokens.status[s], width: 18, textAlign: "center" }}>
                <FontAwesomeIcon icon={STATUS_ICONS[s]} />
              </Box>
              <Typography variant="body2" fontWeight={600}>
                {STATUS_TEXT[s]}
              </Typography>
            </Stack>
            <Typography variant="body2" fontWeight={800}>
              {byStatus[s] || 0}
            </Typography>
          </ButtonBase>
        ))}
      </Stack>
    </Box>
  );
}
