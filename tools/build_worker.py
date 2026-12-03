"""public/ 폴더의 파일을 하나의 _worker.js 로 묶기 (Cloudflare Pages 배포용).

이 작업 환경의 프록시가 wrangler 의 파일 업로드용 임시 키를 덮어써서
일반 업로드가 막히기 때문에, 파일을 스크립트 안에 넣어 API 토큰만으로 배포한다.

사용법 (저장소 루트에서):  python3 tools/build_worker.py  → dist/_worker.js
"""
import base64
import hashlib
import json
import mimetypes
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "public"
OUT = ROOT / "dist" / "_worker.js"

TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".webmanifest": "application/manifest+json",
    ".png": "image/png",
    ".json": "application/json",
    ".svg": "image/svg+xml",
    ".woff2": "font/woff2",
    ".txt": "text/plain; charset=utf-8",
    ".shortcut": "application/octet-stream",
}

WORKER = r"""const FILES = __FILES__;
const bin = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
export default {
  async fetch(request) {
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method Not Allowed', { status: 405 });
    let path = decodeURIComponent(new URL(request.url).pathname).normalize('NFC');
    if (path.endsWith('/')) path += 'index.html';
    let f = FILES[path];
    if (!f) {
      const accept = request.headers.get('Accept') || '';
      if (!accept.includes('text/html')) return new Response('Not Found', { status: 404 });
      f = FILES['/index.html'];
    }
    const headers = {
      'Content-Type': f.t,
      'ETag': f.e,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    };
    if (request.headers.get('If-None-Match') === f.e) return new Response(null, { status: 304, headers });
    return new Response(request.method === 'HEAD' ? null : bin(f.b), { headers });
  },
};
"""


def main() -> None:
    files = {}
    for p in sorted(SRC.rglob("*")):
        if p.is_dir() or p.name.startswith("."):
            continue
        data = p.read_bytes()
        ct = TYPES.get(p.suffix) or mimetypes.guess_type(p.name)[0] or "application/octet-stream"
        # Mac은 한글 파일 이름을 NFD(자모 분리)로 줄 때가 있어서 NFC로 맞춰요.
        files[unicodedata.normalize("NFC", "/" + p.relative_to(SRC).as_posix())] = {
            "t": ct,
            "e": '"' + hashlib.sha256(data).hexdigest()[:16] + '"',
            "b": base64.b64encode(data).decode(),
        }
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(WORKER.replace("__FILES__", json.dumps(files)), encoding="utf-8")
    print(f"{len(files)} files -> {OUT} ({OUT.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
