# Veyra backend (scaffold)

A minimal Bun + SQLite REST backend mirroring the demo store
(saved cars, compare tray, test drives, orders).

## Run

```bash
cd server
bun run src/index.ts
```

Listens on http://127.0.0.1:8787. Endpoints: /api/health, /api/cars,
/api/saved, /api/compare, /api/drives, /api/orders (incl. DELETE and
POST /api/orders/:id/advance).

## Not included (production work)

- Authentication (Sign in with Freebuff / sessions)
- Payments (deposits, Pro subscription)
- Real car catalog seeding (POST /api/cars not implemented)
- Rate limiting, validation, error handling beyond basics
- The frontend still uses localStorage; wiring it to this API is a
  follow-up. See src/lib/api.ts.
```
