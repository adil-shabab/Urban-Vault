import { faArrowRightToBracket, faCircleExclamation, faEye, faEyeSlash, faLock, faUser } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  Alert,
  Avatar,
  Box,
  Button,
  ButtonBase,
  CircularProgress,
  IconButton,
  InputAdornment,
  Skeleton,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { api } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import UVLogo from "../components/UVLogo";
import { ROLE_META } from "../icons";
import { tokens } from "../theme";
import { initials } from "../utils/format";

// Seeded demo password (documented in the README). The switcher still performs a real login.
export const DEMO_PASSWORD = import.meta.env.VITE_DEMO_PASSWORD || "UrbanVault@123";
const ROLE_ORDER = ["CLIENT", "FACILITY_MANAGER", "DEPT_POC", "WORKER"];

const FLOW = [
  ["Report it", "Pick the problem and the floor. That's the whole form."],
  ["We route it", "It goes straight to the team that fixes that kind of issue."],
  ["Track it", "See who has it and every update, as it happens."],
];

function BrandPanel() {
  return (
    <Box
      sx={{
        overflow: "hidden",
        bgcolor: "primary.main",
        color: "#fff",
        px: { xs: 3, md: 6 },
        py: { xs: 3, md: 6 },
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        position: { xs: "relative", md: "sticky" },
        top: 0,
        height: { md: "100vh" },
      }}
    >
      {/* The UV mark, oversized and cropped off the corner - the one bold element. */}
      <Box aria-hidden sx={{ position: "absolute", right: { xs: -90, md: -120 }, bottom: { xs: -80, md: -150 }, opacity: 0.07, color: "#fff" }}>
        <UVLogo height={340} title="" />
      </Box>

      <Stack direction="row" spacing={1.75} alignItems="center" sx={{ position: "relative" }}>
        <UVLogo height={30} />
        <Box sx={{ width: "1px", height: 22, bgcolor: "rgba(255,255,255,.3)" }} />
        <Typography sx={{ fontWeight: 600, fontSize: 16, opacity: 0.85 }}>Helpdesk</Typography>
      </Stack>

      <Box sx={{ position: "relative", maxWidth: 440, my: { xs: 3, md: 0 } }}>
        <Typography variant="h2" component="h1" sx={{ fontSize: { xs: "1.9rem", md: "2.6rem" } }}>
          Something not working in your office?
        </Typography>
        <Typography sx={{ mt: 1.5, opacity: 0.8, fontSize: { md: "1.05rem" } }}>
          Tell us once. The right team picks it up, and you can follow every step.
        </Typography>

        <Stack component="ol" spacing={2.25} sx={{ p: 0, m: 0, mt: 4, listStyle: "none", display: { xs: "none", sm: "flex" } }}>
          {FLOW.map(([title, text], i) => (
            <Stack component="li" key={title} direction="row" spacing={2} alignItems="flex-start">
              <Box
                sx={{
                  width: 30,
                  height: 30,
                  borderRadius: "50%",
                  border: `2px solid ${tokens.accentOnDark}`,
                  color: "#fff",
                  display: "grid",
                  placeItems: "center",
                  fontWeight: 800,
                  fontSize: 13,
                  flexShrink: 0,
                }}
              >
                {i + 1}
              </Box>
              <Box>
                <Typography fontWeight={700}>{title}</Typography>
                <Typography variant="body2" sx={{ opacity: 0.72 }}>
                  {text}
                </Typography>
              </Box>
            </Stack>
          ))}
        </Stack>
      </Box>

      <Typography variant="caption" sx={{ position: "relative", opacity: 0.55, display: { xs: "none", md: "block" } }}>
        Managed offices across Bengaluru
      </Typography>
    </Box>
  );
}

function DemoAccounts({ onPick, pending }) {
  const demo = useQuery({ queryKey: ["demo-accounts"], queryFn: () => api("/auth/demo-accounts/") });
  const [role, setRole] = useState(null);

  if (demo.isPending) return <Skeleton variant="rounded" height={150} />;
  if (demo.isError || !demo.data?.length) return null;

  const people = demo.data.filter((u) => u.role === role);
  return (
    <Box>
      <Typography variant="subtitle1" component="h3" gutterBottom>
        Explore with a demo account
      </Typography>
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr 1fr", sm: "repeat(4, 1fr)" }, gap: 1.25 }}>
        {ROLE_ORDER.map((r) => {
          const meta = ROLE_META[r];
          const active = role === r;
          return (
            <ButtonBase
              key={r}
              onClick={() => setRole(active ? null : r)}
              aria-pressed={active}
              sx={{
                p: 1.5,
                borderRadius: "14px",
                border: "1.5px solid",
                borderColor: active ? "primary.main" : "divider",
                bgcolor: active ? alpha(tokens.ink, 0.04) : "#fff",
                flexDirection: "column",
                alignItems: "flex-start",
                justifyContent: "flex-start", // icons line up even when a label wraps
                textAlign: "left",
                gap: 1,
                transition: "border-color .15s, background-color .15s",
                "&:hover": { borderColor: "primary.light" },
              }}
            >
              <Box
                sx={{
                  width: 34,
                  height: 34,
                  borderRadius: "10px",
                  display: "grid",
                  placeItems: "center",
                  bgcolor: active ? "primary.main" : tokens.accentSoft,
                  color: active ? tokens.accentOnDark : tokens.ink,
                }}
              >
                <FontAwesomeIcon icon={meta.icon} />
              </Box>
              <Typography variant="body2" fontWeight={750}>
                {meta.title}
              </Typography>
            </ButtonBase>
          );
        })}
      </Box>

      {role && (
        <Box sx={{ mt: 1.5, p: 1.5, borderRadius: "14px", bgcolor: alpha(tokens.ink, 0.03) }}>
          <Typography variant="body2" color="text.secondary" mb={1}>
            {ROLE_META[role].blurb} Choose who to sign in as:
          </Typography>
          <Stack spacing={0.75}>
            {people.map((u) => (
              <ButtonBase
                key={u.username}
                disabled={Boolean(pending)}
                onClick={() => onPick(u.username)}
                sx={{
                  justifyContent: "flex-start",
                  gap: 1.5,
                  p: 1,
                  borderRadius: "10px",
                  bgcolor: "#fff",
                  border: "1px solid",
                  borderColor: "divider",
                  "&:hover": { borderColor: "primary.main" },
                }}
              >
                <Avatar sx={{ width: 32, height: 32, fontSize: 13, bgcolor: "primary.main" }}>{initials(u.name)}</Avatar>
                <Box sx={{ textAlign: "left", flex: 1, minWidth: 0 }}>
                  <Typography variant="body2" fontWeight={700} noWrap>
                    {u.name}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" noWrap component="div">
                    {u.department || u.client_office || u.role_label}
                  </Typography>
                </Box>
                {pending === u.username ? (
                  <CircularProgress size={18} />
                ) : (
                  <Box sx={{ color: "text.secondary", pr: 0.5 }}>
                    <FontAwesomeIcon icon={faArrowRightToBracket} />
                  </Box>
                )}
              </ButtonBase>
            ))}
          </Stack>
        </Box>
      )}
    </Box>
  );
}

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ username: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(null);

  const signIn = async (username, password) => {
    setPending(username || "form");
    setError(null);
    try {
      await login(username, password);
      navigate(location.state?.from || "/dashboard", { replace: true });
    } catch (err) {
      setError(err.code === "invalid_credentials" ? "That username and password don't match. Check them and try again." : err.message);
    } finally {
      setPending(null);
    }
  };

  return (
    <Box component="main" sx={{ minHeight: "100vh", display: "grid", gridTemplateColumns: { md: "minmax(380px, 44%) 1fr" } }}>
      <BrandPanel />

      <Box sx={{ display: "grid", placeItems: "center", px: { xs: 2.5, sm: 4 }, py: { xs: 4, md: 6 } }}>
        <Box sx={{ width: "100%", maxWidth: 480 }}>
          <Typography variant="h3" component="h2">
            Sign in
          </Typography>
          <Typography color="text.secondary" mt={0.5} mb={3}>
            Use the account your building team gave you.
          </Typography>

          {error && (
            <Alert severity="error" icon={<FontAwesomeIcon icon={faCircleExclamation} />} sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}

          <Stack
            component="form"
            spacing={2}
            onSubmit={(e) => {
              e.preventDefault();
              signIn(form.username.trim(), form.password);
            }}
          >
            <TextField
              label="Username"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              autoComplete="username"
              required
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <FontAwesomeIcon icon={faUser} color={tokens.muted} />
                  </InputAdornment>
                ),
              }}
            />
            <TextField
              label="Password"
              type={showPassword ? "text" : "password"}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              autoComplete="current-password"
              required
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <FontAwesomeIcon icon={faLock} color={tokens.muted} />
                  </InputAdornment>
                ),
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      edge="end"
                      size="small"
                    >
                      <FontAwesomeIcon icon={showPassword ? faEyeSlash : faEye} />
                    </IconButton>
                  </InputAdornment>
                ),
              }}
            />
            <Button type="submit" variant="contained" size="large" disabled={Boolean(pending)}>
              {pending === "form" || pending === form.username.trim() ? "Signing in…" : "Sign in"}
            </Button>
          </Stack>

          <Box sx={{ my: 3.5, borderTop: "1px solid", borderColor: "divider" }} />
          <DemoAccounts onPick={(username) => signIn(username, DEMO_PASSWORD)} pending={pending} />
        </Box>
      </Box>
    </Box>
  );
}
