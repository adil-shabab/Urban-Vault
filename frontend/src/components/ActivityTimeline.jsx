import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { Box, Stack, Tab, Tabs, Tooltip, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { useState } from "react";
import { ACTIVITY_ICONS } from "../icons";
import { tokens } from "../theme";
import { formatDateTime, timeAgo } from "../utils/format";

const VERBS = {
  CREATED: "raised the ticket",
  AUTO_ASSIGNED: "routed it to the department head",
  WORKER_ASSIGNED: "assigned a technician",
  DEPARTMENT_CHANGED: "forwarded it to another team",
  STATUS_CHANGED: "submitted an assessment",
  RESOLVED: "marked it resolved",
  COMMENTED: "commented",
};

function Change({ from, to }) {
  if (!from && !to) return null;
  return (
    <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap mt={0.5}>
      <Box component="span" sx={{ px: 1, py: 0.2, borderRadius: "6px", bgcolor: tokens.concrete, fontSize: 13, textDecoration: "line-through", color: "text.secondary" }}>
        {from || "None"}
      </Box>
      <Box component="span" aria-hidden sx={{ color: "text.secondary" }}>
        to
      </Box>
      <Box component="span" sx={{ px: 1, py: 0.2, borderRadius: "6px", bgcolor: alpha(tokens.ink, 0.07), fontSize: 13, fontWeight: 700 }}>
        {to}
      </Box>
    </Stack>
  );
}

function ActivityItem({ item, last }) {
  const name = item.actor ? item.actor.name : "System";
  const isComment = item.is_comment;
  return (
    <Stack direction="row" spacing={1.75} component="li" sx={{ listStyle: "none", position: "relative", pb: last ? 0 : 2.5 }}>
      {!last && <Box aria-hidden sx={{ position: "absolute", left: 17, top: 38, bottom: 0, width: 2, bgcolor: tokens.line }} />}
      <Box
        aria-hidden
        sx={{
          width: 36,
          height: 36,
          borderRadius: "50%",
          flexShrink: 0,
          display: "grid",
          placeItems: "center",
          fontSize: 14,
          bgcolor: isComment ? tokens.brassSoft : item.actor ? tokens.ink : tokens.concrete,
          color: isComment ? tokens.ink : item.actor ? tokens.brass : tokens.muted,
          border: item.actor ? "none" : `2px dashed ${tokens.line}`,
        }}
      >
        <FontAwesomeIcon icon={ACTIVITY_ICONS[item.action]} />
      </Box>
      <Box sx={{ minWidth: 0, flex: 1, pt: 0.5 }}>
        <Typography variant="body2">
          <strong>{name}</strong>
          {item.actor?.role_label && (
            <Box component="span" sx={{ color: "text.secondary" }}>
              {" "}
              ({item.actor.role_label})
            </Box>
          )}{" "}
          {!isComment && VERBS[item.action]}
          <Tooltip title={formatDateTime(item.created_at)}>
            <Box component="span" sx={{ color: "text.secondary", ml: 1, fontSize: 12.5, whiteSpace: "nowrap" }}>
              {timeAgo(item.created_at)}
            </Box>
          </Tooltip>
        </Typography>
        <Change from={item.from_value} to={item.to_value} />
        {item.comment && (
          <Box
            sx={{
              mt: 1,
              px: 1.5,
              py: 1.1,
              bgcolor: isComment ? "#fff" : tokens.concrete,
              border: isComment ? `1px solid ${tokens.line}` : "none",
              borderRadius: "4px 14px 14px 14px",
              maxWidth: 620,
            }}
          >
            <Typography variant="body2" sx={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
              {item.comment}
            </Typography>
          </Box>
        )}
      </Box>
    </Stack>
  );
}

export default function ActivityTimeline({ activities }) {
  const [tab, setTab] = useState("all");
  const comments = activities.filter((a) => a.is_comment).length;
  const items = activities.filter((a) => tab === "all" || (tab === "comments" ? a.is_comment : !a.is_comment));
  return (
    <Box>
      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2.5, borderBottom: 1, borderColor: "divider" }}>
        <Tab value="all" label="All" />
        <Tab value="actions" label="Actions" />
        <Tab value="comments" label={comments ? `Comments (${comments})` : "Comments"} />
      </Tabs>
      {items.length === 0 ? (
        <Typography color="text.secondary" variant="body2">
          {tab === "comments" ? "No comments yet. Use the box below to add one." : "No activity yet."}
        </Typography>
      ) : (
        <Box component="ol" sx={{ p: 0, m: 0 }} aria-label="Activity">
          {items.map((item, i) => (
            <ActivityItem key={item.id} item={item} last={i === items.length - 1} />
          ))}
        </Box>
      )}
    </Box>
  );
}
