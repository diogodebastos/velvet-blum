#!/usr/bin/env bash
# One-off: backfill prod with avatars + photo posts for the 6 fake users.
# Assumes users (u_ana..u_yuki) already exist in prod.
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
GEN="$HERE/gen-image.mjs"
IMG_DIR=${IMG_DIR:-/tmp/vb-prod-seed}
WRANGLER_DIR="$HERE/../apps/api"
DB="velvet_blum"
BUCKET="velvet-blum-media"
NOW=$(date +%s)

mkdir -p "$IMG_DIR"

cd "$WRANGLER_DIR"

put_r2() {
  local key=$1 file=$2
  pnpm exec wrangler r2 object put "$BUCKET/$key" --file="$file" --content-type="image/png" >/dev/null
}

# ---- avatars ----
echo "uploading avatars + updating users…"
for handle in ana rui joao sofia max yuki; do
  uid="u_$handle"
  img="$IMG_DIR/avatar-$handle.png"
  node "$GEN" --seed="$handle-avatar" --kind=avatar --out="$img" >/dev/null
  key="avatars/$uid/seed.png"
  put_r2 "$key" "$img"
  pnpm exec wrangler d1 execute "$DB" --remote \
    --command "UPDATE users SET avatar_key='$key' WHERE id='$uid';" >/dev/null
  echo "  ✓ @$handle"
done

# ---- photo posts ----
# tuples: handle|seed|body
photos=(
  "ana|ana-1|CRT shader test, phosphor bloom dialed in. Looks like a memory."
  "rui|rui-1|Concrete + sea light. No filter, just the morning."
  "rui|rui-2|Section study. A staircase wants to be a room."
  "joao|joao-1|Pull of the morning. Crema like wet velvet."
  "sofia|sofia-1|Portra frame. Skin tones like nothing else gets you."
  "sofia|sofia-2|HP5 pushed to 1600. Grain is the point."
  "sofia|sofia-3|Mamiya 7, late afternoon. The negatives are already winning."
  "max|max-1|Topout view. Worth the friction."
  "yuki|yuki-1|Patchbay haze at 2am."
  "yuki|yuki-2|Spectrogram of the bell patch. Pretty as it sounds."
)

echo "uploading photos + inserting posts…"
for entry in "${photos[@]}"; do
  IFS='|' read -r handle seed body <<< "$entry"
  uid="u_$handle"
  pid="p_seed_${seed//-/_}"
  img="$IMG_DIR/photo-$seed.png"
  node "$GEN" --seed="$seed-photo" --kind=photo --out="$img" >/dev/null
  key="posts/$pid/seed.png"
  put_r2 "$key" "$img"

  # escape single quotes for SQL
  body_sql=${body//\'/\'\'}
  pnpm exec wrangler d1 execute "$DB" --remote \
    --command "INSERT INTO posts (id, author_id, kind, body, media_key, stream_uid, created_at) VALUES ('$pid', '$uid', 'photo', '$body_sql', '$key', NULL, $NOW) ON CONFLICT(id) DO NOTHING;" >/dev/null
  echo "  ✓ $pid"
done

echo "done."
