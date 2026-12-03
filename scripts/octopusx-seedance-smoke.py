"""One OctopusX Seedance 2.5 test. Reruns resume the existing task only."""
import argparse
import json
import os
from pathlib import Path
import subprocess
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument("--duration", type=int, choices=(15, 30), default=15)
parser.add_argument("--attempt", choices=("original", "new-key"), default="original")
args = parser.parse_args()
suffix = "" if args.attempt == "original" else "-new-key"
OUT = ROOT / "generated-artifacts" / f"octopusx-seedance-{args.duration}s{suffix}"
OUT.mkdir(parents=True, exist_ok=True)
STATE = OUT / "request.json"
def smoke_key():
    # A smoke test uses one configured key only; it never rotates an accepted task.
    primary = [value.strip() for value in os.environ.get("OCTOPUSX_API_KEY", "").replace(",", "\n").splitlines() if value.strip()]
    try:
        extra = json.loads(os.environ.get("OCTOPUSX_API_KEYS_JSON", "") or "[]")
        if not isinstance(extra, list):
            raise ValueError()
        keys = primary + extra
        if not keys or any(not isinstance(value, str) or len(value.strip()) < 8 or any(ch.isspace() for ch in value.strip()) for value in keys):
            raise ValueError()
        return keys[0].strip()
    except (ValueError, TypeError):
        raise RuntimeError("OctopusX key configuration invalid; credentials withheld") from None


KEY = smoke_key()
BASE = "https://octopusx.ai/v1/video/generations"


def save(state):
    temp = STATE.with_suffix(".tmp")
    temp.write_text(json.dumps(state, indent=2))
    temp.replace(STATE)


def api(url, payload=None):
    if urllib.parse.urlsplit(url).netloc != "octopusx.ai":
        raise RuntimeError("Refusing to send credentials to another host")
    request = urllib.request.Request(url, headers={
        "Authorization": "Bearer " + KEY,
        "User-Agent": "Mozilla/5.0",
        "Accept": "application/json",
        "Content-Type": "application/json",
    }, data=json.dumps(payload).encode() if payload is not None else None)
    with urllib.request.urlopen(request, timeout=90) as response:
        return json.load(response)


def layers(response):
    current = response
    while isinstance(current, dict):
        yield current
        current = current.get("data")


def task_id(response):
    for layer in layers(response):
        value = layer.get("task_id") or layer.get("id")
        if value:
            return str(value)
    return None


def video_url(response):
    for layer in layers(response):
        content = layer.get("content")
        if isinstance(content, dict) and content.get("video_url"):
            return content["video_url"]
        if layer.get("video_url"):
            return layer["video_url"]
    return None


def task_status(response):
    statuses = [
        layer.get("status") or layer.get("task_status")
        for layer in layers(response)
    ]
    return next((value.lower() for value in reversed(statuses) if isinstance(value, str)), None)


if STATE.exists():
    state = json.loads(STATE.read_text())
else:
    state = {
        "created_at": time.time(),
        "submit_attempted": False,
        "payload": {
            "model": "seedance-2.5",
            "content": [{
                "type": "text",
                "text": "A slow cinematic push-in on a white lighthouse at dusk, "
                        "ocean waves breaking below, warm light from the lighthouse, "
                        "realistic natural motion, continuous shot, no text.",
            }],
            "metadata": {
                "duration": args.duration,
                "resolution": "480p",
                "ratio": "16:9",
                "generate_audio": True,
            },
        },
    }
    save(state)

if not state.get("task_id"):
    if state["submit_attempted"]:
        raise SystemExit("Submit was already attempted. Investigate; never auto-resubmit.")
    state["submit_attempted"] = True
    save(state)
    try:
        state["response"] = api(BASE, state["payload"])
    except urllib.error.HTTPError as error:
        state["submit_http_status"] = error.code
        raw = error.read(20000).decode().replace(KEY, "[REDACTED]")
        try:
            state["submit_error"] = json.loads(raw)
        except ValueError:
            state["submit_error"] = {"message": "Non-JSON error response withheld"}
        save(state)
        print(json.dumps({"http_status": error.code, "error": state["submit_error"]}), flush=True)
        raise SystemExit(1)
    state["task_id"] = task_id(state["response"])
    state["accepted_at"] = time.time()
    save(state)
    print("SUBMIT", json.dumps(state["response"]).replace(KEY, "[REDACTED]")[:7000], flush=True)
    if not state["task_id"]:
        raise SystemExit("No task ID in submit response; stopped without resubmitting.")

deadline = time.monotonic() + 1500
while not video_url(state["response"]):
    status = task_status(state["response"])
    if status in ("failed", "cancelled", "canceled", "error", "expired"):
        print("TERMINAL_ERROR", json.dumps(state["response"]).replace(KEY, "[REDACTED]")[:7000], flush=True)
        raise SystemExit(1)
    if time.monotonic() > deadline:
        raise SystemExit("Polling deadline reached; rerun to resume, not generate again.")
    time.sleep(12)
    try:
        state["response"] = api(BASE + "/" + urllib.parse.quote(state["task_id"], safe=""))
    except urllib.error.HTTPError as error:
        if error.code == 429 or error.code >= 500:
            continue
        raise SystemExit(f"Status read HTTP {error.code}; stopped without resubmitting.")
    except (TimeoutError, urllib.error.URLError):
        continue
    save(state)
    print("STATUS", json.dumps({
        "status": task_status(state["response"]),
        "elapsed_seconds": round(time.time() - state["accepted_at"]),
    }), flush=True)
    if task_status(state["response"]) in ("completed", "succeeded", "success") and not video_url(state["response"]):
        print("UNPARSED_RESULT", json.dumps(state["response"]).replace(KEY, "[REDACTED]")[:7000], flush=True)
        raise SystemExit("Completed response needs inspection; never resubmit.")

state.setdefault("finished_at", time.time())
save(state)
media = video_url(state["response"])
if urllib.parse.urlsplit(media).scheme != "https":
    raise SystemExit("Result URL is not HTTPS; inspect without forwarding credentials.")
video = OUT / f"seedance-2.5-{state['payload']['metadata']['duration']}s-480p.mp4"
request = urllib.request.Request(media, headers={"User-Agent": "Mozilla/5.0"})
with urllib.request.urlopen(request, timeout=90) as response, video.open("wb") as output:
    while chunk := response.read(1024 * 1024):
        output.write(chunk)
probe = subprocess.run([
    "ffprobe", "-v", "error", "-show_entries",
    "format=duration,size:stream=codec_type,codec_name,width,height,r_frame_rate",
    "-of", "json", str(video),
], capture_output=True, text=True, check=True)
state["media_probe"] = json.loads(probe.stdout)
save(state)
print("MEDIA", probe.stdout, flush=True)
print("FINAL_RESPONSE", json.dumps(state["response"]).replace(KEY, "[REDACTED]")[:7000], flush=True)
print("FILE", str(video.relative_to(ROOT)), flush=True)
