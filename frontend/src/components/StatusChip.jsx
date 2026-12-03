import { Chip } from "@mui/material";

const COLORS = {
  PENDING_ASSIGNMENT: "warning",
  PENDING_ASSESSMENT: "info",
  PENDING_POC_REVIEW: "secondary",
  RESOLVED: "success",
};

export default function StatusChip({ status, label, size = "small" }) {
  return <Chip size={size} color={COLORS[status] || "default"} label={label} variant="outlined" />;
}

export function ActionRequiredChip() {
  return <Chip size="small" color="error" label="Action Required" />;
}
