#!/usr/bin/env bash
# Seed dev DB with test users + posts + a curated follow graph.
# Requires API + DB running locally.
set -euo pipefail

API=${API:-http://localhost:8787}
DB_GLOB=${DB_GLOB:-/Users/ketchum/REPOS/velvet-blum/apps/api/.wrangler/state/v3/d1/miniflare-D1DatabaseObject/*.sqlite}

# shellcheck disable=SC2086
DB_FILE=$(ls $DB_GLOB | head -1)
echo "DB: $DB_FILE"

signup() {
  local email=$1 handle=$2 name=$3 jar=$4
  curl -sS -c "$jar" -b "$jar" -X POST "$API/auth/magic-link" \
    -H "content-type: application/json" -d "{\"email\":\"$email\"}" >/dev/null
  local token
  token=$(sqlite3 "$DB_FILE" "SELECT token FROM magic_links WHERE email='$email' AND consumed_at IS NULL ORDER BY expires_at DESC LIMIT 1")
  curl -sS -c "$jar" -b "$jar" "$API/auth/callback?token=$token" >/dev/null
  curl -sS -c "$jar" -b "$jar" -X POST "$API/auth/complete" \
    -H "content-type: application/json" \
    -d "{\"token\":\"$token\",\"handle\":\"$handle\",\"displayName\":\"$name\"}" >/dev/null
  echo "  → @$handle"
}

post() {
  local jar=$1 body=$2
  curl -sS -c "$jar" -b "$jar" -X POST "$API/posts" \
    -H "content-type: application/json" \
    -d "{\"kind\":\"text\",\"body\":$(jq -Rn --arg b "$body" '$b')}" >/dev/null
}

follow() {
  local jar=$1 target=$2
  curl -sS -c "$jar" -b "$jar" -X POST "$API/follow/$target" >/dev/null
}

mkdir -p /tmp/vb-seed

echo "creating users…"
signup "ana@test.com"   ana    "Ana Reis"      /tmp/vb-seed/ana
signup "rui@test.com"   rui    "Rui Costa"     /tmp/vb-seed/rui
signup "joao@test.com"  joao   "João Pereira"  /tmp/vb-seed/joao
signup "sofia@test.com" sofia  "Sofia Lima"    /tmp/vb-seed/sofia
signup "max@test.com"   max    "Max Brenner"   /tmp/vb-seed/max
signup "yuki@test.com"  yuki   "Yuki Tanaka"   /tmp/vb-seed/yuki

echo "posting…"
# ana — retrogaming
post /tmp/vb-seed/ana "Picked up a CIB copy of Panzer Dragoon Saga today. Saturn boots, intro hits, I'm 14 again."
post /tmp/vb-seed/ana "Hot take: the SNES sound chip aged better than any 32-bit console's."
post /tmp/vb-seed/ana "Recapped a Game Boy Pocket. Surface mount but nothing wild — fresh screen and it sings."

# rui — architecture
post /tmp/vb-seed/rui "Aldo Rossi sketches at the Museo del Novecento — somehow these get more confident the looser they are."
post /tmp/vb-seed/rui "Brutalism gets called cold. Mostly it's just unfinished landscaping."
post /tmp/vb-seed/rui "Visited Casa de Chá da Boa Nova. The way Siza folds the building into the rocks is criminal."

# joao — coffee
post /tmp/vb-seed/joao "21g in, 44g out, 28s. Best Geisha I've pulled this year."
post /tmp/vb-seed/joao "If your espresso tastes hollow it's almost always too coarse, not too fine."
post /tmp/vb-seed/joao "Roasters: please stop putting fruit notes you don't taste in the bag."

# sofia — film photography
post /tmp/vb-seed/sofia "Portra 400 still wins for skin tones. Fight me in 2026."
post /tmp/vb-seed/sofia "My Mamiya 7 came back from CLA. The shutter sound is therapy."
post /tmp/vb-seed/sofia "Push-processing HP5 to 1600 is the most fun you can have for free."

# max — climbing
post /tmp/vb-seed/max "Sent a v6 outside today. The crux is patience, every time."
post /tmp/vb-seed/max "Kilter board >>> moonboard. There I said it."

# yuki — synths
post /tmp/vb-seed/yuki "Op-1 field firmware update finally added what should've shipped 4 years ago."
post /tmp/vb-seed/yuki "DX7 patch I made this week: bell, wood, regret."

echo "building follow graphs…"
# ana curates retrogaming + a tiny bit of synth
follow /tmp/vb-seed/ana yuki

# rui curates architecture + film (visual people)
follow /tmp/vb-seed/rui sofia
follow /tmp/vb-seed/rui joao

# joao follows everyone — broad taste
follow /tmp/vb-seed/joao ana
follow /tmp/vb-seed/joao rui
follow /tmp/vb-seed/joao sofia
follow /tmp/vb-seed/joao max
follow /tmp/vb-seed/joao yuki

# sofia follows rui + max
follow /tmp/vb-seed/sofia rui
follow /tmp/vb-seed/sofia max

# max — minimal curation
follow /tmp/vb-seed/max sofia

echo
echo "done. visit http://localhost:5173/explore"
