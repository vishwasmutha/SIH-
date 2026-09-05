/**
 * config.js — central runtime configuration.
 *
 * This is the ONLY file you need to edit to point the app at your backend.
 *
 * ---------------------------------------------------------------
 * IMPORTANT (read before running on a physical phone):
 * ---------------------------------------------------------------
 *   "localhost" / "127.0.0.1" inside the app refers to THE PHONE ITSELF.
 *   It will NEVER reach your development computer.
 *
 *   You must use your computer's LAN IP address, e.g. 192.168.1.10
 *   See README.md → "How to find your computer's local IP".
 *
 *   The phone and the computer must be on the SAME Wi-Fi network.
 * ---------------------------------------------------------------
 */

export const API_BASE_URL = "http://192.168.0.198:8000/api";

/** Required format of the base URL — we normalise it at startup. */
export const API_URL_PATTERN = /^https?:\/\/.+\/api$/;

/**
 * DEMO_MODE — when true the app runs fully against a built-in mock backend
 * (src/services/api.js → demoMode) so the entire inspection flow can be
 * demonstrated WITHOUT the FastAPI backend running.
 *
 * The mock is clearly labelled inside the app ("DEMO MODE" badge) and is
 * intentionally separated from the real HTTP backend code. Set to false to
 * talk to the real FastAPI backend.
 */
export const DEMO_MODE = false;

/** Demo login credentials (only active while DEMO_MODE = true). */
export const DEMO_CREDENTIALS = {
  username: "inspector1",
  password: "inspector123",
};

/** Default geofence radius used when an inspection does not supply its own. */
export const GEOFENCE_RADIUS_METERS = 150;

/**
 * DEMO_GEOFENCE_OVERRIDE (only honoured when DEMO_MODE = true)
 *
 * Demo institutes are fictional, so the inspector can never truly be "inside"
 * their geofence. When true, the GATE lets the inspector continue after
 * location verification even if the measured distance is outside the radius —
 * BUT the real measured coordinates and distance are still shown, the result
 * row is labelled "DEMO OVERRIDE", and a literal override badge is displayed.
 *
 * In production mode (DEMO_MODE = false) this flag is ignored and the geofence
 * is enforced strictly.
 */
export const DEMO_GEOFENCE_OVERRIDE = true;

/** Maximum accepted GPS accuracy (metres). Above this the fix is "poor". */
export const MAX_ACCEPTABLE_ACCURACY_METERS = 100;

/** Request timeouts. */
export const HTTP_TIMEOUT_MS = 15000;
export const LOCATION_TIMEOUT_MS = 20000;

/** Sync queue behaviour. */
export const SYNC_MAX_RETRIES = 5;
export const SYNC_RETRY_BACKOFF_MS = 2000; // base; grows with retryCount
export const SYNC_POLL_INTERVAL_MS = 30000;

/** How often the video-verification status is polled in production mode. */
export const VIDEO_STATUS_POLL_MS = 10000;

/** Normalised base URL (trailing slashes removed). */
export const _normalisedBaseUrl = API_BASE_URL.trim().replace(/\/+$/, "");

/** Build an absolute URL for an API path like "/inspections". */
export function apiUrl(path) {
  return `${_normalisedBaseUrl}${path.startsWith("/") ? path : `/${path}`}`;
}

/** True when DEMO_MODE is enabled. */
export function isDemoMode() {
  return DEMO_MODE === true;
}
