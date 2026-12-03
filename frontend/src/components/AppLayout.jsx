import { faArrowRightFromBracket } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { AppBar, Avatar, Box, Button, Container, Stack, Toolbar, Tooltip, Typography } from "@mui/material";
import { Link as RouterLink, Outlet } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { ROLE_META } from "../icons";
import { tokens } from "../theme";
import VaultMark from "./VaultMark";

export default function AppLayout() {
  const { user, logout } = useAuth();
  const role = ROLE_META[user.role];
  const place = user.department || user.client_office;
  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }}>
      <AppBar position="sticky" elevation={0} sx={{ bgcolor: "primary.main" }}>
        <Toolbar sx={{ gap: 2, minHeight: { xs: 60, sm: 66 } }}>
          <Stack
            component={RouterLink}
            to="/dashboard"
            direction="row"
            spacing={1.25}
            alignItems="center"
            sx={{ color: "inherit", textDecoration: "none", flexGrow: 1, minWidth: 0 }}
          >
            <VaultMark size={30} />
            <Typography variant="h6" noWrap sx={{ fontWeight: 800 }}>
              Urban Vault <Box component="span" sx={{ fontWeight: 500, opacity: 0.65, display: { xs: "none", sm: "inline" } }}>Helpdesk</Box>
            </Typography>
          </Stack>

          <Stack direction="row" spacing={1.5} alignItems="center">
            <Box sx={{ textAlign: "right", display: { xs: "none", sm: "block" } }}>
              <Typography variant="body2" fontWeight={700} lineHeight={1.25}>
                {user.name}
              </Typography>
              <Typography variant="caption" sx={{ opacity: 0.7 }}>
                {user.role_label}
                {place ? `, ${place}` : ""}
              </Typography>
            </Box>
            <Tooltip title={role?.title || user.role_label}>
              <Avatar sx={{ width: 36, height: 36, bgcolor: tokens.brass, color: tokens.ink, fontSize: 15 }}>
                <FontAwesomeIcon icon={role?.icon} />
              </Avatar>
            </Tooltip>
            <Tooltip title="Sign out and pick another account">
              <Button
                color="inherit"
                onClick={logout}
                aria-label="Switch user"
                startIcon={<FontAwesomeIcon icon={faArrowRightFromBracket} />}
                sx={{ minWidth: 0, opacity: 0.9, "& .MuiButton-startIcon": { mr: { xs: 0, sm: 1 } } }}
              >
                <Box component="span" sx={{ display: { xs: "none", md: "inline" } }}>
                  Switch user
                </Box>
              </Button>
            </Tooltip>
          </Stack>
        </Toolbar>
      </AppBar>
      <Container component="main" maxWidth="lg" sx={{ py: { xs: 2, md: 3.5 } }}>
        <Outlet />
      </Container>
    </Box>
  );
}
