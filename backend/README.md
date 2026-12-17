# NIA AAMS Backend

Node.js + Express + PostgreSQL + Prisma REST API for the NIA Appointment Booking and Attendance Management System.

## Quick Start

1. Copy environment variables:
   ```bash
   cp .env.example .env
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Generate Prisma client & run migrations:
   ```bash
   npm run prisma:generate
   npm run prisma:migrate
   npm run prisma:seed
   ```
4. Start development server:
   ```bash
   npm run dev
   ```

## Endpoints & Docs
- Health check: `GET /health`
- Readiness probe: `GET /ready`
- Swagger UI: `GET /api/docs`
- OpenAPI JSON: `GET /api/docs.json`
- API v1 base: `/api/v1`

## Testing
- Unit & HTTP smoke tests (no DB required):
  ```bash
  npx vitest run tests/health.test.js tests/reference.test.js
  ```
- Full test suite including PostgreSQL concurrency tests (requires migrated & seeded DB):
  ```bash
  npm test
  ```
- Load test with k6:
  ```bash
  k6 run tests/k6-booking-load.js
  ```
