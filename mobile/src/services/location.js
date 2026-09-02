/**
 * location.js — GPS service built on expo-location.
 *
 * - requests foreground permission
 * - verifies device location services are enabled
 * - obtains ONE high-quality fix with a timeout and accuracy floor
 * - normalises into the app's LocationFix shape for evidence + geofencing
 *
 * Anti-spoofing honesty: see geo.js buildSpoofAssessment().
 * This module never fabricates coordinates.
 */
import * as Location from "expo-location";
import { LOCATION_TIMEOUT_MS } from "../config";
import { isPlausibleLatLng, buildSpoofAssessment } from "../utils/geo";

/** Ask for foreground location permission. Returns granted true/false. */
export async function requestLocationPermission() {
  const { status } = await Location.requestForegroundPermissionsAsync();
  return status === "granted";
}

/** Are device location services enabled at all? (GPS off, airplane mode…) */
export async function locationServicesEnabled() {
  try {
    return await Location.hasServicesEnabledAsync();
  } catch (e) {
    return true; // cannot determine → optimistically continue; fix will fail later
  }
}

/**
 * Get one current fix (the most accurate available).
 *
 * @returns {Promise<{latitude, longitude, accuracy, timestamp, mocked, spoof}>}
 * @throws {ApiError-like Error} with a human-readable message
 */
export async function getCurrentFix() {
  if (!(await locationServicesEnabled())) {
    throw new Error(
      "Location services are switched off on this phone. Enable GPS (and high accuracy) and retry."
    );
  }

  let location;
  try {
    location = await withTimeout(
      Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High, // best fix available; slower but accurate
        mayShowUserSettingsDialog: true,
      }),
      LOCATION_TIMEOUT_MS,
      "Could not obtain a GPS fix. Step outside, under open sky, and retry."
    );
  } catch (e) {
    if (e && e.message && e.message.startsWith("Could not obtain")) throw e;
    throw new Error(
      "Unable to read your location. Check that location permission is granted and GPS is on."
    );
  }

  const coords = location.coords || {};
  if (!isPlausibleLatLng(coords.latitude, coords.longitude)) {
    throw new Error("The GPS reported an invalid position. Walk a few metres and retry.");
  }

  return {
    latitude: coords.latitude,
    longitude: coords.longitude,
    accuracy: Number.isFinite(coords.accuracy) ? coords.accuracy : null, // meters
    altitude: coords.altitude ?? null,
    speed: coords.speed ?? null,
    timestamp: new Date(location.timestamp || Date.now()).toISOString(),
    mocked: typeof location.mocked === "boolean" ? location.mocked : undefined,
    spoof: buildSpoofAssessment(location), // honest platform-level assessment
  };
}

function withTimeout(promise, ms, message) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), ms);
    promise.then(
      (v) => { clearTimeout(timer); resolve(v); },
      (e) => { clearTimeout(timer); reject(e); }
    );
  });
}
