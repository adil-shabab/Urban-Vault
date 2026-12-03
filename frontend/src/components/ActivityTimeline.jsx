import { Avatar, Box, Chip, Stack, Tab, Tabs, Typography } from "@mui/material";
import { useState } from "react";
import { formatDateTime, initials } from "../utils/format";

const VERBS = {
  CREATED: "created the ticket",
  AUTO_ASSIGNED: "auto-assigned the ticket",
  WORKER_ASSIGNED: "assigned technician",
  DEPARTMENT_CHANGED: "changed department",
  STATUS_CHANGED: "changed status of the ticket",
  RESOLVED: "marked the ticket as resolved",
  COMMENTED: "commented",
};

function ActivityItem({ item }) {
  const name = item.actor ? item.actor.name : "System";
  const role = item.actor?.role_label;
  return (
    <Stack direction="row" spacing={1.5} component="li" sx={{ listStyle: "none" }}>
      <Avatar sx={{ width: 32, height: 32, fontSize: 13, bgcolor: item.actor ? "primary.main" : "grey.500" }}>
        {item.actor ? initials(name) : "S"}
      </Avatar>
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography variant="body2">
          <strong>{name}</strong>
          {role && (
            <Typography component="span" variant="caption" color="text.secondary">
              {" "}
              ({role})
            </Typography>
          )}{" "}
          {!item.is_comment && VERBS[item.action]}
          {(item.from_value || item.to_value) && (
            <>
              {": "}
              <Chip size="small" label={item.from_value || "—"} sx={{ height: 20 }} /> →{" "}
              <Chip size="small" color="primary" variant="outlined" label={item.to_value || "—"} sx={{ height: 20 }} />
            </>
          )}
        </Typography>
        {item.comment && (
          <Box sx={{ mt: 0.75, p: 1.25, bgcolor: item.is_comment ? "#eef3fb" : "grey.100", borderRadius: 1.5 }}>
            <Typography variant="body2" sx={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
              {item.comment}
            </Typography>
          </Box>
        )}
        <Typography variant="caption" color="text.secondary">
          {formatDateTime(item.created_at)}
        </Typography>
      </Box>
    </Stack>
  );
}

export default function ActivityTimeline({ activities }) {
  const [tab, setTab] = useState("all");
  const items = activities.filter((a) => tab === "all" || (tab === "comments" ? a.is_comment : !a.is_comment));
  return (
    <Box>
      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
        <Tab value="all" label="All" />
        <Tab value="actions" label="Actions" />
        <Tab value="comments" label="Comments" />
      </Tabs>
      {items.length === 0 ? (
        <Typography color="text.secondary" variant="body2">
          {tab === "comments" ? "No comments yet." : "No activity yet."}
        </Typography>
      ) : (
        <Stack spacing={2.5} component="ol" sx={{ p: 0, m: 0 }} aria-label="Activity">
          {items.map((item) => (
            <ActivityItem key={item.id} item={item} />
          ))}
        </Stack>
      )}
    </Box>
  );
}
