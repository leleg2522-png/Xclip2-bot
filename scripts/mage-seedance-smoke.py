"""One paid Mage smoke test; resume polling on rerun, never auto-resubmit."""
import argparse
import json
import os
from pathlib import Path
import random
import re
import subprocess
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument("--duration", choices=("4", "15", "30"), default="4")
parser.add_argument("--model", choices=("seedance-2.5", "seedance-2.5-flash", "cherry-pro"), default="seedance-2.5")
parser.add_argument("--run-label", default="")
parser.add_argument("--max-gems", type=int)
args = parser.parse_args()
if args.run_label and not re.fullmatch(r"[a-zA-Z0-9_-]{1,64}", args.run_label):
    parser.error("Run label must contain only letters, numbers, underscores or hyphens")
if args.model == "cherry-pro" and args.duration == "30":
    parser.error("Cherry Pro supports at most 15 seconds")
ARCHITECTURE = "cherry" if args.model == "cherry-pro" else "seedance"
OUT = ROOT / "generated-artifacts" / (
    f"mage-cherry-pro-test-{args.duration}s"
    if args.model == "cherry-pro" else
    f"mage-seedance-flash-test-{args.duration}s"
    if args.model == "seedance-2.5-flash" else
    "mage-seedance-test" if args.duration == "4" else f"mage-seedance-test-{args.duration}s"
)
if args.run_label:
    OUT = OUT.with_name(OUT.name + "-" + args.run_label)
OUT.mkdir(parents=True, exist_ok=True)
STATE = OUT / "request.json"
KEY = os.environ["MAGE_API_KEY"]
BASE = "https://api.mage.space/v1"


def api(url, body=None, idem=None):
    if urllib.parse.urlsplit(url).netloc != "api.mage.space":
        raise RuntimeError("Refusing to send credentials to another host")
    headers = {"Authorization": "Bearer " + KEY, "Accept": "application/json"}
    if body is not None:
        headers["Content-Type"] = "application/json"
    if idem:
        headers["Idempotency-Key"] = idem
    request = urllib.request.Request(
        url, headers=headers,
        data=json.dumps(body).encode() if body is not None else None,
    )
    with urllib.request.urlopen(request, timeout=60) as response:
        return json.load(response)


def save(state):
    temp = STATE.with_suffix(".tmp")
    temp.write_text(json.dumps(state, indent=2))
    temp.replace(STATE)


def estimate(payload):
    body = {
        "jsonrpc": "2.0", "id": 1, "method": "tools/call",
        "params": {"name": "estimate_cost", "arguments": {
            "architecture": ARCHITECTURE, "config": payload,
        }},
    }
    request = urllib.request.Request(
        "https://mcp.mage.space/mcp",
        data=json.dumps(body).encode(),
        headers={"Authorization": "Bearer " + KEY,
                 "Content-Type": "application/json",
                 "Accept": "application/json, text/event-stream"},
    )
    with urllib.request.urlopen(request, timeout=60) as response:
        raw = response.read().decode()
    if not raw.lstrip().startswith("{"):
        raw = next(line[6:] for line in raw.splitlines() if line.startswith("data: "))
    return json.loads(raw)["result"]["structuredContent"]["estimate"]


if STATE.exists():
    state = json.loads(STATE.read_text())
else:
    state = {
        "idempotency_key": str(uuid.uuid4()),
        "created_at": time.time(),
        "payload": {
            "model_id": args.model,
            "duration": args.duration,
            "resolution": "480p",
            "aspect_ratio": "16:9",
            "prompt": "A slow cinematic push-in on a white lighthouse at dusk, "
                      "ocean waves breaking below, warm light from the lighthouse, "
                      "realistic natural motion, continuous shot, no text.",
        },
        "balance_before": api(BASE + "/account"),
        "submit_attempted": False,
    }
    save(state)

if not state.get("request"):
    if state["submit_attempted"]:
        raise SystemExit("Previous submit has ambiguous outcome; investigate, do not resubmit.")
    if args.max_gems is not None:
        quote = estimate(state["payload"])
        state["cost_estimate"] = quote
        save(state)
        print("ESTIMATE", json.dumps(quote), flush=True)
        if (quote.get("status") != "priced"
                or not isinstance(quote.get("gems"), (int, float))
                or quote["gems"] > args.max_gems
                or not quote.get("enough_gems")
                or quote.get("balance", 0) < quote["gems"]):
            raise SystemExit("Quote exceeds approval or available Gems; no generation submitted.")
    state["submit_attempted"] = True
    save(state)
    try:
        state["request"] = api(
            BASE + f"/{ARCHITECTURE}/generate", state["payload"], state["idempotency_key"]
        )
    except urllib.error.HTTPError as error:
        state["submit_http_status"] = error.code
        # Only keep a structured provider error, never request headers or credentials.
        raw = error.read(20000).decode().replace(KEY, "[REDACTED]")
        try:
            state["submit_error"] = json.loads(raw)
        except ValueError:
            state["submit_error"] = {"message": "Non-JSON error response withheld"}
        save(state)
        print(json.dumps({"http_status": error.code, "error": state["submit_error"]}), flush=True)
        raise SystemExit(1)
    state["accepted_at"] = time.time()
    save(state)

print(json.dumps({
    "request_id": state["request"].get("request_id"),
    "status": state["request"].get("status"),
    "billing": state["request"].get("billing"),
}), flush=True)

deadline = time.monotonic() + 1200
interval = 5
while state["request"]["status"] not in ("completed", "failed", "cancelled"):
    if time.monotonic() > deadline:
        raise SystemExit("Polling deadline reached; rerun to resume this request, not submit.")
    time.sleep(interval + random.random())
    interval = min(15, interval * 1.5)
    try:
        state["request"] = api(state["request"]["status_url"])
    except urllib.error.HTTPError as error:
        if error.code == 429 or error.code >= 500:
            continue
        raise SystemExit(f"Status read HTTP {error.code}; stopped without resubmitting")
    except (TimeoutError, urllib.error.URLError):
        continue
    save(state)
    print(json.dumps({
        "status": state["request"]["status"],
        "elapsed_seconds": round(time.time() - state.get("accepted_at", state["created_at"])),
    }), flush=True)

state["finished_at"] = time.time()
state["balance_after"] = api(BASE + "/account")
save(state)
print(json.dumps({
    "status": state["request"]["status"],
    "billing": state["request"].get("billing"),
    "error": state["request"].get("error"),
    "balance_before": state["balance_before"],
    "balance_after": state["balance_after"],
}), flush=True)
if state["request"]["status"] != "completed":
    raise SystemExit(1)

result = state["request"]["result"]
video = OUT / f"{state['payload']['model_id']}-{state['payload']['duration']}s-480p.mp4"
# Download from the returned media URL without sending the API credential.
media_request = urllib.request.Request(result["url"], headers={
    "User-Agent": "Mozilla/5.0",
    "Referer": "https://www.mage.space/",
})
with urllib.request.urlopen(media_request, timeout=90) as response, video.open("wb") as output:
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
print("FILE", str(video.relative_to(ROOT)), flush=True)
