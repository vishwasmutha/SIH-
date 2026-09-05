// ============================================================================
// AiAnomalyLog — Mongoose model for CCTV AI telemetry entries
// ============================================================================
// Each document represents one YOLOv8 inference frame result from the
// Python CCTV processor pipeline, stored in the `ai_anomaly_logs` collection.
// ============================================================================

const { mongoose } = require("../config/mongoClient");

const aiAnomalyLogSchema = new mongoose.Schema(
  {
    institute_id: {
      type: String,
      required: true,
      index: true,
    },
    ai_detected_count: {
      type: Number,
      required: true,
      min: 0,
    },
    adjusted_headcount: {
      type: Number,
      required: true,
      min: 0,
    },
    inspector_on_site: {
      type: Boolean,
      default: false,
    },
    inspector_name: {
      type: String,
      default: null,
    },
    confidence_avg: {
      type: Number,
      default: 0,
      min: 0,
      max: 1,
    },
    frame_snapshot_url: {
      type: String,
      default: null,
    },
    timestamp: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    collection: "ai_anomaly_logs",
    timestamps: false, // we manage `timestamp` manually
  }
);

// Compound index for fast "latest per institute" lookups
aiAnomalyLogSchema.index({ institute_id: 1, timestamp: -1 });

const AiAnomalyLog = mongoose.model("AiAnomalyLog", aiAnomalyLogSchema);

module.exports = AiAnomalyLog;
