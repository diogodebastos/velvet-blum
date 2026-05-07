# Velvet Blum

A social network with **no algorithm and no ads**. You curate your network. Other users can lens through your network read-only and experience the feed through your curation. Direct messages are end-to-end encrypted.

## Stack
- **Web**: SvelteKit PWA on Cloudflare Pages
- **API**: Hono on Cloudflare Workers
- **DB**: D1 (SQLite) via Drizzle
- **Media**: R2 (photos), Stream (video)
- **Sessions**: Workers KV
- **Email**: Resend (magic link)
- **Realtime**: Durable Objects (DM WebSocket fanout)
- **E2E crypto**: libsodium-wrappers (X25519 sealed-box; passphrase-wrapped private key via Argon2id)

## Layout
```
apps/api          Hono Worker
apps/web          SvelteKit PWA
packages/db       Drizzle schema + migrations
packages/schema   Zod types shared between api/web
infra             wrangler.toml
```

## Local dev

```sh
pnpm install
pnpm db:migrate:local
pnpm dev
```

- Web: http://localhost:5173
- API: http://localhost:8787

Set `apps/api/.dev.vars`:
```
RESEND_API_KEY=...
SESSION_SECRET=dev-secret
APP_ORIGIN=http://localhost:5173
```

## The lens
Visit `/u/<handle>/lens` to see their feed through their follows. Read-only — you cannot react/comment as them. Each post has a `+ follow @author` to copy accounts into your own network.

## Encrypted DMs
Open `/dm` to message followers. On first use you'll set a passphrase that wraps a per-device X25519 private key (Argon2id KDF, libsodium secretbox). Messages are sealed with the recipient's public key client-side; the server stores ciphertext only. A second sealed copy is stored under the sender's own public key so the sender can also read their history. A user may DM another user iff the recipient follows the sender, and neither party blocks the other. Realtime delivery uses a Durable Object per conversation with WebSocket fanout.

Migrations include `0005_dm.sql` (`user_keys`, `conversations`, `dm_messages`). Wrangler binds `CONVERSATION` (Durable Object) in default, production, and staging environments.
