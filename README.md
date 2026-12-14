# PulsePoll

Real-time live polling and Q&A. A host creates a session, shares a 6-character code or QR, and watches audience responses appear on a big screen live. Participants need no app and no account.

**Stack:** MongoDB · Express 5 · React 18 (Vite) · Node.js · Socket.io · Tailwind CSS v4 · Framer Motion · Recharts · Zustand · Zod

```
pulsepoll/
├── backend/                 Express REST API + Socket.io server
│   ├── src/
│   │   ├── config/          env + MongoDB connection
│   │   ├── models/          users, sessions, questions, participants, votes, qna_items, refresh_tokens
│   │   ├── controllers/     auth + sessions/questions/join/summary/export
│   │   ├── routes/          REST routes (/api/...)
│   │   ├── services/        session lifecycle, snapshots, summary, CSV
│   │   ├── sockets/         sessionHandlers, voteHandlers, qnaHandlers, aggregator (200 ms tick)
│   │   ├── middleware/      JWT auth, Zod validation, sanitize, rate limits, error envelope
│   │   ├── validators/      Zod schemas
│   │   └── utils/           join codes, tokens, vote validation, profanity filter
│   ├── tests/               unit tests (node --test)
│   └── scripts/load-test.js 200 simulated voters
└── frontend/                React + Vite + Tailwind
    └── src/
        ├── pages/           Landing, Auth, Dashboard, Builder, Presenter, Join, Play, Summary, Profile
        ├── components/      UI kit, Results (bars, pie, word cloud, open text), Countdown
        ├── lib/             axios client with token refresh, socket helpers, utils
        └── store/           Zustand auth store
```

## Run locally

Prerequisites: **Node.js 20+** and **MongoDB** (local `mongod`, Docker `docker run -d -p 27017:27017 mongo:7`, or a free MongoDB Atlas cluster).

```bash
# 1. Backend
cd backend
cp .env.example .env          # set MONGODB_URI, JWT_SECRET, REFRESH_SECRET
npm install
npm run dev                   # http://localhost:5000  (GET /health to check)

# 2. Frontend (new terminal)
cd frontend
cp .env.example .env          # keep VITE_API_URL empty for local dev
npm install
npm run dev                   # http://localhost:5173
```

Vite proxies `/api` and `/socket.io` to port 5000, so cookies work without CORS trouble in development.
To test on your phone, open `http://<your-computer-ip>:5173` on the same Wi-Fi.

### Try it
1. Open http://localhost:5173 → **Host for free** → register.
2. **New session** → add a few questions → **Go live**.
3. The presenter screen shows the code and QR. On a phone (or another browser window) open `/join`, enter the code.
4. Press **Space** to open voting, watch votes animate, **R** to reveal, **→** for the next question.
5. **End session** → summary page → **Export CSV**.

### Tests
```bash
cd backend
npm test                                  # unit tests: codes, vote validation, aggregates, profanity
npm run load-test -- ABC234 200           # 200 bots join and vote (open a question first)
```

## Environment variables

| Variable | Where | Purpose |
|---|---|---|
| `MONGODB_URI` | backend | Database connection |
| `JWT_SECRET` / `REFRESH_SECRET` | backend | Token signing (use long random strings) |
| `CLIENT_URL` | backend | Allowed frontend origin(s) for CORS, comma separated |
| `NODE_ENV`, `PORT` | backend | Runtime config |
| `VITE_API_URL` | frontend | Backend URL in production (empty in dev) |

## How it works

**Host flow:** register/login (bcrypt + JWT) → create session (draft) → add questions → *Go live* generates a unique code → presenter screen joins the Socket.io host room → open / close / reveal each question → end session → summary + CSV.

**Participant flow:** `/join/CODE` (QR) → `GET /api/join/:code` checks the code → optional nickname → `/play/CODE` opens a socket and sends `session:join` with a random device token from localStorage → server replies with a snapshot (current question, own vote, results if visible, Q&A).

**Real-time design**
- Each session has two Socket.io rooms: `s:<id>:host` (host + presenter) and `s:<id>:p` (participants).
- `vote:submit` is validated on the server, saved to MongoDB with a unique index on `(questionId, participantId)` (one vote per person), and counted in an in-memory aggregate.
- Every **200 ms** the aggregator broadcasts changed aggregates (`results:update`) instead of one message per vote.
- Participants receive results only after **Reveal**, unless the host turns off "Hide results until reveal".
- The server owns question state (`idle → open → closed → revealed`) and timers; clients only render.
- On reconnect the client re-sends `session:join` and receives a fresh snapshot, so the vote status is never lost.

| Socket event | Direction | Payload |
|---|---|---|
| `session:join` | participant → server (ack) | code, nickname, deviceToken → snapshot |
| `host:join` | host → server (ack) | sessionId → host snapshot |
| `question:open` / `close` / `reveal` | host → server, server → all | sessionId, questionId / question, results |
| `vote:submit` | participant → server (ack = vote:ack) | questionId, choice |
| `results:update` | server → host (+ participants when public) | aggregate counts |
| `participants:count` | server → all | number |
| `qna:submit` / `qna:upvote` | participant → server | text, anonymous / itemId |
| `qna:moderate` | host → server | itemId, action (approve, hide, answered, pin, unpin, ban) |
| `qna:new` / `qna:update` / `qna:remove` | server → clients | Q&A item |
| `session:ended` | server → all | — |

## REST API

| Method | Path | Auth |
|---|---|---|
| POST | `/api/auth/register`, `/api/auth/login` | public |
| POST | `/api/auth/refresh` (httpOnly cookie, rotated), `/api/auth/logout` | cookie |
| GET / PATCH | `/api/auth/me` (PATCH: name, role, organization, bio) | host |
| PUT / DELETE | `/api/auth/avatar` (set or remove profile photo, 256 px data URL) | host |
| POST | `/api/auth/password` (change password, signs out other devices) | host |
| GET | `/api/auth/profile` (account details, lifetime stats, activity, recent sessions) | host |
| GET / POST | `/api/sessions` (list: `page`, `limit`, `status`, `q`) | host |
| GET / PATCH / DELETE | `/api/sessions/:id` | host |
| POST | `/api/sessions/:id/duplicate` | host |
| POST | `/api/sessions/:id/questions` | host |
| PATCH / DELETE | `/api/questions/:id` | host |
| PUT | `/api/sessions/:id/order` | host |
| POST | `/api/sessions/:id/start`, `/api/sessions/:id/end` | host |
| GET | `/api/join/:code` | public |
| GET | `/api/sessions/:id/my-results` (after the session ends; `X-Device-Token` header) — participant score, rank, own answers, correct answers, final results | participant |
| GET | `/api/sessions/:id/summary`, `/api/sessions/:id/export.csv` | host |

Errors always use `{ "error": { "code", "message", "details" } }`.

## Security
bcrypt (cost 12) · 15-minute access token in memory + 7-day rotating refresh cookie · login limit 5 failures / 15 min per IP · helmet · CORS allow-list · Zod validation · `$`-operator stripping (NoSQL injection) · per-socket rate limits (votes 30/min, Q&A 3/min) · 16 KB socket payload cap · profanity filter on nicknames, word cloud and Q&A · host ban · CSV formula-injection escaping.

## Deploy

**Why a proxy?** The frontend (`*.vercel.app`) and the API (`*.onrender.com`) are different sites, so browsers treat the
login refresh cookie as a third-party cookie and often block it. The host is then sent back to the login page on every reload.
Sending REST calls through Vercel (`/api/...` on your own domain) makes the cookie first-party.

1. **Backend on Render:** root `backend`, build `npm install`, start `npm start`, health check `/health`.
   Environment: `NODE_ENV=production`, `TRUST_PROXY=2`, `CLIENT_URL=https://your-app.vercel.app`, `MONGODB_URI`, `JWT_SECRET`, `REFRESH_SECRET`.
2. **Frontend on Vercel:** root `frontend`, framework Vite.
   - In `frontend/vercel.json`, replace `https://YOUR-BACKEND.onrender.com` with your Render URL.
   - Environment: `VITE_API_URL` empty, `VITE_SOCKET_URL=https://your-backend.onrender.com` (Vercel cannot proxy WebSockets).
   - Redeploy after changing environment variables (Vite bakes them in at build time).
3. **Database:** MongoDB Atlas free cluster; allow Render's IPs.
