# Dealer platform API (phase 1)

Cloudflare Worker + D1. Step 1 is dealer accounts: signup, login, server-side
sessions, and tenant isolation.

## Routes

| Method | Path | What it does |
| --- | --- | --- |
| GET | /api/health | liveness |
| POST | /api/auth/signup | `{email, name, password}` -> 201, sets `veyera_session` |
| POST | /api/auth/login | `{email, password}` -> 200, sets `veyera_session` |
| POST | /api/auth/logout | drops the session row and clears the cookie |
| GET | /api/me | the signed-in dealer, or 401 |
| GET | /api/dealer/cars | that dealer's cars only, or 401 |

## How isolation works

The dealer id comes from the session cookie, resolved server-side on every
request (`sessions.id = sha256(token)` joined to `dealers`). No route reads a
dealer id from the query string or the body, so a client cannot ask for another
dealer's rows. `worker/test/auth.test.ts` proves it: dealer A never sees dealer
B's car, and a `?dealer=` hint is ignored.

## Passwords and sessions

PBKDF2-SHA256, 210k iterations, 16-byte salt per dealer, compared in constant
time. Session tokens are 32 random bytes; only their SHA-256 is stored, so the
table is useless if it leaks. Cookie is HttpOnly, SameSite=Lax, Secure, 30 days.

## Test

```bash
npx vitest run worker/test
```

The tests run the worker's real SQL against node:sqlite through a small D1
facade (`worker/test/d1-sqlite.ts`).

## Not in this step

Car create/edit and photo upload, the public showroom page, rate limiting, and
password reset.
