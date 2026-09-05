"""
============================================================================
Live CCTV YOLOv8 Vision Engine & MJPEG Streamer
============================================================================
Pulls a real stream (YouTube live, RTSP, MJPEG, or any URL supported by
yt-dlp / OpenCV VideoCapture), runs YOLOv8 person detection on every frame,
serves annotated video as MJPEG over HTTP (:8082/stream), and pushes live
headcount telemetry to the dashboard FastAPI backend.

Usage examples
--------------
  # YouTube live URL (default: Market Square West Live Cam)
  python run_live_detector.py

  # Custom YouTube / any URL
  python run_live_detector.py --source "https://www.youtube.com/watch?v=VsuSbXPN93o"

  # Local webcam
  python run_live_detector.py --source 0

  # RTSP / direct MJPEG
  python run_live_detector.py --source "rtsp://192.168.1.10:554/stream"
============================================================================
"""

import os
import sys
import time
import argparse
import threading
import json
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from pathlib import Path

# ── Paths ────────────────────────────────────────────────────────────────────
BASE_DIR = Path(__file__).resolve().parent
WEIGHTS_PATH = BASE_DIR / "ai_engine" / "yolov8n.pt"

# ── Shared frame state ───────────────────────────────────────────────────────
current_frame_jpeg = None
frame_lock = threading.Lock()
current_source_url = "http://192.168.0.194:8080/video"
latest_telemetry: dict = {
    "cameraId": "CAM-AI-ENGINE",
    "realCount": 0,
    "confidenceAvg": 0.0,
    "boxes": [],
    "fps": 0.0,
    "status": "waiting_for_camera",
    "message": "AI Engine ready · Waiting for camera stream",
    "source": "phone_ip_webcam",
    "sourceUrl": "http://192.168.0.194:8080/video",
    "timestamp": "",
}


def create_standby_frame(source_url: str, message: str = "Waiting for IP Webcam...") -> bytes:
    """Generate a clean dark diagnostic frame when camera stream is connecting."""
    import numpy as np
    import cv2
    img = np.zeros((360, 640, 3), dtype=np.uint8)
    for y in range(360):
        c = int(18 + (y / 360) * 12)
        img[y, :] = (c + 6, c + 2, c)

    # Header bar
    cv2.rectangle(img, (0, 0), (640, 38), (15, 23, 42), -1)
    cv2.circle(img, (20, 19), 6, (0, 220, 100), -1)
    cv2.putText(img, "AI VISION ENGINE (YOLOv8) - ACTIVE", (36, 25), cv2.FONT_HERSHEY_SIMPLEX, 0.50, (255, 255, 255), 1)

    # Status box
    cv2.rectangle(img, (40, 75), (600, 285), (30, 41, 59), -1)
    cv2.rectangle(img, (40, 75), (600, 285), (71, 85, 105), 1)

    cv2.putText(img, message, (65, 125), cv2.FONT_HERSHEY_SIMPLEX, 0.62, (255, 255, 255), 2)
    cv2.putText(img, f"Target stream: {source_url}", (65, 168), cv2.FONT_HERSHEY_SIMPLEX, 0.46, (148, 163, 184), 1)
    cv2.putText(img, "Action: Open 'IP Webcam' on phone -> tap 'Start server'", (65, 210), cv2.FONT_HERSHEY_SIMPLEX, 0.44, (110, 231, 183), 1)
    cv2.putText(img, "Make sure phone & PC are on the same Wi-Fi network", (65, 238), cv2.FONT_HERSHEY_SIMPLEX, 0.40, (148, 163, 184), 1)
    cv2.putText(img, f"Heartbeat: {time.strftime('%H:%M:%S UTC', time.gmtime())}", (65, 268), cv2.FONT_HERSHEY_SIMPLEX, 0.38, (100, 116, 139), 1)

    _, jpeg = cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, 80])
    return jpeg.tobytes()


def start_heartbeat_thread(api_url: str):
    """Periodically push telemetry to dashboard so UI knows AI engine is alive."""
    def loop():
        import requests
        while True:
            try:
                with frame_lock:
                    payload = dict(latest_telemetry)
                payload["timestamp"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
                for target in (api_url, "http://localhost:3000/api/cctv/telemetry"):
                    try:
                        requests.post(target, json=payload, timeout=0.8)
                    except Exception:
                        pass
            except Exception:
                pass
            time.sleep(1.0)

    t = threading.Thread(target=loop, daemon=True)
    t.start()


import re

# ── Stream resolver (AXIS camera / YouTube / RTSP) ───────────────────────────

def resolve_stream_url(source: str) -> str:
    """
    If *source* is an AXIS camera web interface URL or YouTube URL, extract the
    best direct stream URL for OpenCV.
    """
    if isinstance(source, int) or (isinstance(source, str) and source.isdigit()):
        return source  # webcam index

    if isinstance(source, str):
        # Android IP Webcam URL -> direct /video stream
        if ":8080" in source:
            clean = source.rstrip("/")
            if not clean.endswith("/video") and not clean.endswith("/shot.jpg"):
                direct_cam = clean + "/video"
                print(f"[IP Webcam] Resolved camera web URL to direct video stream: {direct_cam}")
                return direct_cam

        # AXIS camera web URL -> direct MJPEG stream
        if "/view/index.shtml" in source or "/view/view.shtml" in source or ":8082/view/" in source:
            direct_axis = re.sub(r"/view/.*\.shtml.*", "/mjpg/video.mjpg", source)
            print(f"[AXIS] Converting web URL to direct MJPEG stream: {direct_axis}")
            return direct_axis

    if "youtube.com" in str(source) or "youtu.be" in str(source) or "twitch.tv" in str(source):
        try:
            import yt_dlp
            print(f"[yt-dlp] Resolving stream URL for: {source}")
            ydl_opts = {
                "quiet": True,
                "no_warnings": True,
            }
            with yt_dlp.YoutubeDL(ydl_opts) as ydl:
                info = ydl.extract_info(source, download=False, process=False)
                formats = info.get("formats") or []
                best = None
                for fmt in formats:
                    url = fmt.get("url") or fmt.get("manifest_url")
                    if not url:
                        continue
                    if fmt.get("vcodec") != "none":
                        best = url
                        break
                direct_url = best
                if direct_url:
                    print(f"[yt-dlp] Resolved -> {direct_url[:80]}...")
                    return direct_url
        except Exception as e:
            print(f"[yt-dlp] ERROR: {e}")
    return source


# ── MJPEG HTTP Server ─────────────────────────────────────────────────────────

class MJPEGStreamHandler(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path in ("/", "/stream", "/live"):
            self.send_response(200)
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Cache-Control", "no-cache, private")
            self.send_header("Content-Type", "multipart/x-mixed-replace; boundary=frame")
            self.end_headers()
            while True:
                with frame_lock:
                    frame = current_frame_jpeg
                if frame is None:
                    frame = create_standby_frame(current_source_url, "Waiting for IP Webcam stream...")
                try:
                    header = f"--frame\r\nContent-Type: image/jpeg\r\nContent-Length: {len(frame)}\r\n\r\n".encode("utf-8")
                    self.wfile.write(header + frame + b"\r\n")
                except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError, OSError):
                    break
                time.sleep(0.08 if current_frame_jpeg is None else 0.04)

        elif self.path in ("/snapshot", "/frame.jpg"):
            with frame_lock:
                frame = current_frame_jpeg
            if frame is None:
                frame = create_standby_frame(current_source_url, "Waiting for IP Webcam stream...")
            self.send_response(200)
            self.send_header("Content-Type", "image/jpeg")
            self.send_header("Content-Length", str(len(frame)))
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Cache-Control", "no-cache")
            self.end_headers()
            try:
                self.wfile.write(frame)
            except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError, OSError):
                pass
            else:
                self.send_response(503)
                self.end_headers()

        elif self.path == "/status":
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Cache-Control", "no-cache")
            self.end_headers()
            try:
                self.wfile.write(json.dumps(latest_telemetry).encode("utf-8"))
            except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError, OSError):
                pass
        else:
            self.send_response(404)
            self.end_headers()

    def log_message(self, format, *args):
        pass  # suppress access logs


def start_mjpeg_server(port: int = 8082):
    server = ThreadingHTTPServer(("0.0.0.0", port), MJPEGStreamHandler)
    print(f"[CCTV Streamer] MJPEG live video -> http://localhost:{port}/stream", flush=True)
    print(f"[CCTV Streamer] Telemetry status -> http://localhost:{port}/status", flush=True)
    print(f"[CCTV Streamer] Snapshot preview -> http://localhost:{port}/snapshot", flush=True)
    server.serve_forever()


# ── FFmpeg discovery ──────────────────────────────────────────────────────────

def find_ffmpeg() -> str | None:
    """Find an ffmpeg binary — check PATH first, then imageio_ffmpeg bundled copy."""
    import shutil
    path = shutil.which("ffmpeg")
    if path:
        return path
    try:
        import imageio_ffmpeg
        path = imageio_ffmpeg.get_ffmpeg_exe()
        if path and Path(path).is_file():
            return path
    except Exception:
        pass
    return None


# ── FFmpeg subprocess frame reader (for HLS / m3u8 streams) ──────────────────

class FFmpegReader:
    """
    Opens an HLS (or any ffmpeg-supported) URL via subprocess and reads raw
    BGR24 frames from stdout.  This lets us consume YouTube live streams on
    Windows without requiring ffmpeg on the system PATH.
    """

    def __init__(self, url: str, ffmpeg_path: str, width: int = 640, height: int = 360):
        import subprocess
        self.width = width
        self.height = height
        self.frame_bytes = width * height * 3  # BGR24

        cmd = [
            ffmpeg_path,
            "-loglevel", "warning",
            "-reconnect", "1",
            "-reconnect_streamed", "1",
            "-reconnect_delay_max", "5",
            "-i", url,
            "-f", "rawvideo",
            "-pix_fmt", "bgr24",
            "-s", f"{width}x{height}",
            "-an",       # drop audio
            "-sn",       # drop subtitles
            "-",         # output to stdout
        ]
        self.proc = subprocess.Popen(
            cmd,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            bufsize=self.frame_bytes * 2,
        )

    def read(self):
        """Returns (success: bool, frame: np.ndarray | None)."""
        import numpy as np
        raw = self.proc.stdout.read(self.frame_bytes)
        if len(raw) != self.frame_bytes:
            return False, None
        frame = np.frombuffer(raw, dtype=np.uint8).reshape((self.height, self.width, 3)).copy()
        return True, frame

    def release(self):
        try:
            self.proc.kill()
        except Exception:
            pass

    def isOpened(self):
        return self.proc.poll() is None


# ── Main detection loop ───────────────────────────────────────────────────────

def run_detection_loop(
    source,
    api_url: str = "http://localhost:8000/api/cctv/telemetry",
    camera_id: str = "CAM-YT-MARKET-WEST",
):
    global current_frame_jpeg, latest_telemetry

    import cv2
    import numpy as np
    from ultralytics import YOLO
    import requests

    print(f"[YOLOv8] Loading weights from: {WEIGHTS_PATH}")
    model = YOLO(str(WEIGHTS_PATH))
    print("[YOLOv8] Model ready.")

    # Resolve YouTube / yt-dlp sources to a direct URL
    resolved = resolve_stream_url(source)
    is_hls = isinstance(resolved, str) and (".m3u8" in resolved or "manifest" in resolved or "googlevideo" in resolved)

    if is_hls:
        # HLS streams need ffmpeg subprocess — OpenCV can't read m3u8 without
        # system ffmpeg, so we pipe through imageio_ffmpeg's bundled binary.
        ffmpeg_path = find_ffmpeg()
        if not ffmpeg_path:
            print("[ERROR] ffmpeg not found. Install it or run: pip install imageio[ffmpeg]")
            sys.exit(1)
        print(f"[Capture] Using ffmpeg: {ffmpeg_path}")
        print(f"[Capture] Opening HLS stream via ffmpeg subprocess...")
        cap = FFmpegReader(resolved, ffmpeg_path, width=640, height=360)
    elif isinstance(resolved, int):
        print(f"[Capture] Opening webcam device {resolved}...")
        cap = cv2.VideoCapture(resolved)
    else:
        print(f"[Capture] Opening stream: {resolved}")
        cap = cv2.VideoCapture(resolved)

    def is_stream_online(target_url):
        if not isinstance(target_url, str) or not target_url.startswith("http"):
            return True
        try:
            from urllib.parse import urlparse
            import socket
            parsed = urlparse(target_url)
            host = parsed.hostname or "127.0.0.1"
            port = parsed.port or (8080 if ":8080" in target_url else 80)
            s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
            s.settimeout(0.8)
            s.connect((host, port))
            s.close()
            return True
        except Exception:
            return False

    global current_source_url
    current_source_url = str(resolved)

    cap = None
    retry_count = 0
    while True:
        if not is_stream_online(resolved):
            retry_count += 1
            print(f"[Capture] Waiting for IP webcam at {resolved} to become reachable (attempt {retry_count}, retrying in 2s)...", flush=True)
            with frame_lock:
                latest_telemetry["status"] = "waiting_for_camera"
                latest_telemetry["message"] = f"Camera at {resolved} offline. Start IP Webcam server."
            time.sleep(2)
            continue

        print(f"[Capture] Opening stream: {resolved}...", flush=True)
        if is_hls:
            cap = FFmpegReader(resolved, find_ffmpeg(), width=640, height=360)
        elif isinstance(resolved, int):
            cap = cv2.VideoCapture(resolved)
        else:
            cap = cv2.VideoCapture(resolved)

        if cap.isOpened():
            print(f"[Capture] Stream opened successfully.", flush=True)
            with frame_lock:
                latest_telemetry["status"] = "connected"
                latest_telemetry["message"] = "Camera connected · Streaming"
            break

        print(f"[Capture] Failed to open stream at {resolved}. Retrying in 2s...", flush=True)
        time.sleep(2)

    fps_timer = time.time()
    frames_processed = 0
    fps = 0.0
    last_post_time = 0.0

    while True:
        ret, frame = cap.read()
        if not ret or frame is None:
            print("[Capture] Frame read failed -- reconnecting in 2s...", flush=True)
            cap.release()
            with frame_lock:
                current_frame_jpeg = None
                latest_telemetry["status"] = "reconnecting"
            time.sleep(2)
            while True:
                if not is_stream_online(resolved):
                    time.sleep(2)
                    continue
                if is_hls:
                    cap = FFmpegReader(resolved, find_ffmpeg(), width=640, height=360)
                elif isinstance(resolved, int):
                    cap = cv2.VideoCapture(resolved)
                else:
                    cap = cv2.VideoCapture(resolved)
                if cap.isOpened():
                    break
                time.sleep(2)
            continue

        # ── YOLOv8 person detection (class 0) ──────────────────────────────
        results = model(frame, classes=[0], conf=0.35, verbose=False)
        boxes_out = []
        conf_sum = 0.0

        for box in results[0].boxes:
            conf = float(box.conf[0])
            xyxy = box.xyxy[0].cpu().numpy().astype(int)
            x1, y1, x2, y2 = xyxy
            boxes_out.append({"x1": int(x1), "y1": int(y1), "x2": int(x2), "y2": int(y2),
                               "conf": round(conf, 3), "label": "Person"})
            conf_sum += conf
            # Draw bounding box
            cv2.rectangle(frame, (x1, y1), (x2, y2), (0, 220, 120), 2)
            label = f"Person {int(conf * 100)}%"
            (lw, lh), _ = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, 0.5, 1)
            cv2.rectangle(frame, (x1, y1 - 20), (x1 + lw + 6, y1), (0, 200, 100), -1)
            cv2.putText(frame, label, (x1 + 3, y1 - 5), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 0, 0), 1)

        real_count = len(boxes_out)
        avg_conf = round(conf_sum / max(1, real_count), 3)

        # ── FPS calculation ─────────────────────────────────────────────────
        frames_processed += 1
        now = time.time()
        if now - fps_timer >= 1.0:
            fps = round(frames_processed / (now - fps_timer), 1)
            fps_timer = now
            frames_processed = 0

        # ── HUD overlay ─────────────────────────────────────────────────────
        cv2.rectangle(frame, (0, 0), (frame.shape[1], 38), (15, 23, 42), -1)
        cv2.circle(frame, (18, 19), 7, (0, 220, 100), -1)
        hud = (f"YOLOv8 LIVE  |  Cam: {camera_id}  |  "
               f"People: {real_count}  |  Conf: {int(avg_conf * 100)}%  |  {fps} FPS")
        cv2.putText(frame, hud, (34, 25), cv2.FONT_HERSHEY_SIMPLEX, 0.50, (255, 255, 255), 1)

        # ── Encode to JPEG and publish ──────────────────────────────────────
        _, jpeg = cv2.imencode(".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, 80])
        with frame_lock:
            current_frame_jpeg = jpeg.tobytes()

        # ── Update in-process telemetry ─────────────────────────────────────
        latest_telemetry = {
            "cameraId": camera_id,
            "realCount": real_count,
            "confidenceAvg": avg_conf,
            "boxes": boxes_out,
            "fps": fps,
            "timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
            "source": "phone_ip_webcam" if "192.168" in str(source) else ("axis_211_live" if "93.87.72.254" in str(source) else "stream"),
            "sourceUrl": str(source),
        }

        # ── Push telemetry to dashboards every 1.5 s ─────────────────────
        if now - last_post_time > 1.5:
            last_post_time = now
            payload = {
                "cameraId": camera_id,
                "realCount": real_count,
                "confidenceAvg": avg_conf,
                "boxes": boxes_out,
                "fps": fps,
                "source": "phone_ip_webcam" if "192.168" in str(source) else ("axis_211_live" if "93.87.72.254" in str(source) else "yolov8_detector"),
                "sourceUrl": str(source),
            }
            # Target FastAPI backend + Next.js dashboard
            target_urls = set([api_url, "http://localhost:3000/api/cctv/telemetry"])
            for target in target_urls:
                try:
                    requests.post(target, json=payload, timeout=1.0)
                except Exception:
                    pass  # Service may not be running; non-fatal

        time.sleep(0.02)  # ~50 FPS cap to not hammer CPU


# ── Entry point ───────────────────────────────────────────────────────────────

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Live CCTV YOLOv8 Vision Streamer")
    default_source = os.getenv("CCTV_SOURCE") or os.getenv("CCTV_STREAM_SOURCE") or "http://192.168.0.194:8080/video"
    parser.add_argument(
        "--source",
        default=default_source,
        help="Stream source: IP Webcam URL (http://192.168.x.x:8080/video), AXIS camera URL, RTSP, or webcam",
    )
    parser.add_argument("--port", type=int, default=8082, help="MJPEG HTTP server port")
    parser.add_argument(
        "--api-url",
        default="http://localhost:8000/api/cctv/telemetry",
        help="Dashboard FastAPI telemetry endpoint",
    )
    parser.add_argument(
        "--camera-id",
        default="CAM-PHONE-LIVE",
        help="Camera identifier shown in the dashboard",
    )
    args = parser.parse_args()

    # If the user passed a numeric string for webcam index, convert it
    cam_src = int(args.source) if str(args.source).isdigit() else args.source

    # Start MJPEG HTTP server in background
    server_thread = threading.Thread(
        target=start_mjpeg_server, args=(args.port,), daemon=True
    )
    server_thread.start()

    # Start heartbeat thread in background to keep dashboard updated with live telemetry
    start_heartbeat_thread(args.api_url)

    # Run detection loop on main thread (blocks until Ctrl+C)
    run_detection_loop(source=cam_src, api_url=args.api_url, camera_id=args.camera_id)

