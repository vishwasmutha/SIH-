import { NavLink } from "react-router-dom";
import { useAuth } from "../state/AuthContext";
import { useLiveEvents } from "../state/LiveEventsContext";

export default function AppShell({ children }) {
  const { user, logout } = useAuth();
  const { connected } = useLiveEvents();

  const navItem = (to, label) =>
    ({ isActive }) =>
      `block rounded-md px-3 py-2 text-sm font-medium transition-colors ${
        isActive ? "bg-series-1/15 text-series-1" : "text-ink-secondary hover:bg-hairline/60"
      }`;

  return (
    <div className="min-h-screen bg-plane text-ink">
      <div className="flex">
        <aside className="sticky top-0 h-screen w-56 shrink-0 border-r border-hairline bg-surface px-3 py-4">
          <div className="px-2 pb-4">
            <div className="text-sm font-semibold">DoSJE Monitoring</div>
            <div className="text-xs text-ink-muted">Smart Inspection Platform</div>
          </div>
          <nav className="flex flex-col gap-1">
            {user?.role === "central" && (
              <NavLink to="/national" className={navItem("/national")}>
                National overview
              </NavLink>
            )}
            {user?.role === "state" && (
              <NavLink to={`/state/${encodeURIComponent(user.state)}`} className={navItem(`/state/${user.state}`)}>
                {user.state} overview
              </NavLink>
            )}
          </nav>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-10 flex items-center justify-between border-b border-hairline bg-surface/95 px-6 py-3 backdrop-blur">
            <div className="flex items-center gap-2 text-sm">
              <span
                className={`inline-block h-2 w-2 rounded-full ${connected ? "bg-status-good" : "bg-status-critical"}`}
                title={connected ? "Live updates connected" : "Reconnecting…"}
              />
              <span className="text-ink-secondary">{connected ? "Live" : "Reconnecting…"}</span>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <span className="text-ink-secondary">
                {user?.name} <span className="text-ink-muted">· {user?.role}</span>
              </span>
              <button
                onClick={logout}
                className="rounded-md border border-hairline px-3 py-1.5 text-ink-secondary hover:bg-hairline/60"
              >
                Log out
              </button>
            </div>
          </header>
          <main className="px-6 py-6">{children}</main>
        </div>
      </div>
    </div>
  );
}
