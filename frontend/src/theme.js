import { alpha, createTheme } from "@mui/material/styles";

// Design tokens - taken from the Urban Vault brand (urbanvault.in): black + white, light grey
// sections, one warm amber accent, Plus Jakarta Sans, pill-shaped buttons.
export const tokens = {
  ink: "#000000", // brand black: logo, primary buttons, headings
  inkSoft: "#1F1F1F",
  accent: "#A16108", // brand amber (the "myUV" link): "your turn", highlights. Text only on white (4.97:1)
  accentSoft: "#FBF3E6",
  accentOnDark: "#E0A23C", // the amber, lifted for use on black (9.4:1)
  concrete: "#F0F4F8", // brand section grey: page background
  line: "#E4E7EC",
  muted: "#5E5E5E", // >= 4.5:1 on white and on the grey background
  status: {
    PENDING_ASSIGNMENT: "#D9892B", // amber - waiting for a technician
    PENDING_ASSESSMENT: "#2F6FC9", // blue - technician on it
    PENDING_POC_REVIEW: "#7656B0", // violet - back with the POC
    RESOLVED: "#2E8B57", // green - closed
  },
  // Darker shade of each status for TEXT on white/tinted backgrounds (all >= 4.5:1, WCAG AA).
  // The base colours above stay for icons, bars and borders.
  statusText: {
    PENDING_ASSIGNMENT: "#8F5410",
    PENDING_ASSESSMENT: "#245BA8",
    PENDING_POC_REVIEW: "#5E4296",
    RESOLVED: "#1F7044",
  },
};

const font = '"Plus Jakarta Sans Variable", "Plus Jakarta Sans", system-ui, -apple-system, "Segoe UI", sans-serif';

export const theme = createTheme({
  palette: {
    primary: { main: tokens.ink, light: tokens.inkSoft, contrastText: "#fff" },
    secondary: { main: tokens.accent, contrastText: "#fff" },
    success: { main: tokens.statusText.RESOLVED },
    warning: { main: tokens.status.PENDING_ASSIGNMENT },
    info: { main: tokens.status.PENDING_ASSESSMENT },
    error: { main: "#C2413B" },
    background: { default: tokens.concrete, paper: "#FFFFFF" },
    text: { primary: tokens.ink, secondary: tokens.muted },
    divider: tokens.line,
  },
  shape: { borderRadius: 14 },
  typography: {
    fontFamily: font,
    // Modular scale (~1.25) with deliberate weights.
    h1: { fontSize: "2.75rem", fontWeight: 700, letterSpacing: "-0.03em", lineHeight: 1.08 },
    h2: { fontSize: "2.2rem", fontWeight: 700, letterSpacing: "-0.025em", lineHeight: 1.12 },
    h3: { fontSize: "1.75rem", fontWeight: 700, letterSpacing: "-0.02em" },
    h4: { fontSize: "1.4rem", fontWeight: 750, letterSpacing: "-0.015em" },
    h5: { fontSize: "1.15rem", fontWeight: 700 },
    h6: { fontSize: "1rem", fontWeight: 700 },
    subtitle1: { fontWeight: 650 },
    body1: { lineHeight: 1.6 },
    body2: { lineHeight: 1.55 },
    button: { textTransform: "none", fontWeight: 700, letterSpacing: 0 },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: { fontFeatureSettings: '"tnum" 1', WebkitFontSmoothing: "antialiased" },
        "*:focus-visible": { outline: `3px solid ${alpha(tokens.accent, 0.55)}`, outlineOffset: 2 },
        "@media (prefers-reduced-motion: reduce)": {
          "*, *::before, *::after": { animationDuration: "0.01ms !important", transitionDuration: "0.01ms !important" },
        },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: { root: { borderRadius: 999, paddingInline: 20 }, sizeLarge: { paddingBlock: 11, paddingInline: 26 } },
    },
    MuiPaper: {
      defaultProps: { elevation: 0 },
      styleOverrides: { root: { backgroundImage: "none" }, outlined: { borderColor: tokens.line } },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: { borderRadius: 12, backgroundColor: "#fff" },
        notchedOutline: { borderColor: tokens.line },
      },
    },
    MuiTab: { styleOverrides: { root: { textTransform: "none", fontWeight: 700, minHeight: 48 } } },
    MuiChip: { styleOverrides: { root: { fontWeight: 650 } } },
    MuiTooltip: { styleOverrides: { tooltip: { backgroundColor: tokens.ink, fontSize: 12 } } },
    MuiDialog: { styleOverrides: { paper: { borderRadius: 24 }, paperFullScreen: { borderRadius: 0 } } },
  },
});
