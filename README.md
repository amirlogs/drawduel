<p align="center">
  <img src="apps/client/public/logo.png" alt="QelemPlay Logo" width="320" />
</p>

<h1 align="center">QelemPlay</h1>

<p align="center">
  <strong>Real-time, host-controlled 1v1 multiplayer drawing competition platform.</strong><br />
  Pick a doodle, race the clock, watch your opponent draw live, vote on the winner, and get a playful roast from the AI Vision Judge.
</p>

<p align="center">
  <a href="https://qelemplay.netlify.app"><strong>🚀 Play Live on Netlify</strong></a>
  &nbsp;·&nbsp;
  <a href="https://drawduel-qxgc.onrender.com/api/health"><strong>⚙️ Backend Health (Render)</strong></a>
</p>

---

## Live Deployment

| Service                     | Platform | URL                                                                      |
| --------------------------- | -------- | ------------------------------------------------------------------------ |
| **Frontend**                | Netlify  | [https://qelemplay.netlify.app](https://qelemplay.netlify.app)           |
| **Backend API & Socket.IO** | Render   | [https://drawduel-qxgc.onrender.com](https://drawduel-qxgc.onrender.com) |
| **PostgreSQL Database**     | Supabase | Managed Transaction Pooler (`drizzle-orm`)                               |
| **Redis Cache**             | Upstash  | Managed TLS Redis (`rediss://`)                                          |

---

## How to Use QelemPlay

### 1. For Hosts (Create & Run a Match)

1. Open **[https://qelemplay.netlify.app](https://qelemplay.netlify.app)** and click **Sign in with Google**.
2. Set a round duration (10–300 seconds) and click **Create Competition Room**.
3. Share the 6-character **Room Code** (e.g. `8MDPBG`) with two players.
4. Choose a built-in colorful doodle preset (Rocket Ship, Sunny Rainbow, Ice Cream, Disco Alien, Happy Taco, etc.) or upload your own PNG/JPEG/WebP reference image.
5. Once both **Player A** and **Player B** join, click **Start Match** and watch both canvases update in real time side by side.
6. After the timer ends, **Open Voting** for human votes and optionally click **Run AI Judge** for an independent 0–100 AI score and witty commentary.

### 2. For Players (No Login Required)

1. Open **[https://qelemplay.netlify.app](https://qelemplay.netlify.app)**.
2. Under **Join a Game as Guest**, enter **Your Name** and the host's **Room Code**, then click **Join Game**.
3. Study the reference image on the left and watch your opponent's live mini-preview while you draw on your main canvas.
4. Use the drawing toolbar: **Pen**, **Brush**, **Eraser**, **Line**, **Rectangle**, **Circle**, **Arrow**, stroke **Size & Opacity**, **Color Picker**, **Undo / Redo**, and **Clear**.
5. When the round ends, cast your upvote/downvote and see both the **Human Score** and **AI Evaluation**!

---

## Screenshots

<p align="center">
  <img src="docs/images/match-rocket.jpg" alt="QelemPlay Rocket Match Results and AI Judge" width="48%" />
  &nbsp;
  <img src="docs/images/match-chicken.png" alt="QelemPlay Chicken Match Results and AI Judge" width="48%" />
</p>

---

## Key Features

- **Real-Time 1v1 Synchronization**: Stroke-level WebSocket streaming via Socket.IO with room isolation, server-authoritative countdown timer, and canvas reconstruction on reconnect.
- **Role Separation & Security**:
  - Google Identity Services (`google-auth-library`) for Hosts/account holders.
  - Frictionless **Guest Quick-Play** for players (`isGuest` isolation blocks guests from creating rooms or accessing the authenticated lobby).
  - HTTP-only cookies (`SameSite=None; Secure` in production), double-submit CSRF protection, strict CORS, Helmet headers, Zod validation, and login rate limiting.
- **7-Tool Drawing Engine**: HTML5 Canvas with Pen, Brush, Eraser, Line, Rectangle, Circle, Arrow, adjustable size & opacity, curated + custom color picker, and Undo/Redo.
- **AI Vision Judge**: Evaluates both drawings anonymously against the reference image (0–100 for Similarity, Completeness, Creativity, Overall + playful feedback) using **Gemini (`gemini-3.5-flash-lite`)** with automatic API key fallback, or local **Ollama** (`llava:7b` / `moondream`).
- **Redis Caching**: Caches the latest **3** completed matches (`GET /api/matches/history`) with configurable TTL (`X-Cache: HIT / MISS`) and automatic invalidation.
- **Light & Dark Themes**: Warm off-white default theme with a one-click dark mode toggle.

---

## Technology Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS, HTML5 Canvas API, Socket.IO Client
- **Backend**: Node.js, Express, TypeScript, Socket.IO, Zod, Helmet, `google-auth-library`
- **Database & Cache**: PostgreSQL, Drizzle ORM, Redis (`ioredis`)
- **AI**: Google Gemini Vision API (`gemini-3.5-flash-lite`) & Ollama Vision fallback
- **Testing & Quality**: Vitest, Supertest, React Testing Library, ESLint, Prettier, TypeScript strict mode

---

## Monorepo Structure

```text
├── apps/
│   ├── client/          # React + Vite frontend (deployed on Netlify)
│   └── server/          # Express + Socket.IO backend (deployed on Render)
├── packages/
│   └── shared/          # Shared Zod schemas, TypeScript types, and Socket.IO constants
├── docs/
│   ├── architecture.md  # System architecture & real-time flow
│   └── images/          # Live match screenshots
└── .github/workflows/   # CI pipeline (lint, typecheck, test, build, audit)
```

---

## Local Development Setup

### Prerequisites

- Node.js `>= 22` and `npm >= 10` (or `pnpm` for parallel `dev`)
- Docker Desktop / Docker Engine (for local PostgreSQL & Redis)

### 1. Configure Environment

```bash
cp .env.example .env
```

Fill in `.env` (see [`.env.example`](./.env.example) for all variables including `GOOGLE_CLIENT_ID`, `VITE_GOOGLE_CLIENT_ID`, `GEMINI_API_KEY`, `DATABASE_URL`, and `REDIS_URL`).

### 2. Start Database & Redis + Run Migrations

```bash
docker compose up -d
npm install
npm run db:migrate
```

### 3. Run Frontend & Backend

```bash
npm run build -w @drawduel/shared
npm run dev:server
npm run dev:client
```

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:4000`

---

## Testing & Quality Checks

```bash
npm run lint
npm run format:check
npm run typecheck
npm run test
npm run build
```
