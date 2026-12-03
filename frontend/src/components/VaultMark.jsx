import { Box } from "@mui/material";
import { tokens } from "../theme";

/** The brand mark: a brass vault-door dial. Pure CSS/SVG, scales with `size`. */
export default function VaultMark({ size = 40, spin = false }) {
  return (
    <Box
      component="svg"
      viewBox="0 0 100 100"
      width={size}
      height={size}
      aria-hidden
      sx={{
        flexShrink: 0,
        "& .dial": { transformOrigin: "50px 50px", animation: spin ? "vault-turn 1.6s cubic-bezier(.6,0,.2,1) .2s both" : "none" },
        "@keyframes vault-turn": { from: { transform: "rotate(-120deg)" }, to: { transform: "rotate(0deg)" } },
      }}
    >
      <circle cx="50" cy="50" r="46" fill="none" stroke={tokens.brass} strokeWidth="6" />
      <circle cx="50" cy="50" r="34" fill="none" stroke={tokens.brass} strokeWidth="2" strokeDasharray="3 5" opacity=".7" />
      <g className="dial">
        {[0, 60, 120].map((deg) => (
          <rect key={deg} x="47" y="18" width="6" height="64" rx="3" fill={tokens.brass} transform={`rotate(${deg} 50 50)`} />
        ))}
        <circle cx="50" cy="50" r="11" fill={tokens.ink} stroke={tokens.brass} strokeWidth="5" />
      </g>
    </Box>
  );
}
