import { API_BASE_URL } from "./config";

const TOKEN_KEY = "dosje_dashboard_token";

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}
export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request(path, options = {}) {
  const token = getToken();
  const headers = { ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (options.body && !(options.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }
  const res = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });
  if (res.status === 401 && path !== "/auth/login") {
    // A 401 on an authenticated request means the token expired/is invalid.
    // A 401 on /auth/login itself just means wrong credentials — let it fall
    // through to the generic error handling below instead of redirecting.
    setToken(null);
    window.location.href = "/login";
    throw new Error("Session expired");
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail || `Request failed (${res.status})`);
  }
  return res.status === 204 ? null : res.json();
}

export const api = {
  login: (username, password) =>
    request("/auth/login", { method: "POST", body: JSON.stringify({ username, password }) }),
  me: () => request("/me"),
  institutes: (state) => request(`/institutes${state ? `?state=${encodeURIComponent(state)}` : ""}`),
  inspections: (state) => request(`/inspections${state ? `?state=${encodeURIComponent(state)}` : ""}`),
  anomalies: (state) => request(`/anomalies${state ? `?state=${encodeURIComponent(state)}` : ""}`),
  summary: (state) => request(`/dashboard/summary${state ? `?state=${encodeURIComponent(state)}` : ""}`),
  stateRollup: () => request("/meta/states"),
  cameras: (instituteId) => request(`/cameras${instituteId ? `?institute_id=${instituteId}` : ""}`),
  randomAssign: (state) =>
    request("/inspections/random-assign", { method: "POST", body: JSON.stringify({ state: state ?? null }) }),
  vcTrigger: (instituteId, state) =>
    request("/vc/random-trigger", {
      method: "POST",
      body: JSON.stringify({ institute_id: instituteId ?? null, state: state ?? null }),
    }),
  vcStatus: (sessionId) => request(`/vc/${sessionId}/status`),
};
