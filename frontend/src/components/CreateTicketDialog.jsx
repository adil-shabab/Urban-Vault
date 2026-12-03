import { faBuilding, faCheck, faCircleExclamation, faRoute, faStar, faXmark } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  Alert,
  Box,
  Button,
  ButtonBase,
  Dialog,
  DialogActions,
  DialogContent,
  IconButton,
  InputAdornment,
  MenuItem,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { alpha, useTheme } from "@mui/material/styles";
import { useState } from "react";
import { useCreateTicket, useQuickIssues } from "../api/hooks";
import { useAuth } from "../auth/AuthContext";
import { departmentIcon, issueIcon } from "../icons";
import { tokens } from "../theme";

function Section({ title, hint, error, children, id }) {
  return (
    <Box component="section" aria-labelledby={id}>
      <Typography id={id} variant="subtitle1" component="h3" sx={{ fontWeight: 750 }}>
        {title}
      </Typography>
      {hint && (
        <Typography variant="body2" color="text.secondary" mb={1.25}>
          {hint}
        </Typography>
      )}
      {!hint && <Box mb={1.25} />}
      {children}
      {error && (
        <Typography role="alert" variant="body2" color="error" mt={1} sx={{ display: "flex", gap: 0.75, alignItems: "center" }}>
          <FontAwesomeIcon icon={faCircleExclamation} /> {error}
        </Typography>
      )}
    </Box>
  );
}

function IssueTile({ issue, selected, disabled, onToggle }) {
  return (
    <ButtonBase
      onClick={() => onToggle(issue)}
      disabled={disabled}
      aria-pressed={selected}
      title={disabled ? "Issues from another team need their own ticket" : undefined}
      sx={{
        position: "relative",
        p: 1.25,
        gap: 1.25,
        justifyContent: "flex-start",
        textAlign: "left",
        borderRadius: "12px",
        border: "1.5px solid",
        borderColor: selected ? "primary.main" : "divider",
        bgcolor: selected ? alpha(tokens.ink, 0.05) : "#fff",
        opacity: disabled ? 0.4 : 1,
        transition: "border-color .15s, background-color .15s",
        "&:hover": { borderColor: disabled ? "divider" : "primary.light" },
      }}
    >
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
        <FontAwesomeIcon icon={selected ? faCheck : issueIcon(issue.name)} />
      </Box>
      <Typography variant="body2" fontWeight={650} lineHeight={1.3}>
        {issue.name}
      </Typography>
    </ButtonBase>
  );
}

/** Floors as lift buttons. */
function LiftButton({ label, selected, onClick }) {
  return (
    <ButtonBase
      onClick={onClick}
      aria-pressed={selected}
      aria-label={`Floor ${label}`}
      sx={{
        width: 58,
        height: 58,
        borderRadius: "50%",
        fontWeight: 800,
        fontSize: 16,
        border: "2px solid",
        borderColor: selected ? tokens.accent : "divider",
        bgcolor: selected ? tokens.ink : "#fff",
        color: selected ? tokens.accent : tokens.ink,
        boxShadow: selected ? `0 0 0 4px ${alpha(tokens.accent, 0.25)}` : "inset 0 -2px 0 rgba(23,34,59,.08)",
        transition: "all .15s",
      }}
    >
      {label}
    </ButtonBase>
  );
}

export default function CreateTicketDialog({ meta, onClose, onCreated }) {
  const { user } = useAuth();
  const fullScreen = useMediaQuery(useTheme().breakpoints.down("sm"));
  const isFM = user.role === "FACILITY_MANAGER";
  const offices = meta?.offices || [];
  const departments = meta?.departments || [];
  const deptById = Object.fromEntries(departments.map((d) => [d.id, d]));

  const [officeId, setOfficeId] = useState(offices.length === 1 ? offices[0].id : "");
  const [issues, setIssues] = useState([]);
  const [floors, setFloors] = useState([]);
  const [description, setDescription] = useState("");
  const [errors, setErrors] = useState({});
  const create = useCreateTicket();
  const quick = useQuickIssues(officeId);

  const office = offices.find((o) => o.id === officeId);
  const multiFloor = (office?.floors.length || 0) > 1;
  const chosenDept = issues.length ? deptById[issues[0].department] : null;

  const quickIds = new Set((quick.data || []).map((i) => i.id));
  const allIssues = meta?.issue_types || [];
  const groups = [
    quickIds.size > 0 && { key: "quick", title: "Often reported here", icon: faStar, items: allIssues.filter((i) => quickIds.has(i.id)) },
    ...departments.map((d) => ({
      key: d.id,
      title: d.name,
      icon: departmentIcon(d.name),
      items: allIssues.filter((i) => i.department === d.id && !quickIds.has(i.id)),
    })),
  ].filter((g) => g && g.items.length);

  const toggleIssue = (issue) =>
    setIssues((cur) => (cur.some((i) => i.id === issue.id) ? cur.filter((i) => i.id !== issue.id) : [...cur, issue]));
  const toggleFloor = (floor) =>
    setFloors((cur) => (cur.some((f) => f.id === floor.id) ? cur.filter((f) => f.id !== floor.id) : [...cur, floor]));

  const validate = () => {
    const e = {};
    if (!officeId) e.office = "Select a client.";
    if (!issues.length) e.issues = "Select at least one issue.";
    else if (new Set(issues.map((i) => i.department)).size > 1)
      e.issues = "These issues belong to different departments. Please raise separate tickets.";
    if (multiFloor && !floors.length) e.floors = "Select the floor(s) where the issue is.";
    if (isFM && !description.trim()) e.description = "Description is required.";
    return e;
  };

  // Escape / backdrop click must not silently throw away a half-filled form.
  const dirty = issues.length > 0 || floors.length > 0 || description.trim() !== "";
  const dismiss = (_, reason) => {
    if (create.isPending) return;
    if (dirty && (reason === "backdropClick" || reason === "escapeKeyDown")) return;
    onClose();
  };

  const submit = async (event) => {
    event.preventDefault();
    if (create.isPending) return; // guard against double submit
    const clientErrors = validate();
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length) return;
    try {
      const ticket = await create.mutateAsync({
        office: officeId,
        issues: issues.map((i) => i.id),
        floors: floors.map((f) => f.id),
        description: description.trim(),
      });
      onClose();
      onCreated?.(ticket);
    } catch (err) {
      const fields = ["office", "issues", "floors", "description"];
      const fieldErrors = Object.fromEntries(fields.map((f) => [f, err.fieldError?.(f)]).filter(([, v]) => v));
      setErrors(Object.keys(fieldErrors).length ? fieldErrors : { form: err.message });
    }
  };

  return (
    <Dialog open onClose={dismiss} fullWidth maxWidth="md" fullScreen={fullScreen} aria-labelledby="create-title">
      <Box component="form" onSubmit={submit} noValidate sx={{ display: "flex", flexDirection: "column", minHeight: 0, height: "100%" }}>
        <Stack direction="row" justifyContent="space-between" alignItems="flex-start" sx={{ px: 3, pt: 2.5, pb: 1.5 }}>
          <Box>
            <Typography id="create-title" variant="h4" component="h2">
              Raise a ticket
            </Typography>
            <Typography color="text.secondary">Tell us what's wrong and where. We'll send it to the right team.</Typography>
          </Box>
          <IconButton aria-label="Close" onClick={onClose} disabled={create.isPending}>
            <FontAwesomeIcon icon={faXmark} />
          </IconButton>
        </Stack>

        <DialogContent dividers>
          <Stack spacing={3}>
            {errors.form && <Alert severity="error">{errors.form}</Alert>}

            {offices.length > 1 ? (
              <TextField
                select
                required
                label="Client office"
                value={officeId}
                onChange={(e) => {
                  setOfficeId(e.target.value);
                  setFloors([]);
                }}
                error={Boolean(errors.office)}
                helperText={errors.office || "Which client is this for?"}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <FontAwesomeIcon icon={faBuilding} color={tokens.muted} />
                    </InputAdornment>
                  ),
                }}
              >
                {offices.map((o) => (
                  <MenuItem key={o.id} value={o.id}>
                    {o.label}
                  </MenuItem>
                ))}
              </TextField>
            ) : (
              office && (
                <Stack direction="row" spacing={1} alignItems="center" color="text.secondary">
                  <FontAwesomeIcon icon={faBuilding} />
                  <Typography variant="body2">
                    Office <strong>{office.label}</strong>
                    {!multiFloor && office.floors[0] && `, floor ${office.floors[0].label}`}
                  </Typography>
                </Stack>
              )
            )}

            <Section
              id="issues-heading"
              title="What's wrong?"
              hint="Pick one or more. Issues from different teams need separate tickets."
              error={errors.issues}
            >
              <Stack spacing={2}>
                {groups.map((g) => (
                  <Box key={g.key}>
                    <Stack direction="row" spacing={1} alignItems="center" mb={0.75} sx={{ color: g.key === "quick" ? tokens.accent : "text.secondary" }}>
                      <FontAwesomeIcon icon={g.icon} style={{ fontSize: 12 }} />
                      <Typography variant="caption" fontWeight={750} color="text.secondary">
                        {g.title}
                      </Typography>
                    </Stack>
                    <Box sx={{ display: "grid", gap: 1, gridTemplateColumns: { xs: "1fr 1fr", sm: "repeat(3, 1fr)", md: "repeat(4, 1fr)" } }}>
                      {g.items.map((issue) => (
                        <IssueTile
                          key={issue.id}
                          issue={issue}
                          selected={issues.some((i) => i.id === issue.id)}
                          disabled={Boolean(chosenDept) && issue.department !== chosenDept.id}
                          onToggle={toggleIssue}
                        />
                      ))}
                    </Box>
                  </Box>
                ))}
              </Stack>
            </Section>

            {multiFloor && (
              <Section id="floors-heading" title="Which floor?" hint="Your office spans more than one floor. Tap every floor that's affected." error={errors.floors}>
                <Stack direction="row" spacing={1.5} role="group" aria-labelledby="floors-heading">
                  {office.floors.map((f) => (
                    <LiftButton key={f.id} label={f.label} selected={floors.some((x) => x.id === f.id)} onClick={() => toggleFloor(f)} />
                  ))}
                </Stack>
              </Section>
            )}

            <TextField
              label={isFM ? "Describe the problem" : "Anything else we should know? (optional)"}
              required={isFM}
              multiline
              minRows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              error={Boolean(errors.description)}
              helperText={errors.description || `${description.length}/2000`}
              inputProps={{ maxLength: 2000 }}
              placeholder="e.g. The AC near the meeting room is blowing warm air since 10 am."
            />
          </Stack>
        </DialogContent>

        <DialogActions sx={{ px: 3, py: 2, gap: 1, flexWrap: "wrap" }}>
          <Stack direction="row" spacing={1} alignItems="center" sx={{ flex: 1, minWidth: 220, color: "text.secondary" }} aria-live="polite">
            <FontAwesomeIcon icon={faRoute} color={chosenDept ? tokens.accent : undefined} />
            <Typography variant="body2">
              {chosenDept ? (
                <>
                  Goes to the <strong>{chosenDept.name}</strong> team, handled by <strong>{chosenDept.poc.name}</strong>
                </>
              ) : (
                "Pick an issue to see who will handle it"
              )}
            </Typography>
          </Stack>
          <Button onClick={onClose} disabled={create.isPending} color="inherit">
            Cancel
          </Button>
          <Button type="submit" variant="contained" size="large" disabled={create.isPending}>
            {create.isPending ? "Raising ticket…" : "Raise ticket"}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
