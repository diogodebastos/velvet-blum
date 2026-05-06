# Velvet Blum

A social network with **no algorithm and no ads**. You curate your network. Other users can hop into your network as a read-only lens and experience the feed through your curation.

## Stack
- **Web**: SvelteKit PWA on Cloudflare Pages
- **API**: Hono on Cloudflare Workers
- **DB**: D1 (SQLite) via Drizzle
- **Media**: R2 (photos), Stream (video)
- **Sessions**: Workers KV
- **Email**: Resend (magic link)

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

## The hop
Visit `/u/<handle>/lens` to see their feed through their follows. Read-only — you cannot react/comment as them. Each post has a `+ follow @author` to copy accounts into your own network.
