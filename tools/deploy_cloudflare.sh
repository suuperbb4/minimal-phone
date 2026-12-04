#!/usr/bin/env bash
# Cloudflare Pages(minimal-phone) 배포. 저장소 루트에서: bash tools/deploy_cloudflare.sh
# API 토큰은 작업 환경의 프록시가 api.cloudflare.com 요청에 넣어 준다.
# 직접 실행할 때는 CLOUDFLARE_API_TOKEN 에 진짜 토큰을 넣으면 된다.
# Mac에서는 키체인에 한 번 저장해 두면 매번 안 넣어도 된다:
#   security add-generic-password -U -s minimal-phone-cloudflare -a deploy -w
#   (토큰을 물어보면 붙여넣기. 화면에 안 보이는 게 정상)
set -euo pipefail
ACCOUNT=565c08f3442bff45bf52718ff9af74ef
PROJECT=minimal-phone
TOKEN="${CLOUDFLARE_API_TOKEN:-}"
if [ -z "$TOKEN" ] && command -v security >/dev/null 2>&1; then
  TOKEN="$(security find-generic-password -s minimal-phone-cloudflare -a deploy -w 2>/dev/null || true)"
fi
# Claude 클라우드 환경은 프록시가 진짜 토큰으로 바꿔 넣어요. 그 밖에서는 토큰이 꼭 있어야 해요.
if [ -z "$TOKEN" ] && [ -z "${HTTPS_PROXY:-}${https_proxy:-}" ]; then
  echo "CLOUDFLARE_API_TOKEN 이 없어요. Windows는 CLAUDE.md의 'Windows PC에서 이어서 하기'를 보세요." >&2
  exit 1
fi
TOKEN="${TOKEN:-proxy-injected}"
cd "$(dirname "$0")/.."
# Windows(Git Bash)는 python3 대신 python 또는 py 일 수 있어요.
PY=python3
command -v python3 >/dev/null 2>&1 && python3 -c "" >/dev/null 2>&1 || PY=python
command -v "$PY" >/dev/null 2>&1 || PY="py -3"
$PY tools/build_worker.py
curl -sS -X POST "https://api.cloudflare.com/client/v4/accounts/$ACCOUNT/pages/projects/$PROJECT/deployments" \
  -H "Authorization: Bearer $TOKEN" \
  --form-string 'manifest={}' \
  --form-string 'branch=main' \
  --form-string "commit_hash=$(git rev-parse HEAD)" \
  --form-string "commit_message=$(git log -1 --pretty=%s)" \
  -F '_worker.js=@dist/_worker.js;filename=_worker.js;type=application/javascript' \
  | $PY -c "import sys,json;d=json.load(sys.stdin);r=d.get('result') or {};print('success:',d['success'],d['errors']);print('url:',r.get('url'));print('stage:',(r.get('latest_stage') or {}).get('name'),(r.get('latest_stage') or {}).get('status'))"
