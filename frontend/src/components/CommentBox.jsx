import { Alert, Button, Paper, Stack, TextField } from "@mui/material";
import { useState } from "react";
import { useTicketAction } from "../api/hooks";

export default function CommentBox({ ticketId }) {
  const [text, setText] = useState("");
  const action = useTicketAction(ticketId, "comments");
  const submit = (e) => {
    e.preventDefault();
    if (!text.trim() || action.isPending) return;
    action.mutate({ text }, { onSuccess: () => setText("") });
  };
  return (
    <Paper
      component="form"
      onSubmit={submit}
      sx={{ position: "sticky", bottom: 0, p: 1.5, zIndex: 2, boxShadow: "0 -4px 12px rgba(0,0,0,.05)" }}
    >
      {action.error && (
        <Alert severity="error" sx={{ mb: 1 }}>
          {action.error.message}
        </Alert>
      )}
      <Stack direction="row" spacing={1} alignItems="flex-end">
        <TextField
          fullWidth
          size="small"
          multiline
          maxRows={4}
          placeholder="Write a comment…"
          value={text}
          onChange={(e) => setText(e.target.value)}
          inputProps={{ "aria-label": "Write a comment", maxLength: 2000 }}
        />
        <Button type="submit" variant="contained" disabled={!text.trim() || action.isPending}>
          {action.isPending ? "Posting…" : "Post"}
        </Button>
      </Stack>
    </Paper>
  );
}
