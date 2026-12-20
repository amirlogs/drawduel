# DrawDuel Architecture

## 1. System Overview

DrawDuel is structured as an npm-workspaces monorepo with clear boundaries between the browser client, the authoritative Node.js server, and shared contracts:

```text
+--------------------+        HTTP / WebSocket        +--------------------+
|   apps/client      | <----------------------------> |   apps/server      |
| React + Vite + TS  |   (REST + Socket.IO Events)    | Express + SocketIO |
+--------------------+                                +---------+----------+
          ^                                                     |
          | imports schemas & types                             +---> PostgreSQL (Drizzle ORM)
          |                                                     |
+---------+----------+                                          +---> Redis (Cache / Rate Limit)
|  packages/shared   |
| Zod + TS Contracts |
+--------------------+
```

## 2. Database Schema (Phase 1)

PostgreSQL tables managed via Drizzle ORM (`apps/server/src/db/schema.ts`):

- `users`: Stores `id`, `username` (unique), `email` (unique), `password_hash` (`scrypt`), `role` (`HOST` | `PLAYER`), timestamps.
- `sessions`: Stores SHA-256 hashed session IDs, `user_id` FK (cascade delete), `expires_at`, `created_at`.
- `matches`: Stores `id`, `room_code` (unique), `host_id` FK, `status` (`WAITING` | `READY` | `RUNNING` | `COMPLETED`), `reference_image`, `duration`, `started_at`, `ended_at`, `created_at`.
- `match_participants`: Stores `id`, `match_id` FK, `user_id` FK, `player_slot` (`PLAYER_A` | `PLAYER_B`), `joined_at`, with unique constraints on `(match_id, user_id)` and `(match_id, player_slot)`.
- `drawings`: Stores `id`, `match_id` FK, `user_id` FK, `drawing_data` (`jsonb`), timestamps, unique on `(match_id, user_id)`.
- `votes`: Stores `id`, `match_id` FK, `voter_id` FK, `voted_for_id` FK, `vote_type` (`UPVOTE` | `DOWNVOTE`), `created_at`, unique on `(match_id, voter_id)`.

## 3. Authentication & Security Model

- **Password Hashing**: `node:crypto` `scrypt` with a 16-byte random salt and `timingSafeEqual` verification.
- **Session Management**: Server-side sessions stored in PostgreSQL (`sessions` table). Raw tokens are stored only in an `HttpOnly`, `SameSite=Lax` cookie (`Secure` in production) and SHA-256 hashed in the database.
- **Role Authorization**: `requireAuth` validates the session and expiration; `requireRole('HOST' | 'PLAYER')` enforces server-side RBAC. Registration always assigns `PLAYER` and ignores any client-supplied role.
- **CSRF Protection**: Double-submit token pattern (`drawduel_csrf` cookie + `X-CSRF-Token` header verified with `timingSafeEqual`) on all state-changing routes.
- **Login Rate Limiting**: `createLoginRateLimiter` uses Redis (`INCR` + `PEXPIRE`) with an automatic in-memory fallback when Redis is unavailable.
- **HTTP Headers & CORS**: `helmet` sets security headers; CORS enforces an explicit `CORS_ORIGINS` allowlist with `credentials: true`.
- **XSS Prevention**: Input validation via Zod schemas and React default escaping without `dangerouslySetInnerHTML`.

## 4. Redis Foundation

`apps/server/src/cache/cacheService.ts` provides `get`, `set`, `del`, `getOrSet`, and `invalidate` helpers with graceful error handling (`BYPASS` fallback on connection issues).
