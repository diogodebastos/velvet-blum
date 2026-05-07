# Setup

## First-time

```sh
cd velvet-blum
pnpm install
```

### Create local D1 + KV + R2

```sh
cd apps/api
pnpm wrangler d1 create velvet_blum
# copy the database_id into wrangler.toml

pnpm wrangler kv namespace create SESSIONS
# copy id into wrangler.toml

pnpm wrangler r2 bucket create velvet-blum-media
```

### Apply migrations (local)

```sh
cd ../..
pnpm db:migrate:local
```

### Dev secrets

```sh
cp apps/api/.dev.vars.example apps/api/.dev.vars
# RESEND_API_KEY can stay empty in dev — magic links print to console
```

## Run

```sh
pnpm dev
```

- web: http://localhost:5173
- api: http://localhost:8787

## Smoke flow

1. Open http://localhost:5173 → click "get in"
2. Enter email; check wrangler console for the magic link
3. Open the link → finish profile → land on home feed
4. `/compose` → post text/photo
5. Repeat with second email in incognito → follow first user from `/u/<handle>`
6. Visit `/u/<other-handle>/lens` → see their feed, copy accounts
7. Have both users follow each other, then `/dm/setup` on each → set passphrase
8. Open `/dm/<handle>` → send a message; ciphertext lands in `dm_messages` (server cannot read), recipient gets it live over WebSocket
