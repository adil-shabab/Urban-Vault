import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  FormControl,
  FormControlLabel,
  FormLabel,
  MenuItem,
  Paper,
  Radio,
  RadioGroup,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useState } from "react";
import { useAssignableWorkers, useTicketAction } from "../api/hooks";

const OUTCOMES = [
  ["FULLY_RESOLVED", "Mark Fully Resolved", "No further action needed."],
  ["PARTIALLY_RESOLVED", "Mark Partially Resolved", "My part is done, but another department/worker is involved."],
  ["SUGGEST_CHANGE", "Suggest Department/Worker Change", "This is outside my scope."],
];

function ErrorAlert({ error }) {
  if (!error) return null;
  return (
    <Alert severity={error.code === "invalid_transition" ? "warning" : "error"}>
      {error.fieldError?.("worker") ||
        error.fieldError?.("department") ||
        error.fieldError?.("note") ||
        error.fieldError?.("comment") ||
        error.message}
    </Alert>
  );
}

function AssignWorkerForm({ ticket, onDone }) {
  const workers = useAssignableWorkers(ticket.id, true);
  const action = useTicketAction(ticket.id, "assign-worker");
  const [worker, setWorker] = useState("");
  return (
    <Stack spacing={1.5} component="form" onSubmit={(e) => (e.preventDefault(), action.mutate({ worker }, { onSuccess: onDone }))}>
      <TextField
        select
        size="small"
        label="Select worker"
        value={worker}
        onChange={(e) => setWorker(e.target.value)}
        helperText={workers.data?.length === 0 ? "No technicians in this department." : " "}
      >
        {(workers.data || []).map((w) => (
          <MenuItem key={w.id} value={w.id}>
            {w.name} — {w.role_label}
          </MenuItem>
        ))}
      </TextField>
      <ErrorAlert error={action.error} />
      <Stack direction="row" spacing={1} justifyContent="flex-end">
        <Button onClick={onDone}>Cancel</Button>
        <Button type="submit" variant="contained" disabled={!worker || action.isPending}>
          {action.isPending ? "Assigning…" : "OK"}
        </Button>
      </Stack>
    </Stack>
  );
}

function ChangeDepartmentForm({ ticket, departments, onDone, onForwarded }) {
  const action = useTicketAction(ticket.id, "change-department");
  const [department, setDepartment] = useState("");
  const [note, setNote] = useState("");
  const submit = (e) => {
    e.preventDefault();
    action.mutate({ department, note }, { onSuccess: (data) => (data?.forwarded ? onForwarded() : onDone()) });
  };
  return (
    <Stack spacing={1.5} component="form" onSubmit={submit}>
      <TextField select size="small" label="Select department" value={department} onChange={(e) => setDepartment(e.target.value)}>
        {departments
          .filter((d) => d.id !== ticket.department.id)
          .map((d) => (
            <MenuItem key={d.id} value={d.id}>
              {d.name} (POC: {d.poc.name})
            </MenuItem>
          ))}
      </TextField>
      <TextField
        size="small"
        label="Forwarding note"
        required
        multiline
        minRows={2}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        helperText="Explain why you are forwarding this ticket."
      />
      <ErrorAlert error={action.error} />
      <Stack direction="row" spacing={1} justifyContent="flex-end">
        <Button onClick={onDone}>Cancel</Button>
        <Button type="submit" variant="contained" disabled={!department || !note.trim() || action.isPending}>
          {action.isPending ? "Forwarding…" : "OK"}
        </Button>
      </Stack>
    </Stack>
  );
}

function AssessmentForm({ ticket, onDone }) {
  const action = useTicketAction(ticket.id, "assessment");
  const [outcome, setOutcome] = useState("");
  const [comment, setComment] = useState("");
  return (
    <Stack spacing={1.5} component="form" onSubmit={(e) => (e.preventDefault(), action.mutate({ outcome, comment }, { onSuccess: onDone }))}>
      <FormControl>
        <FormLabel>Outcome</FormLabel>
        <RadioGroup value={outcome} onChange={(e) => setOutcome(e.target.value)}>
          {OUTCOMES.map(([value, label, hint]) => (
            <FormControlLabel
              key={value}
              value={value}
              control={<Radio size="small" />}
              label={
                <span>
                  {label}{" "}
                  <Typography component="span" variant="caption" color="text.secondary">
                    — {hint}
                  </Typography>
                </span>
              }
            />
          ))}
        </RadioGroup>
      </FormControl>
      <TextField
        size="small"
        label="Comment"
        required
        multiline
        minRows={2}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
      />
      <ErrorAlert error={action.error} />
      <Stack direction="row" spacing={1} justifyContent="flex-end">
        <Button onClick={onDone}>Cancel</Button>
        <Button type="submit" variant="contained" disabled={!outcome || !comment.trim() || action.isPending}>
          {action.isPending ? "Submitting…" : "Submit"}
        </Button>
      </Stack>
    </Stack>
  );
}

function ResolveButton({ ticket }) {
  const action = useTicketAction(ticket.id, "resolve");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outlined" color="success" onClick={() => setOpen(true)}>
        Mark Resolved
      </Button>
      <Dialog open={open} onClose={() => !action.isPending && setOpen(false)}>
        <DialogTitle>Mark ticket as resolved?</DialogTitle>
        <DialogContent>
          <DialogContentText>The ticket moves to Closed Tickets and no further actions can be taken on it.</DialogContentText>
          <ErrorAlert error={action.error} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)} disabled={action.isPending}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color="success"
            disabled={action.isPending}
            onClick={() => action.mutate(undefined, { onSuccess: () => setOpen(false) })}
          >
            {action.isPending ? "Resolving…" : "Mark Resolved"}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

/** CTA panel. Renders only what the backend says this user may do right now. */
export default function TicketActions({ ticket, departments = [], onForwarded }) {
  const [open, setOpen] = useState(null);
  const can = (a) => ticket.allowed_actions.includes(a);
  const close = () => setOpen(null);
  const ctas = [
    can("assign_worker") && ["assign", "Assign Worker"],
    can("change_department") && ["department", "Change Department"],
    can("submit_assessment") && ["assessment", "Submit Assessment"],
  ].filter(Boolean);

  if (!ctas.length && !can("resolve")) return null;

  return (
    <Paper variant="outlined" sx={{ p: 2, bgcolor: "#fbfcfd" }} aria-label="Ticket actions">
      {ticket.action_required && (
        <Typography variant="body2" color="error.main" fontWeight={600} mb={1}>
          {can("submit_assessment")
            ? "You have been assigned this ticket. Take action."
            : "A new ticket has been assigned to you. Review it and take the next action."}
        </Typography>
      )}
      {open === null ? (
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          {ctas.map(([key, label]) => (
            <Button key={key} variant="contained" onClick={() => setOpen(key)}>
              {label}
            </Button>
          ))}
          {can("resolve") && <ResolveButton ticket={ticket} />}
        </Stack>
      ) : open === "assign" ? (
        <AssignWorkerForm ticket={ticket} onDone={close} />
      ) : open === "department" ? (
        <ChangeDepartmentForm ticket={ticket} departments={departments} onDone={close} onForwarded={onForwarded} />
      ) : (
        <AssessmentForm ticket={ticket} onDone={close} />
      )}
    </Paper>
  );
}
