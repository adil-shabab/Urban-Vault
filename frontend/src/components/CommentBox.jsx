import { faPaperPlane } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { Alert, Avatar, Box, Button, Paper, Stack, TextField, Typography } from "@mui/material";
import { useState } from "react";
import { useTicketAction } from "../api/hooks";
import { useAuth } from "../auth/AuthContext";
import { initials } from "../utils/format";

export default function CommentBox({ ticketId }) {
  const { user } = useAuth();
  const [text, setText] = useState("");
  const action = useTicketAction(ticketId, "comments");
  const post = () => {
    if (!text.trim() || action.isPending) return;
    action.mutate({ text }, { onSuccess: () => setText("") });
  };
  return (
    <Paper
      variant="outlined"
      component="form"
      onSubmit={(e) => (e.preventDefault(), post())}
      sx={{ position: "sticky", bottom: 12, p: 1.25, zIndex: 2, boxShadow: "0 8px 24px rgba(23,34,59,.10)" }}
    >
      {action.error && (
        <Alert severity="error" sx={{ mb: 1 }}>
          Your comment wasn't posted. {action.error.message}
        </Alert>
      )}
      <Stack direction="row" spacing={1.25} alignItems="flex-end">
        <Avatar sx={{ width: 34, height: 34, fontSize: 13, bgcolor: "primary.main", display: { xs: "none", sm: "flex" } }}>
          {initials(user.name)}
        </Avatar>
        <Box sx={{ flex: 1 }}>
          <TextField
            fullWidth
            size="small"
            multiline
            maxRows={5}
            placeholder="Write a comment…"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => (e.metaKey || e.ctrlKey) && e.key === "Enter" && post()}
            inputProps={{ "aria-label": "Write a comment", maxLength: 2000 }}
          />
          <Typography variant="caption" color="text.secondary" sx={{ display: { xs: "none", sm: "block" }, mt: 0.25, ml: 0.5 }}>
            Ctrl/⌘ + Enter to post. Everyone on this ticket can see comments.
          </Typography>
        </Box>
        <Button
          type="submit"
          variant="contained"
          disabled={!text.trim() || action.isPending}
          endIcon={<FontAwesomeIcon icon={faPaperPlane} />}
          sx={{ mb: { sm: 2.75 } }}
        >
          {action.isPending ? "Posting…" : "Post"}
        </Button>
      </Stack>
    </Paper>
  );
}
