/**
 * config.js — central runtime configuration for the dashboard.
 *
 * Mirrors mobile/src/config.js. Defaults to the local FastAPI dev server;
 * set VITE_API_BASE_URL / VITE_WS_URL (e.g. in the hosting platform's env
 * var settings, or a local .env file) to point at a deployed backend
 * without touching this file.
 */
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api";
export const WS_URL = import.meta.env.VITE_WS_URL || "ws://localhost:8000/ws";
