import { Alert, Box, Button, Chip, Divider, Paper, Stack, TextField, Typography } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { api } from "../api/client";
import { useAuth } from "../auth/AuthContext";

// Seeded demo password (documented in the README). The switcher still performs a real login.
export const DEMO_PASSWORD = import.meta.env.VITE_DEMO_PASSWORD || "UrbanVault@123";

const ROLE_ORDER = ["CLIENT", "FACILITY_MANAGER", "DEPT_POC", "WORKER"];
const ROLE_TITLES = {
  CLIENT: "Client POC",
  FACILITY_MANAGER: "Facility Manager",
  DEPT_POC: "Department POC",
  WORKER: "Worker / Technician",
};

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ username: "", password: "" });
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(null);
  const demo = useQuery({ queryKey: ["demo-accounts"], queryFn: () => api("/auth/demo-accounts/") });

  const signIn = async (username, password) => {
    setPending(username);
    setError(null);
    try {
      await login(username, password);
      navigate(location.state?.from || "/tickets", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(null);
    }
  };

  const grouped = ROLE_ORDER.map((role) => ({ role, users: (demo.data || []).filter((u) => u.role === role) })).filter(
    (group) => group.users.length,
  );

  return (
    <Box sx={{ minHeight: "100vh", display: "grid", placeItems: "center", bgcolor: "background.default", p: 2 }}>
      <Paper sx={{ p: { xs: 3, sm: 4 }, width: "100%", maxWidth: 560 }}>
        <Typography variant="h5" fontWeight={700}>
          Urban Vault Helpdesk
        </Typography>
        <Typography color="text.secondary" mb={3}>
          Sign in to raise and track facility tickets.
        </Typography>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        <Box
          component="form"
          onSubmit={(e) => {
            e.preventDefault();
            signIn(form.username, form.password);
          }}
        >
          <Stack spacing={2}>
            <TextField
              label="Username"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              autoComplete="username"
              required
            />
            <TextField
              label="Password"
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              autoComplete="current-password"
              required
            />
            <Button type="submit" variant="contained" size="large" disabled={Boolean(pending)}>
              {pending === form.username ? "Signing in…" : "Sign in"}
            </Button>
          </Stack>
        </Box>

        {grouped.length > 0 && (
          <>
            <Divider sx={{ my: 3 }}>or log in as a demo account</Divider>
            <Stack spacing={2}>
              {grouped.map(({ role, users }) => (
                <Box key={role}>
                  <Typography variant="overline" color="text.secondary">
                    {ROLE_TITLES[role]}
                  </Typography>
                  <Stack direction="row" flexWrap="wrap" gap={1}>
                    {users.map((u) => (
                      <Chip
                        key={u.username}
                        clickable
                        disabled={Boolean(pending)}
                        onClick={() => signIn(u.username, DEMO_PASSWORD)}
                        label={`${u.name} · ${u.department || u.client_office || u.role_label}`}
                        variant="outlined"
                        color="primary"
                      />
                    ))}
                  </Stack>
                </Box>
              ))}
            </Stack>
          </>
        )}
      </Paper>
    </Box>
  );
}
