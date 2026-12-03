import { Box } from "@mui/material";

/**
 * The Urban Vault "UV" mark (from the brand's own logo file), cropped to its outline.
 * Drawn in currentColor so it is black on light surfaces and white on dark ones.
 */
export default function UVLogo({ height = 24, title = "Urban Vault", sx }) {
  return (
    <Box
      component="svg"
      viewBox="44 66 157 74"
      height={height}
      width={(height * 157) / 74}
      role="img"
      aria-label={title}
      sx={{ display: "block", flexShrink: 0, fill: "currentColor", ...sx }}
    >
      <g transform="translate(0,206) scale(0.1,-0.1)">
        <path d="M447 1393 c-4 -3 -7 -113 -7 -243 l0 -237 30 -61 c36 -72 92 -125 169 -160 82 -38 192 -37 278 2 73 33 144 103 176 174 20 43 22 66 25 275 2 166 0 232 -9 243 -9 12 -66 14 -334 14 -177 0 -325 -3 -328 -7z" />
        <path d="M1222 1388 c-7 -7 -12 -19 -12 -27 0 -14 319 -581 362 -643 12 -17 29 -28 42 -28 20 0 50 47 210 324 102 178 186 333 186 343 0 42 -8 43 -400 43 -279 0 -379 -3 -388 -12z" />
      </g>
    </Box>
  );
}
