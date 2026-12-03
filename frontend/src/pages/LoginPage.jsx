import {
  faArrowRight,
  faCheck,
  faCircleCheck,
  faCircleExclamation,
  faClock,
  faEye,
  faEyeSlash,
  faLock,
  faSnowflake,
  faUser,
} from "@fortawesome/free-solid-svg-icons";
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
import { useEffect, useState } from "react";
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

const FLOW = ["Report it", "We route it", "Track it"];

// The sample ticket on the brand panel walks through the real stages once, so the page shows what the app does.
const DEMO_STEPS = [
  { label: "Raised", note: "Raised by Chaitanya, 2 min ago" },
  { label: "Technician on it", note: "Prakash from Technical is on it" },
  { label: "Resolved", note: "Fixed. Gas refilled, cooling normal" },
];

function LiveTicket() {
  const reduceMotion = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const [step, setStep] = useState(reduceMotion ? 2 : 0);
  useEffect(() => {
    if (reduceMotion) return undefined;
    const timers = [setTimeout(() => setStep(1), 1400), setTimeout(() => setStep(2), 2800)];
    return () => timers.forEach(clearTimeout);
  }, [reduceMotion]);
  const done = step === 2;
  return (
    <Box
      aria-hidden
      sx={{
        bgcolor: "#fff",
        color: tokens.ink,
        borderRadius: "20px",
        p: 2.5,
        maxWidth: 400,
        boxShadow: "0 24px 60px rgba(0,0,0,.45)",
      }}
    >
      <Stack direction="row" spacing={1.5} alignItems="center">
        <Box sx={{ width: 44, height: 44, borderRadius: "12px", bgcolor: tokens.concrete, display: "grid", placeItems: "center", fontSize: 18 }}>
          <FontAwesomeIcon icon={faSnowflake} />
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography fontWeight={700} lineHeight={1.25}>
            AC not cooling
          </Typography>
          <Typography variant="caption" color="text.secondary">
            #TKT-1161, Harness-1317, Floor 2F
          </Typography>
        </Box>
      </Stack>

      <Box sx={{ position: "relative", mt: 2.5, mb: 1, mx: "9px" }}>
        <Box sx={{ height: 3, borderRadius: 2, bgcolor: tokens.line }} />
        <Box sx={{ position: "absolute", left: 0, top: 0, height: 3, borderRadius: 2, bgcolor: tokens.ink, width: `${step * 50}%`, transition: "width .6s ease" }} />
        {DEMO_STEPS.map((st, i) => (
          <Box
            key={st.label}
            sx={{
              position: "absolute",
              top: "50%",
              left: `${i * 50}%`,
              width: 18,
              height: 18,
              ml: "-9px",
              mt: "-9px",
              borderRadius: "50%",
              display: "grid",
              placeItems: "center",
              fontSize: 9,
              color: "#fff",
              bgcolor: i < step || (done && i === 2) ? (done && i === 2 ? tokens.status.RESOLVED : tokens.ink) : "#fff",
              border: "2px solid",
              borderColor: i === step && !done ? tokens.accent : i < step || done ? "transparent" : tokens.line,
              boxShadow: i === step && !done ? `0 0 0 4px ${tokens.accentSoft}` : "none",
              transition: "all .4s ease",
            }}
          >
            {(i < step || (done && i === 2)) && <FontAwesomeIcon icon={faCheck} />}
          </Box>
        ))}
      </Box>
      <Stack direction="row" justifyContent="space-between" sx={{ mt: 2, fontSize: 11.5, fontWeight: 650, color: "text.secondary" }}>
        {DEMO_STEPS.map((st, i) => (
          <Box key={st.label} component="span" sx={{ color: i === step ? tokens.ink : undefined, transition: "color .3s" }}>
            {st.label}
          </Box>
        ))}
      </Stack>

      <Stack
        direction="row"
        spacing={1}
        alignItems="center"
        sx={{ mt: 2, p: 1.25, borderRadius: "12px", bgcolor: done ? alpha(tokens.status.RESOLVED, 0.08) : tokens.concrete, transition: "background-color .4s" }}
      >
        <Box sx={{ color: done ? tokens.statusText.RESOLVED : tokens.accent, width: 16, textAlign: "center" }}>
          <FontAwesomeIcon icon={done ? faCircleCheck : faClock} />
        </Box>
        <Typography variant="body2" fontWeight={600} sx={{ color: done ? tokens.statusText.RESOLVED : tokens.ink }}>
          {DEMO_STEPS[step].note}
        </Typography>
      </Stack>
    </Box>
  );
}

function BrandPanel() {
  return (
    <Box
      sx={{
        overflow: "hidden",
        bgcolor: tokens.ink,
        color: "#fff",
        px: { xs: 2.5, sm: 4, md: 6 },
        py: { xs: 3, md: 5 },
        display: "flex",
        flexDirection: "column",
        gap: { xs: 2.5, md: 0 },
        justifyContent: "space-between",
        position: { xs: "relative", md: "sticky" },
        top: 0,
        height: { md: "100vh" },
      }}
    >
      <Stack direction="row" spacing={1.75} alignItems="center" sx={{ position: "relative" }}>
        <UVLogo height={28} />
        <Box sx={{ width: "1px", height: 20, bgcolor: "rgba(255,255,255,.3)" }} />
        <Typography sx={{ fontWeight: 600, fontSize: 15, opacity: 0.85 }}>Helpdesk</Typography>
      </Stack>

      <Box sx={{ position: "relative" }}>
        <Typography variant="h2" component="h1" sx={{ fontSize: { xs: "1.75rem", md: "2.6rem" }, maxWidth: 460 }}>
          Something not working in your office?
        </Typography>
        <Typography sx={{ mt: 1.5, color: "rgba(255,255,255,.75)", fontSize: { md: "1.05rem" }, maxWidth: 420 }}>
          Tell us once. The right team picks it up, and you can follow every step.
        </Typography>
        <Box sx={{ mt: 5, display: { xs: "none", md: "block" } }}>
          <LiveTicket />
        </Box>
      </Box>

      <Stack
        component="ol"
        direction="row"
        spacing={3}
        sx={{ position: "relative", p: 0, m: 0, listStyle: "none", display: { xs: "none", md: "flex" }, fontSize: 14, color: "rgba(255,255,255,.8)" }}
      >
        {FLOW.map((title, i) => (
          <Stack component="li" key={title} direction="row" spacing={1} alignItems="center">
            <Box
              sx={{
                width: 24,
                height: 24,
                borderRadius: "50%",
                border: `1.5px solid ${tokens.accentOnDark}`,
                color: "#fff",
                display: "grid",
                placeItems: "center",
                fontWeight: 700,
                fontSize: 12,
              }}
            >
              {i + 1}
            </Box>
            <span>{title}</span>
          </Stack>
        ))}
      </Stack>
    </Box>
  );
}

function DemoAccounts({ onPick, pending }) {
  const demo = useQuery({ queryKey: ["demo-accounts"], queryFn: () => api("/auth/demo-accounts/") });
  const [role, setRole] = useState(null);

  if (demo.isPending) return <Skeleton variant="rounded" height={120} sx={{ borderRadius: "16px" }} />;
  if (demo.isError || !demo.data?.length) return null;
  const people = demo.data.filter((u) => u.role === role);

  return (
    <Box>
      <Stack direction="row" alignItems="center" spacing={1.5} sx={{ mb: 2, color: "text.secondary" }}>
        <Box sx={{ flex: 1, height: "1px", bgcolor: "divider" }} />
        <Typography variant="body2" component="h3" sx={{ fontWeight: 600 }}>
          or try a demo account
        </Typography>
        <Box sx={{ flex: 1, height: "1px", bgcolor: "divider" }} />
      </Stack>

      <Box role="group" aria-label="Demo roles" sx={{ display: "grid", gridTemplateColumns: { xs: "1fr 1fr", sm: "repeat(4, 1fr)" }, gap: 1 }}>
        {ROLE_ORDER.map((r) => {
          const meta = ROLE_META[r];
          const active = role === r;
          return (
            <ButtonBase
              key={r}
              onClick={() => setRole(active ? null : r)}
              aria-pressed={active}
              sx={{
                flexDirection: "column",
                gap: 0.75,
                py: 1.5,
                px: 1,
                borderRadius: "16px",
                border: "1px solid",
                borderColor: active ? tokens.ink : "divider",
                bgcolor: active ? tokens.ink : "#fff",
                color: active ? "#fff" : "text.primary",
                fontSize: 13.5,
                fontWeight: 650,
                lineHeight: 1.25,
                textAlign: "center",
                transition: "background-color .15s, border-color .15s, color .15s",
                "&:hover": { borderColor: tokens.ink },
              }}
            >
              <FontAwesomeIcon icon={meta.icon} style={{ fontSize: 16, color: active ? tokens.accentOnDark : tokens.accent }} />
              {meta.title}
            </ButtonBase>
          );
        })}
      </Box>

      {role ? (
        <Box sx={{ mt: 1.5 }}>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1, px: 0.5 }}>
            {ROLE_META[role].blurb}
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
                  p: 1.25,
                  borderRadius: "14px",
                  bgcolor: tokens.concrete,
                  transition: "background-color .15s",
                  "&:hover, &:focus-visible": { bgcolor: tokens.line },
                  "&:hover .go, &:focus-visible .go": { transform: "translateX(2px)", color: tokens.ink },
                }}
              >
                <Avatar sx={{ width: 34, height: 34, fontSize: 13, bgcolor: tokens.ink }}>{initials(u.name)}</Avatar>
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
                  <Stack className="go" direction="row" spacing={0.75} alignItems="center" sx={{ color: "text.secondary", pr: 0.5, fontSize: 13, fontWeight: 650, transition: "transform .15s, color .15s" }}>
                    <span>Sign in</span>
                    <FontAwesomeIcon icon={faArrowRight} />
                  </Stack>
                )}
              </ButtonBase>
            ))}
          </Stack>
        </Box>
      ) : (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5, textAlign: "center" }}>
          Pick a role to see the app the way that person does.
        </Typography>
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
      const messages = {
        invalid_credentials: "That username and password don't match. Check them and try again.",
        throttled: "Too many sign-in attempts. Wait a minute, then try again.",
      };
      setError(messages[err.code] || err.message);
    } finally {
      setPending(null);
    }
  };

  return (
    <Box component="main" sx={{ minHeight: "100vh", display: "grid", gridTemplateColumns: { md: "minmax(420px, 46%) 1fr" }, bgcolor: "#fff" }}>
      <BrandPanel />

      {/* Anchored near the top (not centred) so the form doesn't jump when the demo list opens. */}
      <Box sx={{ display: "flex", justifyContent: "center", alignItems: "flex-start", px: { xs: 2.5, sm: 4 }, pt: { xs: 4, md: "max(48px, 14vh)" }, pb: { xs: 4, md: 6 } }}>
        <Box sx={{ width: "100%", maxWidth: 440 }}>
          <Typography variant="h3" component="h2" sx={{ fontSize: { xs: "1.75rem", md: "2rem" } }}>
            Welcome back
          </Typography>
          <Typography color="text.secondary" mt={0.75} mb={3.5}>
            Sign in to raise a ticket or check on one.
          </Typography>

          {error && (
            <Alert severity="error" icon={<FontAwesomeIcon icon={faCircleExclamation} />} sx={{ mb: 2.5, borderRadius: "14px" }}>
              {error}
            </Alert>
          )}

          <Stack
            component="form"
            spacing={2.25}
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              if (!form.username.trim() || !form.password) {
                setError("Enter your username and password.");
                return;
              }
              signIn(form.username.trim(), form.password);
            }}
          >
            <TextField
              label="Username"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              required
              fullWidth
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
              fullWidth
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
                    >
                      <FontAwesomeIcon icon={showPassword ? faEyeSlash : faEye} />
                    </IconButton>
                  </InputAdornment>
                ),
              }}
            />
            <Button
              type="submit"
              variant="contained"
              size="large"
              disabled={Boolean(pending)}
              endIcon={pending === "form" || pending === form.username.trim() ? <CircularProgress size={16} color="inherit" /> : <FontAwesomeIcon icon={faArrowRight} />}
              sx={{ py: 1.5, fontSize: 16 }}
            >
              {pending === "form" || pending === form.username.trim() ? "Signing in…" : "Sign in"}
            </Button>
          </Stack>

          <Box sx={{ mt: 4 }}>
            <DemoAccounts onPick={(username) => signIn(username, DEMO_PASSWORD)} pending={pending} />
          </Box>

          <Typography variant="body2" color="text.secondary" sx={{ mt: 4, textAlign: "center" }}>
            Can't sign in? Ask your facility manager to reset your account.
          </Typography>
        </Box>
      </Box>
    </Box>
  );
}
