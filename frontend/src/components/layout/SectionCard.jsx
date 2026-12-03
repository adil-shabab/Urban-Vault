import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { Box, Paper, Stack, Typography } from "@mui/material";
import { tokens } from "../../theme";

/**
 * The one card used for every content section, so spacing is identical everywhere.
 * 8px grid: 16px padding on phones, 24px from md up; 16px between title row and body.
 */
export default function SectionCard({ title, icon, action, children, sx, contentSx, ...rest }) {
  return (
    <Paper sx={{ p: { xs: 2, md: 3 }, borderRadius: "20px", border: "none", boxShadow: "0 1px 2px rgba(16,24,40,.04)", display: "flex", flexDirection: "column", minWidth: 0, ...sx }} {...rest}>
      {(title || action) && (
        <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1} sx={{ mb: 2, minHeight: 32 }}>
          {title && (
            <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
              {icon && (
                <Box sx={{ color: tokens.muted, width: 18, textAlign: "center", flexShrink: 0 }}>
                  <FontAwesomeIcon icon={icon} />
                </Box>
              )}
              <Typography variant="h6" component="h2" noWrap>
                {title}
              </Typography>
            </Stack>
          )}
          {action}
        </Stack>
      )}
      <Box sx={{ flex: 1, minWidth: 0, ...contentSx }}>{children}</Box>
    </Paper>
  );
}
