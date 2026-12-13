# AFTERHOURS — Live Event Discovery & Ticket Booking Platform

**Live culture, curated.**

AFTERHOURS is a production-grade full-stack Event Discovery and Ticket Booking platform inspired by the editorial discovery experience of Spotify, the visual calm and typography of Apple Music, and the streamlined live-event ticketing of DICE. Engineered from the ground up with strict Test-Driven Development (TDD), atomic concurrency-safe MongoDB seat allocation, Role-Based Access Control (RBAC), and full Docker containerization.

---

## 1. Features

### User & Discovery Experience
- **Editorial Discovery Homepage (`/`)**:
  - Asymmetric cinematic hero showcase with rotation switcher.
  - Eight event categories (`Music`, `Technology`, `Business`, `Sports`, `Theatre`, `Comedy`, `Festivals`, `Workshops`).
  - **Trending Now** horizontal rail powered dynamically by real confirmed booking velocity (`ticketsSold` aggregated from MongoDB `bookings`).
  - **This Weekend** spotlight and compact gig-guide schedule for Friday–Sunday shows.
  - **Explore by Mood** interactive switcher (`Live Music`, `For the Creators`, `Tech and Innovation`, `Nightlife`, `Something Different`).
  - **Curated Collections** (`The Weekend Edit`, `Music After Dark`, `Future of Technology`, `Pune's Best Events`).
  - **Recently Added** horizontal discovery rail.
- **Event Discovery & Search (`/discover`)**:
  - URL-query-synced filters (`q`, `venue`, `category`, `mood`, `collection`, `from`, `to`, `minPrice`, `maxPrice`, `sort`) for shareable links and browser navigation.
  - Sort by date, ticket price, trending velocity, or recently added, with smart empty states and loading skeletons.
- **Immersive Event Details (`/events/:id`)**:
  - Cover photography, mono `eventCode`, venue/capacity meter, live availability status (`Available`, `Only N left`, `Sold Out`, `Past Event`), quantity stepper, live total price calculation, and related events.
- **Authentication (`/login`, `/register`)**:
  - JWT-based authentication, `bcryptjs` password hashing, accessible client + server validation, password visibility toggle, and redirect-back flows.
- **Digital Ticket Wallet (`/my-tickets`)**:
  - Tabbed views for *Upcoming*, *Past*, and *Cancelled* bookings.
  - Perforated digital ticket stub with `bookingReference`, preserved `ticketPriceAtBooking`, and **per-ticket individual passes**: each ticket receives a unique UUID v4 (`uuid`) and a unique HMAC-signed scannable QR code (`qrcode`).
  - Automatic booking confirmation email (`nodemailer`) attaching a printable multi-pass PDF e-ticket (`pdfkit`) plus individual QR code PNG files (with one-click **Download PDF E-Tickets** and **Resend Ticket Email** controls).
  - Pre-event cancellation with native `<dialog>` confirmation and automatic seat restoration.

### Admin Operations Console (`/admin`)
- Protected by JWT + `requireAdmin` middleware and frontend `AdminRoute`.
- Live KPI overview (`totalEvents`, `upcomingEvents`, `totalBookings`, `cancelledBookings`, `ticketsSold`, `totalAvailableSeats`, `grossRevenue`).
- Create, edit, and delete events, plus atomic **Add Seats** capacity expansion.
- **Bookings Ledger** displaying customer bookings across events with status filtering.
- **Ticket Check-In Scanner**: Validates signed QR payloads or unique Ticket UUIDs in real time, preventing cancelled-ticket entry and duplicate check-ins.

---

## 2. Technology Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, React Router v6, Axios, Lucide React
- **Backend**: Node.js, Express.js, TypeScript, MongoDB, Mongoose, Zod, JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, `uuid`, `qrcode`, `pdfkit`, `nodemailer`, Helmet, CORS, `express-rate-limit`
- **Testing**: Jest, Supertest, `mongodb-memory-server`, React Testing Library, `@testing-library/user-event`, `jest-environment-jsdom`
- **Containerization**: Docker multi-stage builds, Nginx (static SPA serving + `/api/` reverse proxy), Docker Compose + MongoDB 8.0

---

## 3. Architecture

```text
Browser / Client
   │
   ▼
[Frontend SPA (React + Vite)] ──(Docker Nginx /api/* proxy)──► [Express REST API]
                                                                 │
    ┌────────────────────────────────────────────────────────────┘
    ▼
Routes + Auth Rate Limiter ──► Zod Validators ──► Controllers ──► Services ──► Mongoose Models ──► MongoDB 8.0
                                                                                    │
                                                    (Atomic CAS + withOptionalTransaction / Replica Set Tx)
```

### Key Architectural Guarantees
- **Concurrency & Oversell Prevention**: `bookEventTickets` executes an atomic conditional `Event.findOneAndUpdate({ _id, dateTime: { $gt: now }, availableSeats: { $gte: tickets } }, { $inc: { availableSeats: -tickets } })` inside `withOptionalTransaction` (`src/utils/transaction.ts`) with compensating seat rollback if booking creation fails on standalone MongoDB instances.
- **Transactional Cancellation & Deleted-Event Resilience**: `cancelUserBooking` executes ownership verification, pre-start window validation, atomic `Booking.findOneAndUpdate({ _id, userId, status: 'confirmed' }, ...)` transition, and seat restoration inside `withOptionalTransaction` (with compensating booking rollback if seat restoration fails on standalone DBs). Cancelled or deleted backing events fall back safely to embedded `eventSnapshot` metadata.
- **Concurrency-Safe Event Capacity Updates**: `updateEvent` (`src/services/eventService.ts`) never allows direct client overrides of `availableSeats` (`400 VALIDATION_ERROR`). Pure metadata updates apply `$set` only (never overwriting live seat counts), while `totalSeats` adjustments verify confirmed bookings (`Booking` aggregation), reject shrinking below booked seats (`400 INVALID_SEAT_CAPACITY`), and apply optimistic CAS (`totalSeats: existing.totalSeats`) + relative `$inc` predicates (`availableSeats >= |delta|`) to remain consistent under simultaneous bookings.
- **Price Snapshot Integrity**: Bookings store `ticketPriceAtBooking` and `totalPrice` rounded to two decimal places (`Math.round(price * qty * 100) / 100`), remaining immutable even if an admin edits an event's price later.
- **Lean Admin Ledger Payloads**: `/api/admin/bookings` projects out heavy base64 QR images and raw signed QR tokens while preserving pass UUIDs and single-use check-in status.

---

## 4. Database Schema

### `users`
| Field | Type | Constraints / Index |
| :--- | :--- | :--- |
| `_id` | `ObjectId` | Primary Key |
| `name` | `String` | Required, trimmed, 2–100 chars |
| `email` | `String` | Required, lowercase, trimmed, **Unique Index** |
| `passwordHash` | `String` | Required, `select: false` |
| `role` | `String` | `'user' \| 'admin'`, default `'user'` |
| `createdAt`, `updatedAt` | `Date` | Mongoose timestamps |

### `events`
| Field | Type | Constraints / Index |
| :--- | :--- | :--- |
| `_id` | `ObjectId` | Primary Key |
| `eventCode` | `String` | Required, uppercase, trimmed, **Unique Index** |
| `name` | `String` | Required, trimmed |
| `description` | `String` | Required |
| `venue` | `String` | Required, trimmed |
| `city` | `String` | Optional, indexed with `dateTime` |
| `category` | `String` | Required enum (`Music`, `Technology`, `Business`, `Sports`, `Theatre`, `Comedy`, `Festivals`, `Workshops`) |
| `moods` | `String[]` | Optional mood tags |
| `dateTime` | `Date` | Required, indexed |
| `ticketPrice` | `Number` | Required, `>= 0` |
| `totalSeats` | `Number` | Required, integer `>= 1` |
| `availableSeats` | `Number` | Required, integer `>= 0` |
| `coverImage` | `String` | Required URL or relative path |
| `featured` | `Boolean` | Default `false` |
| `createdAt`, `updatedAt` | `Date` | Mongoose timestamps |

### `bookings`
| Field | Type | Constraints / Index |
| :--- | :--- | :--- |
| `_id` | `ObjectId` | Primary Key |
| `bookingReference` | `String` | Required, uppercase, **Unique Index** (`AH-YY-XXXXXXXX`) |
| `userId` | `ObjectId` | Ref `User`, required, indexed |
| `eventId` | `ObjectId` | Ref `Event`, required, indexed |
| `tickets` | `Number` | Required, integer `>= 1` |
| `ticketPriceAtBooking` | `Number` | Required snapshot price |
| `totalPrice` | `Number` | Required (`ticketPriceAtBooking * tickets`) |
| `bookingDate` | `Date` | Required, default `Date.now` |
| `status` | `String` | `'confirmed' \| 'cancelled'`, default `'confirmed'` |
| `cancelledAt` | `Date \| null` | Optional timestamp |
| `eventSnapshot` | `Object` | Embedded fallback metadata |
| `passes` | `TicketPass[]` | Per-ticket `{ ticketId (UUID v4, sparse unique index), ticketNumber, qrToken, qrCodeDataUrl, checkedIn, checkedInAt }` |
| `emailDelivery` | `Object` | Email dispatch status `{ status, recipient, messageId, previewUrl, attachmentCount, sentAt, error }` |
| `createdAt`, `updatedAt` | `Date` | Mongoose timestamps |

---

## 5. REST API Documentation

All endpoints return `{ success: true, data: ... }` or `{ success: false, error: { code, message, details? } }`.

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | API and MongoDB liveness status |
| `POST` | `/api/auth/register` | Public | Register standard user (`role` locked to `'user'`), returns JWT + user |
| `POST` | `/api/auth/login` | Public | Authenticate credentials, returns JWT + user |
| `GET` | `/api/auth/me` | User / Admin | Fetch authenticated profile |
| `GET` | `/api/events` | Public | List events enriched with `ticketsSold`; supports `?sort=` and `?upcoming=true` |
| `GET` | `/api/events/search` | Public | Filter by `q`, `venue`, `category`, `mood`, `collection`, `from`, `to`, `minPrice`, `maxPrice`, `sort` |
| `GET` | `/api/events/:id` | Public | Event details + up to 4 related upcoming events |
| `POST` | `/api/events` | Admin | Create event (enforces unique `eventCode`) |
| `PUT` | `/api/events/:id` | Admin | Update event fields and capacity invariants |
| `DELETE` | `/api/events/:id` | Admin | Delete event |
| `POST` | `/api/events/:id/add-seats` | Admin | Body `{ additionalSeats }` (`>= 1`) — atomically adds seats |
| `POST` | `/api/events/:id/book` | User / Admin | Body `{ tickets }` (`>= 1`) — atomic reservation + booking creation |
| `GET` | `/api/bookings/me` | User / Admin | List authenticated user's bookings newest-first |
| `GET` | `/api/bookings/:id/ticket-pdf` | User / Admin | Download printable PDF e-ticket pass containing all unique QR codes |
| `POST` | `/api/bookings/:id/resend-email` | User / Admin | Re-send confirmation email with PDF and individual PNG QR attachments |
| `POST` | `/api/bookings/:id/cancel` | User / Admin | Cancel own pre-start booking and restore seats |
| `GET` | `/api/admin/overview` | Admin | Platform KPIs (`totalEvents`, `totalBookings`, `ticketsSold`, `grossRevenue`, etc.) |
| `GET` | `/api/admin/bookings` | Admin | Full bookings ledger with sanitized user details |
| `POST` | `/api/admin/tickets/verify` | Admin | Verify signed QR payload or Ticket UUID and perform atomic single-use gate check-in |

---

## 6. Installation & Running Anywhere (Docker Containerization)

### Option A: One-Command Docker Stack (Recommended)
Requires Docker and Docker Compose:

```bash
cp .env.example .env
# Edit .env to set a strong JWT_SECRET and optional SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD
docker compose up --build
```

Services launched:
- **Frontend (Nginx + SPA + `/api/` proxy)**: `http://localhost:5173`
- **Backend API**: `http://localhost:5000` (healthcheck at `/api/health`)
- **MongoDB `8.0`**: Persisted via named volume `mongo_data`
- **One-shot Seed Job**: Idempotently populates `10` curated demo events (and an admin account if `SEED_ADMIN_EMAIL` & `SEED_ADMIN_PASSWORD` are provided).

Because Nginx proxies `/api/` internally to `http://backend:5000/api/` while the frontend builds with `VITE_API_URL=/api`, the containerized app works on `localhost` or any remote host IP without rebuilding for different origins.

### Option B: Standalone Local Development

1. **Install dependencies**:
   ```bash
   cd backend && npm install
   cd ../frontend && npm install
   ```
2. **Configure environment files**:
   ```bash
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env
   ```
   Set `MONGODB_URI`, `JWT_SECRET`, and (optionally) `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` in `backend/.env`.
3. **Seed demo data (optional)**:
   ```bash
   cd backend && npm run seed
   ```
4. **Start backend and frontend**:
   ```bash
   # Terminal 1
   cd backend && npm run dev

   # Terminal 2
   cd frontend && npm run dev
   ```
   Open `http://localhost:5173`.

---

## 7. Environment Variables

See [.env.example](.env.example), [backend/.env.example](backend/.env.example), and [frontend/.env.example](frontend/.env.example).

| Variable | Scope | Description |
| :--- | :--- | :--- |
| `PORT` | Backend | Express server port (default `5000`) |
| `NODE_ENV` | Backend | `development` \| `test` \| `production` |
| `MONGODB_URI` | Backend | MongoDB connection URI |
| `MONGODB_TRANSACTIONS` | Backend | Set `true` on replica sets / MongoDB Atlas for multi-document ACID sessions |
| `JWT_SECRET` | Backend | Required signing secret for JWTs (no hardcoded fallback outside `test`) |
| `JWT_EXPIRES_IN` | Backend | Token lifetime (e.g., `7d`) |
| `CORS_ORIGIN` | Backend | Comma-separated allowed browser origins |
| `SEED_ADMIN_NAME` / `EMAIL` / `PASSWORD` | Seed | Optional admin credentials read only by `seed.ts` |
| `SMTP_HOST` / `PORT` / `SECURE` / `USER` / `PASS` / `FROM` | Backend | Optional SMTP credentials for live inbox delivery of ticket PDF & QR attachments (falls back to preview mode without failing bookings) |
| `SMTP_ETHEREAL` | Backend | Set `true` in non-test environments to generate Ethereal preview URLs when `SMTP_HOST` is unset |
| `VITE_API_URL` | Frontend | API base URL (`/api` for Docker Nginx proxy, `http://localhost:5000/api` for local Vite dev) |
| `FRONTEND_PORT` / `BACKEND_PORT` / `MONGO_PORT` | Compose | Host port mappings for `docker-compose.yml` |

---

## 8. Testing & Verification Report

### Running Tests
```bash
# Backend typecheck, build & integration/unit tests
cd backend && npm run typecheck && npm run build && npm test

# Frontend typecheck, production build & React Testing Library suite
cd frontend && npm run typecheck && npm run build && npm test
```

### Observed Test & Runtime Report

- **Backend (`backend/`)**
  - `npm run typecheck`: Passed (`0` errors)
  - `npm run build` (`tsc`): Passed
  - `npm test` (`jest --runInBand` with `mongodb-memory-server` / local MongoDB 8.0.8 binary):
    - **7 passed, 7 total** test suites; **48 passed, 48 total** tests (`171.347 s` — verified in final check):
      - `tests/health.test.ts` (2 passed)
      - `tests/unit/money.test.ts` (1 passed)
      - `tests/integration/auth.test.ts` (10 passed — includes expired & deleted-user JWT rejection)
      - `tests/integration/events.test.ts` (12 passed — includes capacity lower-bound checks, invalid update rejections, and concurrent event-update vs booking races)
      - `tests/integration/bookings.test.ts` (17 passed — includes 10-way booking race, 5-way cancel race, DB rollback recovery, deleted-event cancellation, and trending exclusion of cancelled bookings)
      - `tests/integration/admin.test.ts` (2 passed — verifies KPIs and lightweight ledger payload without base64 QR bloat)
      - `tests/integration/ticketsQrEmail.test.ts` (4 passed — unique UUID & QR per ticket, MIME PDF + PNG QR attachments, owner-only PDF download & resend email, signed QR check-in & reuse/cancelled/tampered rejection)
- **Frontend (`frontend/`)**
  - `npm run typecheck`: Passed (`0` errors)
  - `npm run build` (`vite build`): Passed (`dist/index.html` `1.09 kB`, CSS `30.49 kB`, JS `356.22 kB` in `13.20 s`)
  - `npm test` (`jest` + React Testing Library + `jsdom`, mocked API modules):
    - **6 passed, 6 total** test suites; **13 passed, 13 total** tests (`27.052 s`):
      - `src/tests/App.test.tsx`
      - `src/tests/DiscoverPage.test.tsx` (URL filter search + backend validation error surfacing)
      - `src/tests/EventDetailsPage.test.tsx` (quantity pricing, sold-out state, live seat refresh on booking conflict)
      - `src/tests/AuthPages.test.tsx` (login/register validation, password visibility toggle, submission)
      - `src/tests/MyTicketsPage.test.tsx` (unique UUID QR passes, PDF/email actions, native `<dialog>` cancellation)
      - `src/tests/AdminPage.test.tsx` (RBAC guard, KPI overview, create/edit/delete events, add seats, check-in sync in Bookings Ledger)
- **Local Standalone Stack & Container Checks**:
  - **Local Full-Stack Smoke Probe**: Compiled `backend/dist/server.js` + `dist/scripts/seed.js` against MongoDB `8.0.8` (`healthStatus: 200`, `db: "connected"`, `10` seeded events) paired with `vite preview` (`status: 200`, `AFTERHOURS` HTML verified).
  - **Backend Production Dependencies**: `npm ci --omit=dev --dry-run --ignore-scripts` confirmed TypeScript `@types/*` packages are excluded from production runtime installs.
  - **Docker Compose**: `docker compose config --quiet` exited `0` (valid YAML and interpolation). Live `docker compose up --build` could not be executed because the Docker Desktop daemon (`//./pipe/dockerDesktopLinuxEngine`) was not running on the verification machine.

---

## 9. Screenshots

No pre-captured screenshots are checked into this repository because the local Docker Desktop daemon and Chrome remote-debugging environment were unavailable during final automated verification. To capture live screenshots locally:

1. Start MongoDB + API + Frontend using either `docker compose up --build` or local `npm run dev` terminals.
2. Seed sample events (`cd backend && npm run seed`) and open `http://localhost:5173`.
3. Key views to inspect:
   - `/` — Discovery homepage (featured hero, category tiles, Trending Now, Weekend Edit, Mood switcher, Curated Collections).
   - `/discover` — Multi-filter search & URL-synced catalog view.
   - `/events/:id` — Immersive event detail view with live capacity meter and quantity stepper.
   - `/my-tickets` — Digital ticket wallet showing per-ticket UUIDs, scannable QR codes, PDF pass download, and cancellation flow.
   - `/admin` — Operations KPI cards, event CRUD/seat management, Bookings Ledger, and Gate QR Check-In scanner.

---

## 10. Deployment Notes

- **Containerized Hosting**: Deploy on any Docker-capable host (VM, Fly.io, Railway, ECS) using `docker-compose.yml` or independent `backend/Dockerfile` and `frontend/Dockerfile` images.
- **Managed PaaS Compatibility**: `frontend/vercel.json` provides SPA history rewrites for Vercel, while `backend/` targets Render + MongoDB Atlas (`MONGODB_TRANSACTIONS=true` supported).
- **No CI/CD Pipeline**: GitHub Actions / CI/CD pipelines were intentionally omitted per repository owner direction so CI/CD concepts can be implemented independently later.

---

## 11. My AI Usage

### AI Tools Used
- **Antigravity (Google DeepMind)** coding agent inside the IDE workspace, alongside the **Modern Web Guidance** CLI (`modern-web-guidance`) for current HTML/accessibility/dialog/form standards.

### Tasks Assisted by AI
- Synthesizing the Phase 1 architectural specification, MongoDB schema/index design, REST contract, and phased roadmap.
- Scaffolding the TypeScript/Express/Mongoose/Vite/Tailwind/Jest monorepo configuration.
- Drafting backend TDD suites (RED phase) and service/controller/validator implementations (GREEN phase), including concurrency tests.
- Building React pages, custom SVG branding (`BrandMark`, `favicon.svg`), native `<dialog>` components, Nginx proxy setup, Dockerfiles, and React Testing Library tests.
- Auditing AFTERHOURS end-to-end (Phases 1–6), fixing event-update concurrency races and transaction boundaries, expanding backend/frontend regression tests, and verifying local stack startup.
- Preserving the complete unedited initial session log under `prompts/session-transcript.jsonl`.

### Independent Decisions & Review Process
- **Scope & Infrastructure Direction**: Directed the phased engineering workflow for **AFTERHOURS**, kept authentication and core AFTERHOURS branding consistent, and explicitly excluded GitHub Actions CI/CD in favor of local verification and portable Docker containerization.
- **Architectural Trade-offs Reviewed**: Chose atomic `findOneAndUpdate` predicates + optimistic CAS + optional replica-set transactions (`withOptionalTransaction`) so both standalone local MongoDB instances and production replica sets enforce oversell/double-cancel/capacity safety; isolated Vite `import.meta.env` from Jest via `@/config/env` path mapping; routed Docker Nginx `/api/` internally to `backend:5000`; and used native `<dialog>` and `<form role="search">` semantics.
- **Verification Discipline**: Every backend endpoint, concurrency race, and frontend flow was tested via `tsc`, `vite build`, `jest`, `seed.js`, and a live local full-stack smoke probe against MongoDB `8.0.8` — identifying and resolving `MongoMemoryServer` startup timeout flakiness, lost-update event edits, stale frontend seat refreshes, and `@types/*` dependency placement.

### What Was Learned
- Designing concurrency guarantees with atomic single-document predicates (`findOneAndUpdate` + CAS retry for capacity updates) prevents overselling, double-cancellation, and lost capacity updates consistently across standalone MongoDB and replica-set deployments.
- Keeping API contracts minimal (e.g., excluding heavy base64 QR PNG payloads from admin ledger tables and deriving `availableSeats` purely server-side) protects data invariants and reduces unnecessary transfer overhead.

---

## 12. Known Limitations

- **Docker Runtime Execution**: `docker compose config --quiet` passed, while `docker compose up --build` has not yet been executed on this machine because Docker Desktop's engine daemon (`dockerDesktopLinuxEngine`) was not running during verification.
- **SMTP Inbox Delivery Requires Credentials**: Without `SMTP_HOST`/`SMTP_USER`/`SMTP_PASS` configured (or `SMTP_ETHEREAL=true`), ticket emails are constructed with full PDF and QR PNG attachments in preview mode (`jsonTransport`) rather than delivered to an external inbox; downloadable PDFs and QR passes remain immediately available in `/my-tickets`.
- **Pagination**: Event and booking list endpoints currently return full filtered sets suitable for indie/mid-sized catalogs; cursor pagination would be the next step at high catalog scale.
- **No Automated CI/CD**: GitHub Actions workflows were intentionally omitted per repository owner request.
