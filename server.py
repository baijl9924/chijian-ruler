#!/usr/bin/env python3
"""Static file server + secure OpenCode Go multimodal reverse proxy for 尺间 · 86 激光试摆仪."""

import http.server
import json
import os
import urllib.error
import urllib.request
import uuid
from functools import partial
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
DIST_DIR = BASE_DIR / "dist"
ENV_FILE = BASE_DIR / ".env.server"
MAX_BODY_BYTES = 12 * 1024 * 1024  # 12 MB for mobile room & product screenshots


def load_env(path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    if not path.is_file():
        return values
    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        key = k.strip()
        val = v.strip().strip('"').strip("'")
        if key:
            values[key] = val
    return values


ENV = load_env(ENV_FILE)
API_KEY = ENV.get("OPENCODE_API_KEY") or os.environ.get("OPENCODE_API_KEY", "")
UPSTREAM_BASE = (
    ENV.get("OPENCODE_BASE_URL")
    or os.environ.get("OPENCODE_BASE_URL")
    or "https://opencode.ai/inference/go/openai/v1"
).rstrip("/")
MODEL = ENV.get("OPENCODE_MODEL") or os.environ.get("OPENCODE_MODEL") or "minimax-m3.1-flash"
PORT = int(ENV.get("PORT") or os.environ.get("PORT") or "8081")


class ProxyHandler(http.server.SimpleHTTPRequestHandler):
    def _send_json(self, status: int, payload: object, cache_no_store: bool = True) -> None:
        raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        if cache_no_store:
            self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(raw)

    def _send_raw_json(self, status: int, raw: bytes) -> None:
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self) -> None:  # noqa: N802
        clean_path = self.path.split("?", 1)[0]
        if clean_path == "/api/ai/status":
            self._send_json(
                200,
                {
                    "configured": bool(API_KEY.strip()),
                    "provider": "OpenCode Go",
                    "model": MODEL,
                },
            )
            return
        super().do_GET()

    def do_POST(self) -> None:  # noqa: N802
        clean_path = self.path.split("?", 1)[0]
        if clean_path != "/api/ai/chat/completions":
            self._send_json(404, {"error": {"message": "Not Found"}})
            return

        if not API_KEY.strip():
            self._send_json(503, {"error": {"message": "Server AI key is not configured"}})
            return

        try:
            content_length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            self._send_json(400, {"error": {"message": "Invalid Content-Length"}})
            return

        if content_length <= 0:
            self._send_json(400, {"error": {"message": "Empty request body"}})
            return
        if content_length > MAX_BODY_BYTES:
            self._send_json(413, {"error": {"message": "Payload exceeds 12MB limit"}})
            return

        raw_body = self.rfile.read(content_length)
        try:
            body = json.loads(raw_body.decode("utf-8"))
        except Exception:
            self._send_json(400, {"error": {"message": "Invalid JSON payload"}})
            return

        if not isinstance(body, dict):
            self._send_json(400, {"error": {"message": "JSON body must be an object"}})
            return

        body["model"] = MODEL
        forward_bytes = json.dumps(body, ensure_ascii=False).encode("utf-8")

        session_id = (
            self.headers.get("x-opencode-session")
            or f"ses_cj_{uuid.uuid4().hex[:12]}"
        )
        upstream_url = f"{UPSTREAM_BASE}/chat/completions"
        req = urllib.request.Request(
            upstream_url,
            data=forward_bytes,
            method="POST",
            headers={
                "Authorization": f"Bearer {API_KEY}",
                "Content-Type": "application/json",
                "x-opencode-session": session_id,
                "User-Agent": "chijian-ruler-proxy/1.0",
            },
        )

        try:
            with urllib.request.urlopen(req, timeout=28) as resp:
                resp_bytes = resp.read()
                self._send_raw_json(resp.status, resp_bytes)
        except urllib.error.HTTPError as err:
            err_bytes = err.read()
            self._send_raw_json(err.code, err_bytes or b'{"error":{"message":"Upstream error"}}')
        except Exception as exc:
            self._send_json(
                502,
                {"error": {"message": f"Upstream proxy request failed: {exc}"}},
            )


class ReusableThreadingHTTPServer(http.server.ThreadingHTTPServer):
    allow_reuse_address = True
    daemon_threads = True


def main() -> None:
    handler_cls = partial(ProxyHandler, directory=str(DIST_DIR))
    with ReusableThreadingHTTPServer(("0.0.0.0", PORT), handler_cls) as httpd:
        print(
            f"Serving chijian-ruler on 0.0.0.0:{PORT} (AI configured={bool(API_KEY.strip())}, model={MODEL})",
            flush=True,
        )
        httpd.serve_forever()


if __name__ == "__main__":
    main()
