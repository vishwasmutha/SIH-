// ============================================================================
// Supabase Client — Singleton initializer for PostgreSQL access
// ============================================================================
// Reads SUPABASE_URL and SUPABASE_SERVICE_KEY from environment.
// Falls back to a mock client in development if credentials are missing,
// allowing the server to boot with sample data for local testing.
// ============================================================================

const { createClient } = require("@supabase/supabase-js");

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_KEY;

let supabase = null;

if (SUPABASE_URL && SUPABASE_KEY && !SUPABASE_URL.includes("your-project")) {
  supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
  console.log("[Supabase] Connected to", SUPABASE_URL);
} else {
  console.warn(
    "[Supabase] No valid credentials found — running in MOCK mode.\n" +
      "           Set SUPABASE_URL and SUPABASE_SERVICE_KEY in .env to connect."
  );
}

module.exports = supabase;
