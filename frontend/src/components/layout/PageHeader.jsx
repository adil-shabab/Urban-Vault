import { Box, Stack, Typography } from "@mui/material";

/** Same title size, spacing and action placement on every page. */
export default function PageHeader({ overline, title, subtitle, actions }) {
  return (
    <Stack
      direction={{ xs: "column", sm: "row" }}
      spacing={2}
      justifyContent="space-between"
      alignItems={{ xs: "stretch", sm: "flex-end" }}
    >
      <Box sx={{ minWidth: 0 }}>
        {overline && (
          <Typography variant="body2" color="text.secondary" fontWeight={650} sx={{ mb: 0.5 }}>
            {overline}
          </Typography>
        )}
        <Typography variant="h3" component="h1" sx={{ fontSize: { xs: "1.625rem", md: "2rem" }, lineHeight: 1.2 }}>
          {title}
        </Typography>
        {subtitle && (
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            {subtitle}
          </Typography>
        )}
      </Box>
      {actions && <Box sx={{ flexShrink: 0, "& > .MuiButton-root": { width: { xs: "100%", sm: "auto" } } }}>{actions}</Box>}
    </Stack>
  );
}
