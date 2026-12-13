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
                                                              (Atomic findOneAndUpdate + optional Replica Set Tx)
```

### Key Architectural Guarantees
- **Concurrency & Oversell Prevention**: `bookEventTickets` executes an atomic conditional `Event.findOneAndUpdate({ _id, dateTime: { $gt: now }, availableSeats: { $gte: tickets } }, { $inc: { availableSeats: -tickets } })` with compensating seat rollback if booking creation fails (plus optional Mongoose `ClientSession` transactions when `MONGODB_TRANSACTIONS=true`).
- **Double-Cancellation Protection**: `cancelUserBooking` enforces ownership, pre-event cutoff, and an atomic `Booking.findOneAndUpdate({ _id, userId, status: 'confirmed' }, { $set: { status: 'cancelled' } })` transition so concurrent cancellation requests can never restore seats twice.
- **Price Snapshot Integrity**: Bookings store `ticketPriceAtBooking` and `totalPrice` rounded to two decimal places (`Math.round(price * qty * 100) / 100`), remaining immutable even if an admin edits an event's price later.
- **Deleted Event Resilience**: `Booking` persists a compact `eventSnapshot` fallback so user booking history remains readable even if an event is deleted.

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

### Observed Test Report (Verified After Final Code Edits)

- **Backend (`backend/`)**
  - `npm run typecheck`: Passed (`0` errors)
  - `npm run build` (`tsc`): Passed
  - `npm test` (`jest --runInBand` with `mongodb-memory-server` / local MongoDB 8.0 binary):
    - **7 passed, 7 total** test suites; **39 passed, 39 total** tests (`105.915 s`):
      - `tests/health.test.ts` (2 passed)
      - `tests/unit/money.test.ts` (1 passed)
      - `tests/integration/auth.test.ts` (9 passed)
      - `tests/integration/events.test.ts` (9 passed)
      - `tests/integration/bookings.test.ts` (12 passed — including 10-way simultaneous booking race & 5-way simultaneous cancel race)
      - `tests/integration/admin.test.ts` (2 passed)
      - `tests/integration/ticketsQrEmail.test.ts` (4 passed — unique UUID & QR per ticket, MIME PDF + PNG QR attachments, owner-only PDF download & resend email, signed QR check-in & reuse/cancelled/tampered rejection)
- **Frontend (`frontend/`)**
  - `npm run typecheck`: Passed (`0` errors)
  - `npm run build` (`vite build`): Passed (`dist/index.html`, CSS `30.37 kB`, JS `355.18 kB` in `16.86 s`)
  - `npm test` (`jest` + React Testing Library + `jsdom`, mocked API layer):
    - **6 passed, 6 total** test suites; **9 passed, 9 total** tests (`33.923 s`):
      - `src/tests/App.test.tsx` (1 passed)
      - `src/tests/DiscoverPage.test.tsx` (1 passed)
      - `src/tests/EventDetailsPage.test.tsx` (2 passed)
      - `src/tests/AuthPages.test.tsx` (2 passed)
      - `src/tests/MyTicketsPage.test.tsx` (1 passed)
      - `src/tests/AdminPage.test.tsx` (2 passed)
- **Container Configuration**:
  - `docker compose config -q`: Exited `0` (valid YAML and environment interpolation).

---

## 9. Deployment Notes

- **Containerized Hosting**: Deploy directly on any Docker-capable VM, Fly.io, Railway, or ECS using `docker-compose.yml` or the independent `backend/Dockerfile` and `frontend/Dockerfile`.
- **Managed PaaS Compatibility**: `frontend/vercel.json` provides SPA history rewrites for Vercel, while `backend/` targets Render + MongoDB Atlas (`MONGODB_TRANSACTIONS=true` supported).
- *Note*: GitHub Actions CI/CD was intentionally omitted per project owner instruction in favor of portable Docker containerization.

---

## 10. My AI Usage

### AI Tools Used
- **Antigravity (Google DeepMind)** coding agent inside the IDE workspace, alongside the **Modern Web Guidance** CLI (`modern-web-guidance`) for current HTML/accessibility/dialog/form standards.

### Tasks Assisted by AI
- Synthesizing the Phase 1 architectural specification, MongoDB schema/index design, REST contract, and 8-phase roadmap.
- Scaffolding the TypeScript/Express/Mongoose/Vite/Tailwind/Jest monorepo configuration.
- Drafting backend TDD suites (RED phase) and service/controller/validator implementations (GREEN phase), including concurrency tests.
- Building React pages, custom SVG branding (`BrandMark`, `favicon.svg`), native `<dialog>` components, Nginx proxy setup, Dockerfiles, and React Testing Library tests.
- Preserving the complete unedited session log under `prompts/session-transcript.jsonl`.

### Independent Decisions & Review Process
- **Scope & Infrastructure Direction**: Directed the phased review workflow, provided the target repository (`TicketRoom`), and explicitly pivoted Phase 7 away from GitHub Actions CI/CD toward Docker containerization for portable execution.
- **Architectural Trade-offs Reviewed**: Chose atomic `findOneAndUpdate` preconditions + optional transactions over replica-set-only transactions so tests and standalone MongoDB instances execute reliably; isolated Vite `import.meta.env` from Jest via `@/config/env` path mapping; routed Docker Nginx `/api/` internally to `backend:5000` for zero-config origin portability; and replaced `<search>` with `<form role="search">` to eliminate React 18 DOM warnings while preserving ARIA landmarks.
- **Verification Discipline**: Every backend endpoint and frontend flow was verified by running `tsc`, `vite build`, `jest`, `seed.ts` against MongoDB 8.0, and `docker compose config -q` after edits, catching and resolving real issues (`jest.config.ts` needing `ts-node`, `mongodb-memory-server` postinstall download hangs, `@types/react-dom` version mismatch, `lucide-react` ESM Jest mapping, and React `autoCorrect` casing).

### What Was Learned
- Designing concurrency guarantees with atomic single-document predicates (`findOneAndUpdate`) gives deterministic oversell/double-cancel protection across both standalone local MongoDB instances and production replica sets.
- Consulting platform-level web standards early (`<dialog>`, native form semantics, `overscroll-behavior`, and explicit non-credential disclosures on visual pass stubs) avoids fragile custom modal/focus-trap code.

---

## 11. Known Limitations

- **Live Browser & Docker Daemon Runtime Checks**: Automated Chrome DevTools browser inspection (`chrome_devtools` MCP) could not connect because Chrome remote debugging (`DevToolsActivePort`) was inactive, and Docker Desktop's engine daemon (`dockerDesktopLinuxEngine`) was not running during container verification—so `docker compose up --build` and live browser screenshot capture have not yet been executed on this machine.
- **SMTP Inbox Delivery Requires Credentials**: Without `SMTP_HOST`/`SMTP_USER`/`SMTP_PASS` configured (or `SMTP_ETHEREAL=true`), ticket emails are constructed with full PDF and QR PNG attachments in preview mode (`jsonTransport`) rather than delivered to an external inbox; downloadable PDFs and QR passes remain immediately available in `/my-tickets`.
- **Pagination**: Event and booking list endpoints currently return full filtered sets suitable for indie/mid-sized catalogs; cursor pagination would be the next step at high catalog scale.
- **CI/CD**: Automated GitHub Actions workflow files were intentionally omitted per user request.
