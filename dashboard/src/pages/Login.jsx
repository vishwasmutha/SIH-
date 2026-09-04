import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../state/AuthContext";

const DEMO_ACCOUNTS = [
  { role: "Central (nationwide)", username: "admin", password: "admin123" },
  { role: "State — Maharashtra", username: "maha_official", password: "state123" },
  { role: "State — Delhi", username: "delhi_official", password: "state123" },
];

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const user = await login(username, password);
      if (user.role === "central") navigate("/national");
      else if (user.role === "state") navigate(`/state/${encodeURIComponent(user.state)}`);
      else setError("This dashboard is for department officials. Inspectors should use the mobile app.");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-plane px-4">
      <div className="w-full max-w-sm rounded-lg border border-hairline bg-surface p-6">
        <h1 className="text-lg font-semibold text-ink">DoSJE Monitoring Dashboard</h1>
        <p className="mt-1 text-sm text-ink-secondary">Smart Real-Time Monitoring & Inspection Platform</p>

        <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-3">
          <input
            className="rounded-md border border-hairline bg-plane px-3 py-2 text-sm outline-none focus:border-series-1"
            placeholder="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoFocus
          />
          <input
            className="rounded-md border border-hairline bg-plane px-3 py-2 text-sm outline-none focus:border-series-1"
            placeholder="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {error && <p className="text-sm text-status-critical">{error}</p>}
          <button
            type="submit"
            disabled={busy}
            className="mt-1 rounded-md bg-series-1 px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>

        <div className="mt-6 border-t border-hairline pt-4">
          <p className="text-xs font-medium text-ink-muted">Demo accounts</p>
          <div className="mt-2 flex flex-col gap-1">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.username}
                onClick={() => {
                  setUsername(acc.username);
                  setPassword(acc.password);
                }}
                className="rounded-md px-2 py-1 text-left text-xs text-ink-secondary hover:bg-hairline/60"
              >
                {acc.role} — <span className="tabular-nums">{acc.username}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
