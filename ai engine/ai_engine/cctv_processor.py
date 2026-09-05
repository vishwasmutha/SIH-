"""
============================================================================
CCTV Processor — YOLOv8 Person Detection Pipeline
============================================================================
Connects to an Insecam MJPEG stream, pulls frames at a configurable interval,
verifies inspector check-in status via the Express backend API, runs YOLOv8
person detection, calculates adjusted headcount, and logs results to MongoDB.

Usage:
    python cctv_processor.py                          # Uses .env defaults
    python cctv_processor.py --institute-id <UUID>    # Override institute
    python cctv_processor.py --stream-url <URL>       # Override CCTV URL
    python cctv_processor.py --interval 45            # Override interval (sec)
    python cctv_processor.py --dry-run                # No MongoDB writes
============================================================================
"""

import os
import sys
import time
import argparse
import logging
from datetime import datetime, timezone

try:
    import cv2
except ImportError:
    cv2 = None

try:
    import numpy as np
except ImportError:
    np = None

try:
    import requests
except ImportError:
    requests = None

try:
    from pymongo import MongoClient
except ImportError:
    MongoClient = None

try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

# ─── Configuration ───────────────────────────────────────────────────────────

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
logger = logging.getLogger("cctv_processor")


def parse_args():
    """Parse command-line arguments with .env fallbacks."""
    parser = argparse.ArgumentParser(
        description="YOLOv8 CCTV Person Detection Pipeline"
    )
    parser.add_argument(
        "--institute-id",
        default=os.getenv("INSTITUTE_ID", "a1b2c3d4-e5f6-7890-abcd-ef1234567890"),
        help="UUID of the institute to monitor",
    )
    parser.add_argument(
        "--stream-url",
        default=os.getenv("CCTV_STREAM_URL"),
        help="MJPEG stream URL (overrides API-provided URL)",
    )
    parser.add_argument(
        "--api-url",
        default=os.getenv("BACKEND_API_URL", "http://localhost:4000/api/v1"),
        help="Backend API base URL",
    )
    parser.add_argument(
        "--mongo-uri",
        default=os.getenv("MONGO_URI", "mongodb://localhost:27017/sih_cctv"),
        help="MongoDB connection URI",
    )
    parser.add_argument(
        "--model",
        default=os.getenv("YOLO_MODEL", "yolov8n.pt"),
        help="YOLOv8 model weights filename",
    )
    parser.add_argument(
        "--confidence",
        type=float,
        default=float(os.getenv("CONFIDENCE_THRESHOLD", "0.40")),
        help="Minimum detection confidence (0.0 – 1.0)",
    )
    parser.add_argument(
        "--interval",
        type=int,
        default=int(os.getenv("CAPTURE_INTERVAL_SECONDS", "30")),
        help="Seconds between frame captures (30–60 recommended)",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Run inference without writing to MongoDB",
    )
    return parser.parse_args()


# ─── YOLOv8 Model Loader ────────────────────────────────────────────────────

def load_yolo_model(model_name: str):
    """
    Load a YOLOv8 model. Falls back to a stub if ultralytics isn't installed
    or the model weights aren't available (useful for CI / dry-run testing).
    """
    try:
        from ultralytics import YOLO

        logger.info(f"Loading YOLOv8 model: {model_name}")
        model = YOLO(model_name)
        logger.info("YOLOv8 model loaded successfully.")
        return model
    except Exception as e:
        logger.warning(
            f"Could not load YOLOv8 model ({e}). "
            "Using MOCK detector — all frames will report 0 detections."
        )
        return None


# ─── MJPEG Stream Frame Capture ─────────────────────────────────────────────

def capture_frame_from_mjpeg(stream_url: str, timeout: int = 10):
    """
    Pull a single JPEG frame from an MJPEG (multipart/x-mixed-replace) stream.
    Uses OpenCV's VideoCapture for robust MJPEG handling.
    Returns a BGR numpy array or None on failure.
    """
    if cv2 is None:
        logger.warning("OpenCV (cv2) not installed. Run 'pip install -r requirements.txt' to enable live camera frame processing.")
        return None

    logger.info(f"Capturing frame from: {stream_url}")
    cap = None
    try:
        cap = cv2.VideoCapture(stream_url)
        if not cap.isOpened():
            logger.error("Failed to open MJPEG stream.")
            return None

        # Set a read timeout via grab + retrieve
        cap.set(cv2.CAP_PROP_OPEN_TIMEOUT_MSEC, timeout * 1000)
        cap.set(cv2.CAP_PROP_READ_TIMEOUT_MSEC, timeout * 1000)

        ret, frame = cap.read()
        if not ret or frame is None:
            logger.error("Failed to read frame from stream.")
            return None

        logger.info(f"Frame captured: {frame.shape[1]}x{frame.shape[0]} px")
        return frame

    except Exception as e:
        logger.error(f"Stream capture error: {e}")
        return None
    finally:
        if cap is not None:
            cap.release()


# ─── Backend API Calls ──────────────────────────────────────────────────────

def fetch_live_session(api_url: str, institute_id: str) -> dict | None:
    """
    Query the backend GET /api/v1/cctv/live-session/:instituteId
    to get NGO metadata, inspector status, and latest AI telemetry.
    Uses requests or built-in urllib.
    """
    url = f"{api_url}/cctv/live-session/{institute_id}"
    try:
        if requests is not None:
            resp = requests.get(url, timeout=10)
            resp.raise_for_status()
            payload = resp.json()
        else:
            import urllib.request
            import json
            req = urllib.request.Request(url, headers={"User-Agent": "CCTV-Processor/1.0"})
            with urllib.request.urlopen(req, timeout=10) as resp:
                payload = json.loads(resp.read().decode())

        if payload.get("success"):
            return payload["data"]
        else:
            logger.warning(f"API returned failure: {payload.get('error')}")
            return None
    except Exception as e:
        logger.warning(f"Backend API fetch notice ({e}). Proceeding with defaults.")
        return None


# ─── YOLOv8 Person Detection ────────────────────────────────────────────────

def detect_persons(model, frame: np.ndarray, confidence: float) -> tuple[int, float]:
    """
    Run YOLOv8 inference on a frame, filtering for class 0 (person).
    Returns (total_count, average_confidence).
    """
    if model is None:
        # Mock mode — return 0 detections
        return 0, 0.0

    results = model(frame, classes=[0], conf=confidence, verbose=False)

    detections = results[0].boxes
    count = len(detections)

    if count == 0:
        return 0, 0.0

    avg_conf = float(detections.conf.mean())
    logger.info(f"Detected {count} person(s), avg confidence: {avg_conf:.3f}")
    return count, avg_conf


# ─── MongoDB Logging ────────────────────────────────────────────────────────

def get_mongo_collection(mongo_uri: str):
    """Connect to MongoDB and return the ai_anomaly_logs collection."""
    try:
        client = MongoClient(mongo_uri, serverSelectionTimeoutMS=5000)
        # Force a connection test
        client.admin.command("ping")
        db = client.get_database()  # uses DB name from URI
        logger.info(f"Connected to MongoDB: {db.name}")
        return db["ai_anomaly_logs"]
    except Exception as e:
        logger.error(f"MongoDB connection failed: {e}")
        return None


def log_to_mongo(
    collection,
    institute_id: str,
    ai_detected_count: int,
    adjusted_headcount: int,
    inspector_on_site: bool,
    inspector_name: str | None,
    confidence_avg: float,
):
    """Insert an AI anomaly log document into MongoDB."""
    if collection is None:
        logger.warning("MongoDB collection unavailable — skipping log.")
        return

    doc = {
        "institute_id": institute_id,
        "ai_detected_count": ai_detected_count,
        "adjusted_headcount": adjusted_headcount,
        "inspector_on_site": inspector_on_site,
        "inspector_name": inspector_name,
        "confidence_avg": round(confidence_avg, 4),
        "frame_snapshot_url": None,
        "timestamp": datetime.now(timezone.utc),
    }

    result = collection.insert_one(doc)
    logger.info(f"Logged to MongoDB: _id={result.inserted_id}")


def push_telemetry_to_api(
    api_url: str,
    institute_id: str,
    ai_detected_count: int,
    adjusted_headcount: int,
    inspector_on_site: bool,
    confidence_avg: float,
):
    """Post live detection telemetry directly to Express backend so dashboard updates instantly."""
    url = f"{api_url}/cctv/telemetry"
    payload = {
        "institute_id": institute_id,
        "ai_detected_count": ai_detected_count,
        "adjusted_headcount": adjusted_headcount,
        "inspector_on_site": inspector_on_site,
        "confidence_avg": round(confidence_avg, 4),
    }
    try:
        if requests is not None:
            requests.post(url, json=payload, timeout=5)
        else:
            import urllib.request
            import json
            req = urllib.request.Request(
                url,
                data=json.dumps(payload).encode("utf-8"),
                headers={"Content-Type": "application/json"},
            )
            urllib.request.urlopen(req, timeout=5)
        logger.info(f"Live telemetry broadcast to backend: {adjusted_headcount} person(s)")
    except Exception as e:
        logger.warning(f"Could not broadcast telemetry to backend: {e}")


# ─── Main Processing Loop ───────────────────────────────────────────────────

def run_pipeline(args):
    """Main loop: capture → detect → adjust → log, repeating at interval."""
    logger.info("=" * 70)
    logger.info("CCTV-AI-Inspector Pipeline Starting")
    logger.info(f"  Institute ID : {args.institute_id}")
    logger.info(f"  API URL      : {args.api_url}")
    logger.info(f"  Model        : {args.model}")
    logger.info(f"  Confidence   : {args.confidence}")
    logger.info(f"  Interval     : {args.interval}s")
    logger.info(f"  Dry Run      : {args.dry_run}")
    logger.info("=" * 70)

    # Load YOLOv8 model
    model = load_yolo_model(args.model)

    # Connect to MongoDB
    mongo_collection = None
    if not args.dry_run:
        mongo_collection = get_mongo_collection(args.mongo_uri)

    # Resolve CCTV stream URL
    stream_url = args.stream_url  # CLI / env override

    backoff = 1  # exponential backoff for stream failures (seconds)
    max_backoff = 120
    cycle = 0

    while True:
        cycle += 1
        logger.info(f"\n{'─' * 50} Cycle {cycle} {'─' * 50}")

        try:
            # ── Step 1: Query backend for live session data ──────────────
            session = fetch_live_session(args.api_url, args.institute_id)

            is_inspector_present = False
            inspector_name = None

            if session:
                inspector_data = session.get("inspector", {})
                is_inspector_present = inspector_data.get(
                    "is_inspector_present", False
                )
                inspector_name = inspector_data.get("inspector_name")

                # Use API-provided stream URL if no CLI override
                if not stream_url:
                    institute_data = session.get("institute", {})
                    stream_url = institute_data.get("cctv_url")

                logger.info(
                    f"Inspector present: {is_inspector_present}"
                    + (f" ({inspector_name})" if inspector_name else "")
                )

            if not stream_url:
                logger.error(
                    "No CCTV stream URL available. "
                    "Set --stream-url or configure cctv_url in the database."
                )
                time.sleep(min(backoff, max_backoff))
                backoff = min(backoff * 2, max_backoff)
                continue

            # ── Step 2: Capture a frame ──────────────────────────────────
            frame = capture_frame_from_mjpeg(stream_url)

            if frame is None:
                logger.warning("Frame capture failed. Backing off…")
                time.sleep(min(backoff, max_backoff))
                backoff = min(backoff * 2, max_backoff)
                continue

            # Reset backoff on successful capture
            backoff = 1

            # ── Step 3: Run YOLOv8 person detection ─────────────────────
            total_detected, avg_confidence = detect_persons(
                model, frame, args.confidence
            )

            # ── Step 4: Adjust headcount for inspector presence ─────────
            if is_inspector_present:
                adjusted_headcount = max(0, total_detected - 1)
                logger.info(
                    f"Adjusted headcount: {total_detected} - 1 (inspector) "
                    f"= {adjusted_headcount}"
                )
            else:
                adjusted_headcount = total_detected
                logger.info(f"Headcount (no inspector adjustment): {adjusted_headcount}")

            # ── Step 5: Broadcast to backend for live dashboard HUD ──────
            push_telemetry_to_api(
                api_url=args.api_url,
                institute_id=args.institute_id,
                ai_detected_count=total_detected,
                adjusted_headcount=adjusted_headcount,
                inspector_on_site=is_inspector_present,
                confidence_avg=avg_confidence,
            )

            # ── Step 6: Log to MongoDB ──────────────────────────────────
            if args.dry_run:
                logger.info("[DRY RUN] Would log to MongoDB:")
                logger.info(
                    f"  ai_detected_count={total_detected}, "
                    f"adjusted_headcount={adjusted_headcount}, "
                    f"inspector_on_site={is_inspector_present}, "
                    f"inspector_name={inspector_name}, "
                    f"confidence_avg={avg_confidence:.4f}"
                )
            else:
                log_to_mongo(
                    collection=mongo_collection,
                    institute_id=args.institute_id,
                    ai_detected_count=total_detected,
                    adjusted_headcount=adjusted_headcount,
                    inspector_on_site=is_inspector_present,
                    inspector_name=inspector_name,
                    confidence_avg=avg_confidence,
                )

        except KeyboardInterrupt:
            logger.info("\nShutdown requested. Exiting gracefully.")
            sys.exit(0)
        except Exception as e:
            logger.error(f"Unexpected error in cycle {cycle}: {e}", exc_info=True)

        # ── Wait for next cycle ──────────────────────────────────────────
        logger.info(f"Next capture in {args.interval}s…")
        try:
            time.sleep(args.interval)
        except KeyboardInterrupt:
            logger.info("\nShutdown requested. Exiting gracefully.")
            sys.exit(0)


# ─── Entry Point ─────────────────────────────────────────────────────────────

if __name__ == "__main__":
    args = parse_args()
    run_pipeline(args)
