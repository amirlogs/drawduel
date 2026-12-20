# DrawDuel

DrawDuel is a real-time, host-controlled 1v1 multiplayer drawing competition platform designed for local network (LAN) play.

## Project Overview

Each match involves three participants:

- **Host (`HOST`)**: Controls the match lifecycle, selects the reference image and round duration, and monitors both competitors side by side.
- **Player A (`PLAYER_A`)**: Draws on their own canvas while viewing Player B's drawing in a smaller real-time preview.
- **Player B (`PLAYER_B`)**: Draws on their own canvas while viewing Player A's drawing in a smaller real-time preview.

Both players receive the same reference image and race to reproduce it before the server-authoritative countdown expires.

## Technology Stack

- **Frontend**: React, TypeScript, Vite, Tailwind CSS, Socket.IO Client
- **Backend**: Node.js, Express, TypeScript, Socket.IO, Zod, Helmet
- **Database & Caching**: PostgreSQL, Drizzle ORM, Redis (`ioredis`)
- **Testing & Quality**: Vitest, Supertest, React Testing Library, ESLint, Prettier, TypeScript strict mode
- **Automation**: GitHub Actions CI & `npm audit` vulnerability scanning

## Project Structure

```text
DrawDuel/
├── apps/
│   ├── client/          # React + Vite frontend
│   └── server/          # Express API, Auth, DB, Redis, Socket.IO server
├── packages/
│   └── shared/          # Shared TypeScript types, Zod schemas, and constants
├── docs/                # Architecture and development documentation
├── .github/
│   └── workflows/       # GitHub Actions CI workflows
├── .env.example
├── .gitignore
├── docker-compose.yml   # Local PostgreSQL and Redis services
├── package.json         # npm workspaces root
└── README.md
```

## Environment Configuration

Copy `.env.example` to `.env` before starting the backend:

```bash
cp .env.example .env
```

| Variable                    | Description                                               | Default                                                               |
| --------------------------- | --------------------------------------------------------- | --------------------------------------------------------------------- |
| `NODE_ENV`                  | Runtime environment (`development`, `test`, `production`) | `development`                                                         |
| `HOST`                      | Server bind address (`0.0.0.0` for LAN access)            | `0.0.0.0`                                                             |
| `PORT`                      | Express & Socket.IO port                                  | `4000`                                                                |
| `CORS_ORIGINS`              | Comma-separated list of trusted browser origins           | `http://localhost:5173,http://127.0.0.1:5173`                         |
| `DATABASE_URL`              | PostgreSQL connection string                              | `postgresql://drawduel:drawduel_dev_password@localhost:5432/drawduel` |
| `REDIS_URL`                 | Redis connection string                                   | `redis://localhost:6379`                                              |
| `CACHE_DEFAULT_TTL_SECONDS` | Default Redis cache TTL in seconds                        | `60`                                                                  |
| `SESSION_COOKIE_NAME`       | HTTP-only session cookie name                             | `drawduel_session`                                                    |
| `CSRF_COOKIE_NAME`          | CSRF token cookie name                                    | `drawduel_csrf`                                                       |
| `SESSION_TTL_HOURS`         | Session lifetime in hours                                 | `24`                                                                  |
| `COOKIE_SECURE`             | Set `true` in HTTPS production environments               | `false`                                                               |
| `RATE_LIMIT_WINDOW_MS`      | Login rate-limit window in milliseconds                   | `900000`                                                              |
| `RATE_LIMIT_MAX_ATTEMPTS`   | Max login attempts per IP per window                      | `10`                                                                  |
| `VITE_API_URL`              | Backend REST API base URL for the client                  | `http://localhost:4000`                                               |
| `VITE_SOCKET_URL`           | Backend Socket.IO URL for the client                      | `http://localhost:4000`                                               |

## Database & Redis Setup

Start PostgreSQL 16 and Redis 7 via Docker Compose:

```bash
docker compose up -d
docker compose ps
```

### Migration Commands

```bash
# Generate SQL migrations from Drizzle schema
npm run db:generate

# Apply pending migrations to PostgreSQL
npm run db:migrate
```

## Development Commands

```bash
npm run build           # Build shared, server, and client
npm run dev:server      # Start Express + Socket.IO server with tsx watch
npm run dev:client      # Start Vite dev server (bound to 0.0.0.0:5173)
npm run typecheck       # Run TypeScript strict checks across all workspaces
npm run lint            # Run ESLint across the monorepo
npm run format:check    # Verify Prettier formatting
npm run test            # Run Vitest suites across all workspaces
```

## Authentication API Documentation

All state-changing endpoints (`POST`, `PUT`, `PATCH`, `DELETE`) require a valid `X-CSRF-Token` header matching the `drawduel_csrf` cookie.

| Method | Endpoint                | Auth                       | Description                                                                                                       |
| ------ | ----------------------- | -------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `GET`  | `/api/auth/csrf`        | Public                     | Issues CSRF cookie and returns `{ data: { csrfToken } }`.                                                         |
| `POST` | `/api/auth/register`    | Public + CSRF              | Registers a `PLAYER` account (`username`, `email`, `password`, `confirmPassword`), sets HTTP-only session cookie. |
| `POST` | `/api/auth/login`       | Public + CSRF + Rate Limit | Authenticates `email` and `password`, creates server-side session, sets HTTP-only cookie.                         |
| `POST` | `/api/auth/logout`      | Public + CSRF              | Invalidates server-side session and clears the session cookie.                                                    |
| `GET`  | `/api/auth/me`          | `requireAuth`              | Returns the currently authenticated user (`{ data: { user } }`).                                                  |
| `GET`  | `/api/protected/host`   | `requireAuth` + `HOST`     | Host-only protected verification endpoint.                                                                        |
| `GET`  | `/api/protected/player` | `requireAuth` + `PLAYER`   | Player-only protected verification endpoint.                                                                      |
| `GET`  | `/api/health`           | Public                     | Reports PostgreSQL and Redis connectivity.                                                                        |
| `GET`  | `/api/system/info`      | Public                     | Returns cached server metadata (`X-Cache: HIT/MISS`).                                                             |

## LAN Access Instructions

1. Find the host machine's local IPv4 address (e.g., `192.168.1.42`).
2. Update `.env`:
   ```env
   CORS_ORIGINS=http://localhost:5173,http://192.168.1.42:5173
   VITE_API_URL=http://192.168.1.42:4000
   VITE_SOCKET_URL=http://192.168.1.42:4000
   ```
3. Ensure firewall ports `4000` (API) and `5173` (Vite) are open on the local network.
