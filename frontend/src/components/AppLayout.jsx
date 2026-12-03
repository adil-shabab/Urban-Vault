import LogoutIcon from "@mui/icons-material/Logout";
import { AppBar, Avatar, Box, Button, Container, Stack, Toolbar, Typography } from "@mui/material";
import { Link as RouterLink, Outlet } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { initials } from "../utils/format";

export default function AppLayout() {
  const { user, logout } = useAuth();
  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }}>
      <AppBar position="sticky" color="primary">
        <Toolbar sx={{ gap: 2 }}>
          <Typography
            component={RouterLink}
            to="/tickets"
            variant="h6"
            sx={{ color: "inherit", textDecoration: "none", flexGrow: 1 }}
          >
            Urban Vault <Box component="span" sx={{ opacity: 0.7, fontWeight: 400 }}>Helpdesk</Box>
          </Typography>
          <Stack direction="row" spacing={1.5} alignItems="center">
            <Avatar sx={{ width: 32, height: 32, bgcolor: "secondary.main", fontSize: 14 }}>{initials(user.name)}</Avatar>
            <Box sx={{ display: { xs: "none", sm: "block" } }}>
              <Typography variant="body2" fontWeight={600} lineHeight={1.2}>
                {user.name}
              </Typography>
              <Typography variant="caption" sx={{ opacity: 0.8 }}>
                {user.role_label}
              </Typography>
            </Box>
            <Button color="inherit" startIcon={<LogoutIcon />} onClick={logout} aria-label="Switch user">
              <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
                Switch user
              </Box>
            </Button>
          </Stack>
        </Toolbar>
      </AppBar>
      <Container component="main" maxWidth="lg" sx={{ py: { xs: 2, md: 3 } }}>
        <Outlet />
      </Container>
    </Box>
  );
}
