#!/usr/bin/env bash
# Mint a one-time signup URL. Usage: scripts/invite.sh friend@example.com
set -euo pipefail

if [ -z "${1:-}" ]; then
  echo "usage: $0 <email>" >&2
  exit 1
fi

API=${VB_API:-https://velvet-blum-api.diogobastos.workers.dev}
SECRET=${VB_INVITE_SECRET:-}
if [ -z "$SECRET" ]; then
  echo "VB_INVITE_SECRET not set. Add to ~/.zshrc:" >&2
  echo "  export VB_INVITE_SECRET='<the secret>'" >&2
  exit 2
fi

resp=$(curl -sS -X POST "$API/admin/invite" \
  -H "content-type: application/json" \
  -H "x-invite-secret: $SECRET" \
  -d "$(jq -n --arg e "$1" '{email:$e}')")

err=$(echo "$resp" | jq -r '.error // empty')
if [ -n "$err" ]; then
  echo "error: $err" >&2
  exit 1
fi

url=$(echo "$resp" | jq -r '.url')
exp=$(echo "$resp" | jq -r '.expiresAt')
echo "$url"
echo
echo "(expires $(date -r $exp '+%Y-%m-%d %H:%M %Z'))"
