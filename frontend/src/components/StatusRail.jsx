import { faCheck, faFlag } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { Box, Typography } from "@mui/material";
import { STATUS_ICONS } from "../icons";
import { tokens } from "../theme";
import { STATUS_TEXT } from "./StatusChip";

const STEPS = [
  { key: "CREATED", label: "Raised", icon: faFlag },
  ...["PENDING_ASSIGNMENT", "PENDING_ASSESSMENT", "PENDING_POC_REVIEW", "RESOLVED"].map((key) => ({
    key,
    label: STATUS_TEXT[key],
    icon: STATUS_ICONS[key],
  })),
];

/** A lift-style floor indicator for the ticket's journey. */
export default function StatusRail({ status }) {
  const current = STEPS.findIndex((s) => s.key === status);
  return (
    <Box
      component="ol"
      aria-label="Ticket progress"
      sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gridTemplateColumns: `repeat(${STEPS.length}, 1fr)` }}
    >
      {STEPS.map((step, i) => {
        const done = i < current || status === "RESOLVED";
        const isCurrent = i === current && status !== "RESOLVED";
        const color = isCurrent ? tokens.status[step.key] : done ? tokens.ink : tokens.line;
        return (
          <Box
            component="li"
            key={step.key}
            aria-current={isCurrent ? "step" : undefined}
            sx={{
              position: "relative",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              textAlign: "center",
              px: 0.5,
              // connector to the previous step
              "&::before":
                i === 0
                  ? {}
                  : {
                      content: '""',
                      position: "absolute",
                      top: 17,
                      right: "50%",
                      width: "100%",
                      height: 3,
                      borderRadius: 2,
                      bgcolor: done || isCurrent ? tokens.ink : tokens.line,
                      zIndex: 0,
                    },
            }}
          >
            <Box
              sx={{
                position: "relative",
                zIndex: 1,
                width: 36,
                height: 36,
                borderRadius: "50%",
                display: "grid",
                placeItems: "center",
                fontSize: 14,
                border: "3px solid",
                borderColor: isCurrent ? tokens.accent : color,
                bgcolor: done ? tokens.ink : isCurrent ? "#fff" : "#fff",
                color: done ? tokens.accent : isCurrent ? color : tokens.muted,
                boxShadow: isCurrent ? `0 0 0 5px ${tokens.accentSoft}` : "none",
              }}
            >
              <FontAwesomeIcon icon={done && !isCurrent ? faCheck : step.icon} />
            </Box>
            <Typography
              variant="caption"
              sx={{
                mt: 0.75,
                lineHeight: 1.25,
                fontWeight: isCurrent ? 800 : 600,
                color: isCurrent || done ? "text.primary" : "text.secondary",
                display: { xs: isCurrent ? "block" : "none", sm: "block" },
              }}
            >
              {step.label}
            </Typography>
          </Box>
        );
      })}
    </Box>
  );
}
