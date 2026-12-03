import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { useMemo, useState } from "react";
import { useCreateTicket, useQuickIssues } from "../api/hooks";
import { useAuth } from "../auth/AuthContext";

export default function CreateTicketDialog({ meta, onClose, onCreated }) {
  const { user } = useAuth();
  const fullScreen = useMediaQuery(useTheme().breakpoints.down("sm"));
  const isFM = user.role === "FACILITY_MANAGER";
  const offices = meta?.offices || [];
  const departments = Object.fromEntries((meta?.departments || []).map((d) => [d.id, d.name]));

  const [officeId, setOfficeId] = useState(offices.length === 1 ? offices[0].id : "");
  const [issues, setIssues] = useState([]);
  const [floors, setFloors] = useState([]);
  const [description, setDescription] = useState("");
  const [errors, setErrors] = useState({});
  const create = useCreateTicket();
  const quick = useQuickIssues(officeId);

  const office = offices.find((o) => o.id === officeId);
  const multiFloor = (office?.floors.length || 0) > 1;
  const issueTypes = useMemo(
    () => [...(meta?.issue_types || [])].sort((a, b) => departments[a.department].localeCompare(departments[b.department])),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [meta],
  );

  const toggleIssue = (issue) =>
    setIssues((current) => (current.some((i) => i.id === issue.id) ? current.filter((i) => i.id !== issue.id) : [...current, issue]));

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
      setErrors(Object.fromEntries(fields.map((f) => [f, err.fieldError?.(f)]).filter(([, v]) => v)));
      if (!fields.some((f) => err.fieldError?.(f))) setErrors({ form: err.message });
    }
  };

  return (
    <Dialog open onClose={dismiss} fullWidth maxWidth="sm" fullScreen={fullScreen}>
      <Box component="form" onSubmit={submit} noValidate>
        <DialogTitle>Create New Ticket</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2.5}>
            {errors.form && <Alert severity="error">{errors.form}</Alert>}

            {offices.length > 1 ? (
              <TextField
                select
                required
                label="Client"
                value={officeId}
                onChange={(e) => {
                  setOfficeId(e.target.value);
                  setFloors([]);
                }}
                error={Boolean(errors.office)}
                helperText={errors.office}
              >
                {offices.map((o) => (
                  <MenuItem key={o.id} value={o.id}>
                    {o.label}
                  </MenuItem>
                ))}
              </TextField>
            ) : (
              office && (
                <Typography variant="body2" color="text.secondary">
                  Office: <strong>{office.label}</strong>
                </Typography>
              )
            )}

            {quick.data?.length > 0 && (
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Quick issues (tap to add)
                </Typography>
                <Stack direction="row" flexWrap="wrap" gap={1} mt={0.5}>
                  {quick.data.map((issue) => {
                    const selected = issues.some((i) => i.id === issue.id);
                    return (
                      <Chip
                        key={issue.id}
                        label={issue.name}
                        clickable
                        color={selected ? "primary" : "default"}
                        variant={selected ? "filled" : "outlined"}
                        onClick={() => toggleIssue(issue)}
                      />
                    );
                  })}
                </Stack>
              </Box>
            )}

            <Autocomplete
              multiple
              options={issueTypes}
              groupBy={(o) => departments[o.department]}
              getOptionLabel={(o) => o.name}
              isOptionEqualToValue={(a, b) => a.id === b.id}
              value={issues}
              onChange={(_, value) => setIssues(value)}
              renderInput={(params) => (
                <TextField {...params} required label="Issue(s)" error={Boolean(errors.issues)} helperText={errors.issues} />
              )}
            />

            {multiFloor && (
              <Autocomplete
                multiple
                options={office.floors}
                getOptionLabel={(o) => o.label}
                isOptionEqualToValue={(a, b) => a.id === b.id}
                value={floors}
                onChange={(_, value) => setFloors(value)}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    required
                    label="Floor(s)"
                    error={Boolean(errors.floors)}
                    helperText={errors.floors || "Your office has multiple floors - please select where the issue is."}
                  />
                )}
              />
            )}

            <TextField
              label="Description"
              required={isFM}
              multiline
              minRows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              error={Boolean(errors.description)}
              helperText={errors.description || (isFM ? "" : "Optional")}
              inputProps={{ maxLength: 2000 }}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={onClose} disabled={create.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={create.isPending}>
            {create.isPending ? "Submitting…" : "Submit"}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
