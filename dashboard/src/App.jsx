import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./state/AuthContext";
import { LiveEventsProvider } from "./state/LiveEventsContext";
import AppShell from "./components/AppShell";
import LiveToasts from "./components/LiveToasts";
import Login from "./pages/Login";
import NationalDashboard from "./pages/NationalDashboard";
import StateDashboard from "./pages/StateDashboard";
import InstituteDetail from "./pages/InstituteDetail";

function Protected({ children, roles }) {
  const { user, loading } = useAuth();
  if (loading) return <p className="p-6 text-sm text-ink-muted">Loading…</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/login" replace />;
  return children;
}

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <p className="p-6 text-sm text-ink-muted">Loading…</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === "central") return <Navigate to="/national" replace />;
  if (user.role === "state") return <Navigate to={`/state/${encodeURIComponent(user.state)}`} replace />;
  return <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <LiveEventsProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/" element={<HomeRedirect />} />
            <Route
              path="/national"
              element={
                <Protected roles={["central"]}>
                  <AppShell>
                    <NationalDashboard />
                  </AppShell>
                </Protected>
              }
            />
            <Route
              path="/state/:stateName"
              element={
                <Protected roles={["central", "state"]}>
                  <AppShell>
                    <StateDashboard />
                  </AppShell>
                </Protected>
              }
            />
            <Route
              path="/institute/:id"
              element={
                <Protected roles={["central", "state"]}>
                  <AppShell>
                    <InstituteDetail />
                  </AppShell>
                </Protected>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
        <LiveToasts />
      </LiveEventsProvider>
    </AuthProvider>
  );
}
