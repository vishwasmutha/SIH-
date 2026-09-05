// ============================================================================
// Express Server Entrypoint — CCTV-AI-Inspector Backend
// ============================================================================

require("dotenv").config();

const express = require("express");
const cors = require("cors");
const morgan = require("morgan");

const { connectMongo } = require("./config/mongoClient");
const cctvRoutes = require("./routes/cctvRoutes");

const app = express();
const PORT = process.env.PORT || 4000;

// ─── Middleware ──────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(morgan("dev"));

// ─── Health check ───────────────────────────────────────────────────────────
app.get("/api/v1/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "sih-cctv-inspector-backend",
    timestamp: new Date().toISOString(),
  });
});

// ─── CCTV / NGO routes ─────────────────────────────────────────────────────
app.use("/api/v1", cctvRoutes);

// ─── 404 fallback ───────────────────────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ success: false, error: "Route not found." });
});

// ─── Global error handler ───────────────────────────────────────────────────
app.use((err, _req, res, _next) => {
  console.error("[Server] Unhandled error:", err);
  res.status(500).json({ success: false, error: "Internal server error." });
});

// ─── Boot ───────────────────────────────────────────────────────────────────
async function boot() {
  await connectMongo();

  app.listen(PORT, () => {
    console.log(`\n🚀 CCTV-AI-Inspector Backend running on http://localhost:${PORT}`);
    console.log(`   Health:       GET http://localhost:${PORT}/api/v1/health`);
    console.log(`   NGO Search:   GET http://localhost:${PORT}/api/v1/ngos/search?query=hope`);
    console.log(`   Map Data:     GET http://localhost:${PORT}/api/v1/ngos/map-data`);
    console.log(`   Live Session: GET http://localhost:${PORT}/api/v1/cctv/live-session/:instituteId\n`);
  });
}

boot();
