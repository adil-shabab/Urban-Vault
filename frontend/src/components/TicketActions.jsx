import {
  faArrowRightArrowLeft,
  faBell,
  faCircleCheck,
  faCircleHalfStroke,
  faClipboardCheck,
  faHourglassHalf,
  faShareFromSquare,
  faUserPlus,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  Alert,
  Avatar,
  Box,
  Button,
  ButtonBase,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Paper,
  Skeleton,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import { useState } from "react";
import { useAssignableWorkers, useTicketAction } from "../api/hooks";
import { departmentIcon } from "../icons";
import { tokens } from "../theme";
import { initials } from "../utils/format";

const OUTCOMES = [
  ["FULLY_RESOLVED", "Fully resolved", "Fixed. Nothing more to do.", faCircleCheck],
  ["PARTIALLY_RESOLVED", "Partly resolved", "My part is done, but another team is needed.", faCircleHalfStroke],
  ["SUGGEST_CHANGE", "Needs another team or technician", "This is outside my scope.", faArrowRightArrowLeft],
];

function ErrorAlert({ error }) {
  if (!error) return null;
  const message =
    ["worker", "department", "note", "comment"].map((f) => error.fieldError?.(f)).find(Boolean) || error.message;
  return (
    <Alert severity={error.code === "invalid_transition" ? "warning" : "error"}>
      {error.code === "invalid_transition" ? `${message} Refresh to see the latest status.` : message}
    </Alert>
  );
}

/** A selectable card used as a radio option. */
function ChoiceCard({ selected, onClick, lead, title, subtitle }) {
  return (
    <ButtonBase
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      sx={{
        width: "100%",
        justifyContent: "flex-start",
        textAlign: "left",
        gap: 1.5,
        p: 1.25,
        borderRadius: "12px",
        border: "1.5px solid",
        borderColor: selected ? "primary.main" : "divider",
        bgcolor: selected ? alpha(tokens.ink, 0.05) : "#fff",
        "&:hover": { borderColor: "primary.light" },
      }}
    >
      {lead}
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="body2" fontWeight={750}>
          {title}
        </Typography>
        {subtitle && (
          <Typography variant="caption" color="text.secondary" component="div">
            {subtitle}
          </Typography>
        )}
      </Box>
    </ButtonBase>
  );
}

const IconLead = ({ icon, selected }) => (
  <Box
    sx={{
      width: 34,
      height: 34,
      borderRadius: "10px",
      display: "grid",
      placeItems: "center",
      flexShrink: 0,
      bgcolor: selected ? "primary.main" : tokens.concrete,
      color: selected ? tokens.accent : tokens.ink,
    }}
  >
    <FontAwesomeIcon icon={icon} />
  </Box>
);

function FormFooter({ onCancel, pending, disabled, label, pendingLabel }) {
  return (
    <Stack direction="row" spacing={1} justifyContent="flex-end">
      <Button onClick={onCancel} color="inherit" disabled={pending}>
        Cancel
      </Button>
      <Button type="submit" variant="contained" disabled={disabled || pending}>
        {pending ? pendingLabel : label}
      </Button>
    </Stack>
  );
}

function AssignWorkerForm({ ticket, onDone, onCancel }) {
  const workers = useAssignableWorkers(ticket.id, true);
  const action = useTicketAction(ticket.id, "assign-worker");
  const [worker, setWorker] = useState(null);
  const submit = (e) => {
    e.preventDefault();
    action.mutate({ worker: worker.id }, { onSuccess: () => onDone(`Assigned to ${worker.name}`) });
  };
  return (
    <Stack spacing={1.5} component="form" onSubmit={submit}>
      <Typography variant="subtitle2" component="h3" fontWeight={750} id="pick-technician">
        Who should take this?
      </Typography>
      <Stack spacing={1} role="radiogroup" aria-labelledby="pick-technician">
        {workers.isPending && <Skeleton variant="rounded" height={56} />}
        {workers.data?.length === 0 && (
          <Typography variant="body2" color="text.secondary">
            There are no technicians in this team yet.
          </Typography>
        )}
        {(workers.data || []).map((w) => (
          <ChoiceCard
            key={w.id}
            selected={worker?.id === w.id}
            onClick={() => setWorker(w)}
            lead={<Avatar sx={{ width: 34, height: 34, fontSize: 13, bgcolor: "primary.main" }}>{initials(w.name)}</Avatar>}
            title={w.name}
            subtitle={w.role_label}
          />
        ))}
      </Stack>
      <ErrorAlert error={action.error} />
      <FormFooter onCancel={onCancel} pending={action.isPending} disabled={!worker} label="Assign technician" pendingLabel="Assigning…" />
    </Stack>
  );
}

function ForwardForm({ ticket, departments, onDone, onCancel, onForwarded }) {
  const action = useTicketAction(ticket.id, "change-department");
  const [department, setDepartment] = useState(null);
  const [note, setNote] = useState("");
  const submit = (e) => {
    e.preventDefault();
    action.mutate(
      { department: department.id, note },
      { onSuccess: (data) => (data?.forwarded ? onForwarded(`Forwarded to ${department.name}`) : onDone(`Forwarded to ${department.name}`)) },
    );
  };
  return (
    <Stack spacing={1.5} component="form" onSubmit={submit}>
      <Typography variant="subtitle2" component="h3" fontWeight={750} id="pick-team">
        Which team should handle it?
      </Typography>
      <Stack spacing={1} role="radiogroup" aria-labelledby="pick-team">
        {departments
          .filter((d) => d.id !== ticket.department.id)
          .map((d) => (
            <ChoiceCard
              key={d.id}
              selected={department?.id === d.id}
              onClick={() => setDepartment(d)}
              lead={<IconLead icon={departmentIcon(d.name)} selected={department?.id === d.id} />}
              title={d.name}
              subtitle={`Handled by ${d.poc.name}`}
            />
          ))}
      </Stack>
      <TextField
        size="small"
        label="Why are you forwarding it?"
        required
        multiline
        minRows={2}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        helperText="The other team sees this note first."
      />
      <ErrorAlert error={action.error} />
      <FormFooter onCancel={onCancel} pending={action.isPending} disabled={!department || !note.trim()} label="Forward ticket" pendingLabel="Forwarding…" />
    </Stack>
  );
}

function AssessmentForm({ ticket, onDone, onCancel }) {
  const action = useTicketAction(ticket.id, "assessment");
  const [outcome, setOutcome] = useState("");
  const [comment, setComment] = useState("");
  const submit = (e) => {
    e.preventDefault();
    action.mutate({ outcome, comment }, { onSuccess: () => onDone("Assessment submitted") });
  };
  return (
    <Stack spacing={1.5} component="form" onSubmit={submit}>
      <Typography variant="subtitle2" component="h3" fontWeight={750} id="pick-outcome">
        How did it go?
      </Typography>
      <Stack spacing={1} role="radiogroup" aria-labelledby="pick-outcome">
        {OUTCOMES.map(([value, title, hint, icon]) => (
          <ChoiceCard
            key={value}
            selected={outcome === value}
            onClick={() => setOutcome(value)}
            lead={<IconLead icon={icon} selected={outcome === value} />}
            title={title}
            subtitle={hint}
          />
        ))}
      </Stack>
      <TextField
        size="small"
        label="What did you find?"
        required
        multiline
        minRows={2}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
      />
      <ErrorAlert error={action.error} />
      <FormFooter
        onCancel={onCancel}
        pending={action.isPending}
        disabled={!outcome || !comment.trim()}
        label="Submit assessment"
        pendingLabel="Submitting…"
      />
    </Stack>
  );
}

function ResolveButton({ ticket, onDone }) {
  const action = useTicketAction(ticket.id, "resolve");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outlined" color="success" startIcon={<FontAwesomeIcon icon={faCircleCheck} />} onClick={() => setOpen(true)}>
        Mark resolved
      </Button>
      <Dialog open={open} onClose={() => !action.isPending && setOpen(false)} maxWidth="xs">
        <DialogTitle>Mark this ticket resolved?</DialogTitle>
        <DialogContent>
          <DialogContentText>It moves to Resolved and the team stops working on it. Do this once the problem is fixed.</DialogContentText>
          <Box mt={1}>
            <ErrorAlert error={action.error} />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)} disabled={action.isPending} color="inherit">
            Keep open
          </Button>
          <Button
            variant="contained"
            color="success"
            disabled={action.isPending}
            onClick={() => action.mutate(undefined, { onSuccess: () => (setOpen(false), onDone("Ticket marked resolved")) })}
          >
            {action.isPending ? "Resolving…" : "Mark resolved"}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

function waitingText(ticket) {
  const poc = ticket.department_poc?.name || "the department head";
  const worker = ticket.assigned_worker?.name || "The technician";
  return {
    PENDING_ASSIGNMENT: `Waiting for ${poc} to assign a technician.`,
    PENDING_ASSESSMENT: `${worker} is checking the issue.`,
    PENDING_POC_REVIEW: `Waiting for ${poc} to review the technician's report.`,
    RESOLVED: "This ticket is resolved. Nothing more to do.",
  }[ticket.status];
}

/** The "next step" panel. Renders only what the backend says this user may do right now. */
export default function TicketActions({ ticket, departments = [], onForwarded = () => {}, onNotify = () => {} }) {
  const [open, setOpen] = useState(null);
  const can = (a) => ticket.allowed_actions.includes(a);
  const close = () => setOpen(null);
  const done = (message) => (close(), onNotify(message));

  const ctas = [
    can("assign_worker") && ["assign", "Assign technician", faUserPlus],
    can("change_department") && ["forward", "Forward to another team", faShareFromSquare],
    can("submit_assessment") && ["assessment", "Submit assessment", faClipboardCheck],
  ].filter(Boolean);
  const yourTurn = ctas.length > 0;

  return (
    <Paper
      aria-label="Next step"
      sx={{
        overflow: "hidden",
        borderRadius: "20px",
        boxShadow: yourTurn ? `inset 0 0 0 1.5px ${tokens.accent}` : "0 1px 2px rgba(16,24,40,.04)",
      }}
    >
      <Stack direction="row" spacing={1.25} alignItems="center" sx={{ px: { xs: 2, md: 3 }, py: 1.5, bgcolor: yourTurn ? tokens.accentSoft : tokens.concrete }}>
        <FontAwesomeIcon icon={yourTurn ? faBell : faHourglassHalf} color={yourTurn ? tokens.accent : tokens.muted} />
        <Typography variant="subtitle2" component="h2" fontWeight={800}>
          {yourTurn ? "Your next step" : "Where this stands"}
        </Typography>
      </Stack>

      <Box sx={{ p: { xs: 2, md: 3 } }}>
        {open === null && (
          <Stack spacing={1.5}>
            <Typography variant="body2" color="text.secondary">
              {can("assign_worker")
                ? "Pick a technician from your team, or forward the ticket if another team should handle it."
                : can("submit_assessment")
                  ? "Check the issue on site, then tell the department head what you found."
                  : waitingText(ticket)}
            </Typography>
            {ctas.map(([key, label, icon], i) => (
              <Button
                key={key}
                fullWidth
                variant={i === 0 ? "contained" : "outlined"}
                startIcon={<FontAwesomeIcon icon={icon} />}
                onClick={() => setOpen(key)}
              >
                {label}
              </Button>
            ))}
            {can("resolve") && (
              <Box>
                <Typography variant="body2" color="text.secondary" mb={1}>
                  Problem fixed already? Close the ticket yourself.
                </Typography>
                <ResolveButton ticket={ticket} onDone={onNotify} />
              </Box>
            )}
          </Stack>
        )}
        {open === "assign" && <AssignWorkerForm ticket={ticket} onDone={done} onCancel={close} />}
        {open === "forward" && (
          <ForwardForm ticket={ticket} departments={departments} onDone={done} onCancel={close} onForwarded={onForwarded} />
        )}
        {open === "assessment" && <AssessmentForm ticket={ticket} onDone={done} onCancel={close} />}
      </Box>
    </Paper>
  );
}
