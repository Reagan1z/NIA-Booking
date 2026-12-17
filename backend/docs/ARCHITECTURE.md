# NIA AAMS Backend Architecture & Operations Guide

## 1. Overview
The NIA Appointment Booking & Attendance Management System (NIA AAMS) backend is a **modular monolith** built with Node.js (ESM), Express.js, PostgreSQL, Prisma ORM, and optional Redis/BullMQ.

It strictly handles **appointment booking, availability management, attendance tracking, and administrative reporting**. Payment processing is explicitly excluded.

## 2. Modular Structure
- `src/modules/auth` — Applicant registration, staff/applicant login, JWT access/refresh tokens, logout.
- `src/modules/applicants` — Applicant self-service profile (`GET/PATCH /applicants/me`) and appointment history.
- `src/modules/availability` — Public office listing, category listing, and real-time slot capacity lookup.
- `src/modules/appointments` — Atomic booking, idempotency deduplication, rescheduling, and cancellation.
- `src/modules/attendance` — Daily appointment register, check-in (`PRESENT` / `NO_SHOW`), duplicate prevention, and daily attendance reports.
- `src/modules/admin` — Dashboard metrics, staff account lifecycle, office settings, slot capacity management, and audit logs.
- `src/modules/reports` — Operational summary metrics and CSV/JSON exports.
- `src/modules/notifications` & `src/jobs` — Non-blocking notification persistence and optional BullMQ background worker.
- `src/modules/audit` — Transactional and standalone audit trail logging.

## 3. Concurrency Control & Booking Integrity
Preventing overbooking under simultaneous requests is enforced inside PostgreSQL transactions:

```sql
UPDATE appointment_capacities
SET booked_count = booked_count + 1, updated_at = NOW()
WHERE id = $1
  AND office_id = $2
  AND category_id = $3
  AND date = $4::date
  AND time_slot = $5
  AND booked_count < max_capacity
RETURNING id, max_capacity, booked_count
```

- PostgreSQL row-level locking on `appointment_capacities` serializes concurrent updates to the same slot.
- If `0` rows are returned because `booked_count >= max_capacity`, the transaction aborts and returns `409 Conflict` (`CAPACITY_EXCEEDED`).
- `Idempotency-Key` header is supported on `POST /api/v1/appointments` and backed by a unique constraint on `appointments.idempotency_key`.
- Redis is **never** used as the authoritative source for appointment capacity.

## 4. Appointment Category Date Rules
- `NEW_CARD_REGISTRATION`: uses `ASSIGNED` appointment dates (`NCB-YYYY-XXXXXX`).
- `RECORD_UPDATE`: uses `ESTIMATED` appointment dates (`BKG-YYYY-XXXXXX`).
- `CARD_REPLACEMENT`: uses `ESTIMATED` appointment dates (`BKG-YYYY-XXXXXX`).

## 5. Connection Pooling & Scalability
- Instances are stateless; JWTs and PostgreSQL/Redis hold all shared state.
- `pg.Pool` is configured via environment variables:
  - `DB_POOL_MAX` (default `20`)
  - `DB_POOL_MIN` (default `2`)
  - `DB_POOL_IDLE_MS` (default `30000`)
  - `DB_POOL_CONN_TIMEOUT_MS` (default `5000`)
- Liveness (`GET /health`) and readiness (`GET /ready`) probes expose DB/Redis health and live pool metrics for load balancers.

## 6. Configurable Business Rules & Assumptions
Where NIA operational policies were not explicitly specified, they are exposed as environment variables:
- `ALLOW_MULTI_CATEGORY_BOOKINGS` (default `true`): whether an applicant may hold active bookings in multiple categories simultaneously (same-category duplicate active bookings are always blocked).
- `RESCHEDULE_CUTOFF_HOURS` (default `24`): minimum hours before an appointment that an applicant can self-reschedule.
- `CANCEL_CUTOFF_HOURS` (default `24`): minimum hours before an appointment that an applicant can self-cancel.
- `REDIS_ENABLED` (default `false`): enables Redis caching for offices/categories and BullMQ notification workers; when disabled, the API operates cleanly against PostgreSQL alone.
