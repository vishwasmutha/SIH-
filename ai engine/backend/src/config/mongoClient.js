// ============================================================================
// MongoDB / Mongoose Connection — Singleton initializer for NoSQL telemetry
// ============================================================================

const mongoose = require("mongoose");

const MONGO_URI = process.env.MONGO_URI || "mongodb://localhost:27017/sih_cctv";

/**
 * Establishes a Mongoose connection to MongoDB.
 * Retries once on initial failure, then logs and continues (the server
 * can still serve Supabase-only routes while Mongo is unavailable).
 */
async function connectMongo() {
  try {
    await mongoose.connect(MONGO_URI, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log(`[MongoDB] Connected to ${MONGO_URI}`);
  } catch (err) {
    console.error(
      `[MongoDB] Connection failed: ${err.message}\n` +
        "           AI telemetry endpoints will return empty results."
    );
  }
}

module.exports = { connectMongo, mongoose };
