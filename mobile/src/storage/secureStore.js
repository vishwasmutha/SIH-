/**
 * secureStore.js — thin wrapper around expo-secure-store.
 *
 * Only secrets live here (the auth token). User profile and inspection data
 * live in AsyncStorage; service abstraction keeps call sites clean.
 */
import * as SecureStore from "expo-secure-store";

const TOKEN_KEY = "sm_auth_token_v1";

export async function saveToken(token) {
  if (!token) return;
  await SecureStore.setItemAsync(TOKEN_KEY, token, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
}

export async function getToken() {
  try {
    return await SecureStore.getItemAsync(TOKEN_KEY);
  } catch (e) {
    // SecureStore can fail on some emulators/runtimes — treat as logged out.
    return null;
  }
}

export async function clearToken() {
  try {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch (e) {
    /* ignore */
  }
}
