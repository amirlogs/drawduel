# DrawDuel

DrawDuel is a real-time, host-controlled 1v1 multiplayer drawing competition platform designed for local network (LAN) play.

## Project Overview

Each match involves three participants:

- **Host (`HOST`)**: Controls the match lifecycle, uploads the reference image, configures round duration, monitors both canvases side by side, manages voting, and can optionally trigger the local AI Vision Judge.
- **Player A (`PLAYER_A`)**: Draws on their own canvas while viewing Player B's drawing in a smaller live preview.
- **Player B (`PLAYER_B`)**: Draws on their own canvas while viewing Player A's drawing in a smaller live preview.

## Technology Stack

- **Frontend**: React, TypeScript, Vite, Tailwind CSS, HTML5 Canvas API, Socket.IO Client
- **Backend**: Node.js, Express, TypeScript, Socket.IO, Zod, Helmet
- **Database & Caching**: PostgreSQL, Drizzle ORM, Redis (`ioredis`)
- **Local AI Judge**: Ollama Vision API (`llava:7b` default, `moondream` lightweight alternative)
- **Testing & Quality**: Vitest, Supertest, React Testing Library, ESLint, Prettier, TypeScript strict mode
- **CI/CD**: GitHub Actions (`.github/workflows/ci.yml`) + `npm audit`

## Environment Configuration

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

Key environment variables (see [`.env.example`](./.env.example) for all defaults):

- `HOST=0.0.0.0`, `PORT=4000`, `CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173`
- `DATABASE_URL`, `REDIS_URL`, `CACHE_DEFAULT_TTL_SECONDS`, `CACHE_MATCH_HISTORY_TTL_SECONDS`
- `SESSION_COOKIE_NAME`, `CSRF_COOKIE_NAME`, `SESSION_TTL_HOURS`, `COOKIE_SECURE`
- `GOOGLE_CLIENT_ID`, `VITE_GOOGLE_CLIENT_ID` (Google Identity Services OAuth Web Client ID)
- `OLLAMA_BASE_URL=http://localhost:11434`, `OLLAMA_VISION_MODEL=llava:7b`, `AI_JUDGE_TIMEOUT_MS=45000`
- `VITE_API_URL`, `VITE_SOCKET_URL`

## Google Sign-In Configuration

DrawDuel uses **Google Identity Services (GIS)** as its only authentication method:

1. In Google Cloud Console → **APIs & Services → Credentials**, create an **OAuth 2.0 Client ID** (Web application).
2. Under **Authorized JavaScript origins**, add your local and LAN frontend origins (note: Google GIS requires `localhost` or HTTPS origins for browser popups, or configured LAN origins where supported):
   - `http://localhost:5173`
   - `http://127.0.0.1:5173`
3. Set `GOOGLE_CLIENT_ID` and `VITE_GOOGLE_CLIENT_ID` in `.env` (never commit `.env` or client secrets).
4. New Google accounts receive the `PLAYER` role by default. Existing `HOST` accounts retain their `HOST` role when signing in with Google using their matching verified email.

## Database & Redis Setup

```bash
docker compose up -d
npm run db:generate
npm run db:migrate
```

## Starting Frontend and Backend

```bash
npm run build -w @drawduel/shared
npm run dev:server
npm run dev:client
```

## Local AI Judge Setup (Ollama)

DrawDuel uses a locally hosted Ollama vision model to evaluate completed drawings independently (0–100 for Similarity, Completeness, Creativity, Overall, plus a short explanation) without exposing player identities or overwriting human votes.

1. Install Ollama from `https://ollama.com` and start the service:
   ```bash
   ollama serve
   ```
2. Pull the default vision model (`llava:7b`, ~4.7 GB) or a lighter alternative (`moondream`, ~1.7 GB) for lower-RAM machines:
   ```bash
   ollama pull llava:7b
   # Lighter alternative:
   ollama pull moondream
   ```
3. Set `OLLAMA_VISION_MODEL=llava:7b` (or `moondream`) in `.env`.
4. After a match completes, the Host can click **Run AI Judge** on the results screen. If Ollama is not running, the app handles the failure gracefully without affecting human voting.

## Redis Caching Demonstration (`GET /api/matches/history`)

`GET /api/matches/history` caches completed match summaries in Redis under key `match-history` with configurable TTL (`CACHE_MATCH_HISTORY_TTL_SECONDS`, default `30s`):

- **First request**: `CACHE MISS: match-history (ttl=30s)` (`X-Cache: MISS`)
- **Subsequent request within TTL**: `CACHE HIT: match-history` (`X-Cache: HIT`)
- **After TTL expires or match/vote mutation**: `CACHE INVALIDATE: match-history` followed by `CACHE MISS: match-history`

## 3-Computer LAN Demonstration Guide

1. **Computer 1 (Host & Server)**:
   - Find its LAN IPv4 address (e.g. `192.168.1.42`).
   - Update `.env`:
     ```env
     CORS_ORIGINS=http://localhost:5173,http://192.168.1.42:5173
     VITE_API_URL=http://192.168.1.42:4000
     VITE_SOCKET_URL=http://192.168.1.42:4000
     ```
   - Open TCP ports `4000` (API/Socket.IO) and `5173` (Vite) in the local firewall.
   - Start `docker compose up -d`, `npm run dev:server`, and `npm run dev:client`.
   - Open `http://localhost:5173/login`, sign in as `HOST`, create a room, and upload a reference image.
2. **Computer 2 (Player A)**:
   - Open `http://192.168.1.42:5173/register` (or `/login`), sign in, enter the 6-character room code, and join as `PLAYER_A`.
3. **Computer 3 (Player B)**:
   - Open `http://192.168.1.42:5173/register` (or `/login`), sign in, enter the same room code, and join as `PLAYER_B`.
4. **Run the Match**:
   - Host clicks **▶ Start Match**, both players draw in real time, Host monitors both canvases side by side, and participants vote (and optionally run the AI Judge) after completion.

## Running Tests & Quality Checks

```bash
npm run lint
npm run format:check
npm run typecheck
npm run test
npm run build
```

## Security Measures & Known Limitations

- **Security**: `scrypt` password hashing, `HttpOnly` + `SameSite=Lax` sessions, double-submit CSRF tokens (`X-CSRF-Token`), strict `CORS_ORIGINS`, Helmet headers, Zod input validation, Socket.IO session authentication & per-socket draw rate limiting (60 events/s), and PNG/JPEG/WebP magic-byte upload validation.
- **Known Limitations**:
  - Active match countdown timers and in-progress stroke buffers live in server memory (`matchManager`); restarting the server mid-match resets active timers.
  - Running `llava:7b` locally requires ~8 GB RAM/VRAM; use `moondream` on constrained hardware.
  - `npm audit` reports 11 transitive/dev/schema vulnerabilities (`vitest`, `drizzle-orm`, `drizzle-kit`, `jsdom`, `zod`) whose fixes require breaking major-version upgrades.
