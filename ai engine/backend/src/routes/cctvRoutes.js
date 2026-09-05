// ============================================================================
// CCTV Routes — Express router for NGO search, map data, and live session
// ============================================================================
// Three endpoints:
//   GET /api/v1/ngos/search?query=       — Search NGOs by name or reg number
//   GET /api/v1/ngos/map-data            — All NGO map markers with CCTV status
//   GET /api/v1/cctv/live-session/:id    — Merged live session payload
// ============================================================================

const express = require("express");
const router = express.Router();

const supabase = require("../config/supabaseClient");
const AiAnomalyLog = require("../models/AiAnomalyLog");

// ─── Mock / fallback data for development without Supabase ──────────────────

const MOCK_NGOS = [
  {
    institute_id: "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
    name: "Hope Foundation India",
    registration_no: "NGO-MH-2024-001",
    address: "42 Linking Road, Bandra",
    city: "Mumbai",
    state: "Maharashtra",
    target_lat: 19.0596,
    target_lng: 72.8295,
    anomaly_score: 12.5,
    cctv_url: "http://82.64.237.163:8082/axis-cgi/mjpg/video.cgi",
  },
  {
    institute_id: "b2c3d4e5-f6a7-8901-bcde-f12345678901",
    name: "Green Earth Trust",
    registration_no: "NGO-DL-2024-002",
    address: "15 Connaught Place",
    city: "New Delhi",
    state: "Delhi",
    target_lat: 28.6315,
    target_lng: 77.2167,
    anomaly_score: 4.2,
    cctv_url: null,
  },
  {
    institute_id: "c3d4e5f6-a7b8-9012-cdef-123456789012",
    name: "Smile Care Society",
    registration_no: "NGO-KA-2024-003",
    address: "88 MG Road, Indiranagar",
    city: "Bengaluru",
    state: "Karnataka",
    target_lat: 12.9716,
    target_lng: 77.6412,
    anomaly_score: 27.8,
    cctv_url: "http://92.255.207.162:8080/mjpg/video.mjpg",
  },
  {
    institute_id: "d4e5f6a7-b8c9-0123-defa-234567890123",
    name: "Rural Uplift Foundation",
    registration_no: "NGO-RJ-2024-004",
    address: "7 Johari Bazaar",
    city: "Jaipur",
    state: "Rajasthan",
    target_lat: 26.9124,
    target_lng: 75.7873,
    anomaly_score: 0.0,
    cctv_url: null,
  },
];

const MOCK_ASSIGNMENTS = [
  {
    assignment_id: "aaaaaaaa-1111-2222-3333-444444444444",
    inspector_name: "Rajesh Kumar",
    status: "at_site",
    check_in_time: new Date(Date.now() - 45 * 60_000).toISOString(),
    institute_id: "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  },
  {
    assignment_id: "bbbbbbbb-1111-2222-3333-444444444444",
    inspector_name: "Priya Sharma",
    status: "in_transit",
    check_in_time: new Date(Date.now() - 10 * 60_000).toISOString(),
    institute_id: "c3d4e5f6-a7b8-9012-cdef-123456789012",
  },
];

// ─── Helper: query Supabase or fall back to mock ────────────────────────────

/**
 * Search NGOs by name (ILIKE) or registration number.
 * @param {string} query
 * @returns {Promise<object[]>}
 */
async function searchNgos(query) {
  if (supabase) {
    const { data, error } = await supabase
      .from("institutes_ngos")
      .select(
        "institute_id, name, registration_no, address, city, state, target_lat, target_lng, anomaly_score, cctv_url"
      )
      .or(`name.ilike.%${query}%,registration_no.ilike.%${query}%`)
      .order("name", { ascending: true })
      .limit(50);

    if (error) throw error;
    return data || [];
  }

  // Mock fallback
  const q = query.toLowerCase();
  return MOCK_NGOS.filter(
    (n) =>
      n.name.toLowerCase().includes(q) ||
      (n.registration_no && n.registration_no.toLowerCase().includes(q))
  );
}

/**
 * Return all NGOs for map rendering.
 * @returns {Promise<object[]>}
 */
async function getAllNgosForMap() {
  if (supabase) {
    const { data, error } = await supabase
      .from("institutes_ngos")
      .select(
        "institute_id, name, target_lat, target_lng, cctv_url, anomaly_score"
      )
      .order("anomaly_score", { ascending: false });

    if (error) throw error;
    return data || [];
  }

  return MOCK_NGOS.map((n) => ({
    institute_id: n.institute_id,
    name: n.name,
    target_lat: n.target_lat,
    target_lng: n.target_lng,
    cctv_url: n.cctv_url,
    anomaly_score: n.anomaly_score,
  }));
}

/**
 * Fetch NGO metadata by ID.
 * @param {string} instituteId
 * @returns {Promise<object|null>}
 */
async function getNgoById(instituteId) {
  if (supabase) {
    const { data, error } = await supabase
      .from("institutes_ngos")
      .select("*")
      .eq("institute_id", instituteId)
      .single();

    if (error && error.code !== "PGRST116") throw error; // PGRST116 = not found
    return data || null;
  }

  return MOCK_NGOS.find((n) => n.institute_id === instituteId) || null;
}

/**
 * Check if an inspector is currently checked in at an institute.
 * Uses the corrected SQL with proper OR-scoping via IN clause.
 * @param {string} instituteId
 * @returns {Promise<{is_inspector_present: boolean, inspector_name: string|null, check_in_time: string|null, assignment_id: string|null, status: string|null}>}
 */
async function getInspectorStatus(instituteId) {
  const empty = {
    is_inspector_present: false,
    inspector_name: null,
    check_in_time: null,
    assignment_id: null,
    status: null,
  };

  if (supabase) {
    // Use Supabase's RPC or raw SQL via the rest API
    // The joins required here are best done via a Supabase RPC function,
    // but we can approximate with two queries or use .rpc() if the function exists.
    // For robustness, we query inspection_assignments with a filter and then
    // look up the user name.

    const { data: assignments, error: aErr } = await supabase
      .from("inspection_assignments")
      .select("assignment_id, inspector_id, status, check_in_time, updated_at")
      .eq("institute_id", instituteId)
      .in("status", ["in_transit", "at_site"])
      .order("updated_at", { ascending: false })
      .limit(1);

    if (aErr) throw aErr;
    if (!assignments || assignments.length === 0) return empty;

    const assignment = assignments[0];

    // Look up inspector name
    const { data: user, error: uErr } = await supabase
      .from("users")
      .select("full_name")
      .eq("user_id", assignment.inspector_id)
      .single();

    if (uErr && uErr.code !== "PGRST116") throw uErr;

    return {
      is_inspector_present: true,
      inspector_name: user ? user.full_name : "Unknown Inspector",
      check_in_time: assignment.check_in_time,
      assignment_id: assignment.assignment_id,
      status: assignment.status,
    };
  }

  // Mock fallback
  const match = MOCK_ASSIGNMENTS.find((a) => a.institute_id === instituteId);
  if (match) {
    return {
      is_inspector_present: true,
      inspector_name: match.inspector_name,
      check_in_time: match.check_in_time,
      assignment_id: match.assignment_id,
      status: match.status,
    };
  }
  return empty;
}

// In-memory latest telemetry cache (updated by MongoDB or directly by AI pipeline)
const LIVE_TELEMETRY_CACHE = new Map();

/**
 * Get the latest AI telemetry entry from MongoDB or in-memory pipeline cache.
 * @param {string} instituteId
 * @returns {Promise<{ai_headcount: number|null, last_updated: string|null}>}
 */
async function getLatestTelemetry(instituteId) {
  // 1. Check in-memory telemetry from active AI processor first
  if (LIVE_TELEMETRY_CACHE.has(instituteId)) {
    return LIVE_TELEMETRY_CACHE.get(instituteId);
  }

  // 2. Query MongoDB
  try {
    const doc = await AiAnomalyLog.findOne({ institute_id: instituteId })
      .sort({ timestamp: -1 })
      .lean();

    if (doc) {
      return {
        ai_headcount: doc.adjusted_headcount,
        ai_raw_count: doc.ai_detected_count,
        inspector_on_site_at_capture: doc.inspector_on_site,
        confidence_avg: doc.confidence_avg,
        last_updated: doc.timestamp,
      };
    }
  } catch (err) {
    console.error("[Telemetry] MongoDB query failed:", err.message);
  }

  return {
    ai_headcount: null,
    ai_raw_count: null,
    inspector_on_site_at_capture: false,
    confidence_avg: null,
    last_updated: null,
  };
}

// ─── Route Handlers ─────────────────────────────────────────────────────────

/**
 * GET /api/v1/ngos/search?query=
 * Search NGOs by name or registration number.
 * Returns location + CCTV availability status.
 */
router.get("/ngos/search", async (req, res) => {
  try {
    const query = (req.query.query || "").trim();
    if (!query) {
      return res.status(400).json({
        success: false,
        error: "Query parameter 'query' is required.",
      });
    }

    const results = await searchNgos(query);

    const enriched = results.map((ngo) => ({
      institute_id: ngo.institute_id,
      name: ngo.name,
      registration_no: ngo.registration_no,
      address: ngo.address,
      city: ngo.city,
      state: ngo.state,
      location: {
        lat: ngo.target_lat,
        lng: ngo.target_lng,
      },
      cctv_available: !!ngo.cctv_url,
      anomaly_score: ngo.anomaly_score,
    }));

    return res.json({
      success: true,
      count: enriched.length,
      data: enriched,
    });
  } catch (err) {
    console.error("[Search] Error:", err.message);
    return res.status(500).json({ success: false, error: "Internal server error." });
  }
});

/**
 * GET /api/v1/ngos/map-data
 * Return all NGOs with coordinates, CCTV URL, and anomaly score for map markers.
 */
router.get("/ngos/map-data", async (req, res) => {
  try {
    const ngos = await getAllNgosForMap();

    const markers = ngos.map((ngo) => ({
      institute_id: ngo.institute_id,
      name: ngo.name,
      target_lat: ngo.target_lat,
      target_lng: ngo.target_lng,
      cctv_url: ngo.cctv_url,
      cctv_available: !!ngo.cctv_url,
      anomaly_score: ngo.anomaly_score,
    }));

    return res.json({
      success: true,
      count: markers.length,
      data: markers,
    });
  } catch (err) {
    console.error("[Map Data] Error:", err.message);
    return res.status(500).json({ success: false, error: "Internal server error." });
  }
});

/**
 * GET /api/v1/cctv/live-session/:instituteId
 * Merge endpoint returning NGO metadata, inspector status, and AI telemetry.
 */
router.get("/cctv/live-session/:instituteId", async (req, res) => {
  try {
    const { instituteId } = req.params;

    // Execute all three data fetches in parallel
    const [ngo, inspectorStatus, telemetry] = await Promise.all([
      getNgoById(instituteId),
      getInspectorStatus(instituteId),
      getLatestTelemetry(instituteId),
    ]);

    if (!ngo) {
      return res.status(404).json({
        success: false,
        error: `Institute not found: ${instituteId}`,
      });
    }

    return res.json({
      success: true,
      data: {
        // NGO metadata
        institute: {
          institute_id: ngo.institute_id,
          name: ngo.name,
          registration_no: ngo.registration_no,
          address: ngo.address,
          city: ngo.city,
          state: ngo.state,
          location: {
            lat: ngo.target_lat,
            lng: ngo.target_lng,
          },
          cctv_url: ngo.cctv_url,
          cctv_available: !!ngo.cctv_url,
          anomaly_score: ngo.anomaly_score,
        },

        // Inspector presence
        inspector: {
          is_inspector_present: inspectorStatus.is_inspector_present,
          inspector_name: inspectorStatus.inspector_name,
          check_in_time: inspectorStatus.check_in_time,
          assignment_id: inspectorStatus.assignment_id,
          status: inspectorStatus.status,
        },

        // AI telemetry from MongoDB
        ai_telemetry: {
          ai_headcount: telemetry.ai_headcount,
          ai_raw_count: telemetry.ai_raw_count,
          inspector_on_site_at_capture: telemetry.inspector_on_site_at_capture,
          confidence_avg: telemetry.confidence_avg,
          last_updated: telemetry.last_updated,
        },

        // Server timestamp
        server_time: new Date().toISOString(),
      },
    });
  } catch (err) {
    console.error("[Live Session] Error:", err.message);
    return res.status(500).json({ success: false, error: "Internal server error." });
  }
});

/**
 * POST /api/v1/cctv/telemetry
 * Ingest live telemetry from the Python YOLOv8 worker.
 */
router.post("/cctv/telemetry", (req, res) => {
  const { institute_id, ai_detected_count, adjusted_headcount, inspector_on_site, confidence_avg } = req.body;
  if (!institute_id) {
    return res.status(400).json({ success: false, error: "institute_id is required" });
  }

  const entry = {
    ai_headcount: typeof adjusted_headcount === "number" ? adjusted_headcount : ai_detected_count,
    ai_raw_count: ai_detected_count ?? 0,
    inspector_on_site_at_capture: Boolean(inspector_on_site),
    confidence_avg: confidence_avg ?? 0.88,
    last_updated: new Date().toISOString(),
  };

  LIVE_TELEMETRY_CACHE.set(institute_id, entry);
  return res.json({ success: true, data: entry });
});

module.exports = router;
