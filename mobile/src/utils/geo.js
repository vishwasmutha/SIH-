/**
 * geo.js — distance/geofence maths and honest location-quality heuristics.
 *
 * NOTE ON ANTI-SPOOFING: this module performs only what the platform can
 * actually deliver. There is NO fake "100% GPS spoof protection" claim here.
 * See buildSpoofAssessment() for what is and is not detectable.
 */

/** Haversine distance in metres between two lat/lng points. */
export function haversineMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000; // Earth radius, metres
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

/**
 * Geofence check: is `fix` inside the radius centred on the institute?
 * @returns {{within: boolean, distanceMeters: number, radiusMeters: number}}
 */
export function checkGeofence(fix, instituteLat, instituteLng, radiusMeters) {
  const distanceMeters = haversineMeters(
    fix.latitude, fix.longitude, instituteLat, instituteLng
  );
  const radius = Number(radiusMeters) > 0 ? Number(radiusMeters) : 150;
  return { within: distanceMeters <= radius, distanceMeters, radiusMeters: radius };
}

export function isPlausibleLatLng(lat, lng) {
  return (
    Number.isFinite(lat) && Number.isFinite(lng) &&
    lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180 &&
    !(lat === 0 && lng === 0) // (0,0) is a classic "gps not available" placeholder
  );
}

/**
 * Build an honest spoofing assessment from the fix returned by expo-location.
 *
 * - expo-location exposes `location.mocked` (Android only, reliability varies
 *   by device/ROM). We report its value when it is boolean.
 * - On iOS / web / when the signal is absent (undefined) we report the check
 *   as NOT_AVAILABLE — we never guess, and we never claim detection we did
 *   not perform.
 */
export function buildSpoofAssessment(locationObject) {
  const mocked = locationObject && locationObject.mocked;
  if (typeof mocked === "boolean") {
    return {
      platform: "Android (expo-location mocked flag)",
      status: mocked ? "detected" : "not_detected",
      detail: mocked
        ? "The OS reported this fix as mocked. Treat inspection as suspect."
        : "The OS did not flag this fix as mocked.",
    };
  }
  return {
    platform: "this runtime",
    status: "not_available",
    detail:
      "Mock-location detection is not available in this runtime (Expo Go / platform does not expose the signal). This is not proof of authenticity — treat location evidence with caution.",
  };
}
