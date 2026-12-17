export const openApiSpec = {
  openapi: "3.0.3",
  info: {
    title: "NIA Appointment Booking & Attendance Management API",
    version: "1.0.0",
    description:
      "Production-minded REST API for National Identification Authority (NIA) appointment scheduling, atomic capacity enforcement, attendance register management, and operational reporting. No payment processing is included.",
  },
  servers: [
    {
      url: "/api/v1",
      description: "API v1",
    },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
      },
    },
  },
  tags: [
    { name: "Health", description: "Liveness and readiness probes" },
    { name: "Auth", description: "Authentication and session management" },
    { name: "Applicants", description: "Applicant self-service profile and booking history" },
    { name: "Availability", description: "Offices, appointment categories, and slot capacity lookup" },
    { name: "Appointments", description: "Atomic appointment booking, rescheduling, and cancellation" },
    { name: "Attendance", description: "Daily appointment register and check-in management" },
    { name: "Admin", description: "Staff management, office settings, capacity setup, and audit logs" },
    { name: "Reports", description: "Operational metrics and CSV/JSON exports" },
  ],
  paths: {
    "/auth/register": {
      post: {
        tags: ["Auth"],
        summary: "Register a new applicant user account",
        responses: { 201: { description: "Applicant registered" }, 409: { description: "Email already exists" } },
      },
    },
    "/auth/login": {
      post: {
        tags: ["Auth"],
        summary: "Authenticate applicant or staff user",
        responses: { 200: { description: "Access and refresh tokens issued" }, 401: { description: "Invalid credentials" } },
      },
    },
    "/auth/refresh": {
      post: {
        tags: ["Auth"],
        summary: "Issue a new access token from a valid refresh token",
        responses: { 200: { description: "New token pair" }, 401: { description: "Invalid refresh token" } },
      },
    },
    "/auth/logout": {
      post: {
        tags: ["Auth"],
        summary: "Logout and audit session termination",
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: "Logged out" } },
      },
    },
    "/applicants/me": {
      get: {
        tags: ["Applicants"],
        summary: "Get current applicant profile",
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: "Applicant profile" } },
      },
      patch: {
        tags: ["Applicants"],
        summary: "Update current applicant profile",
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: "Updated profile" } },
      },
    },
    "/applicants/me/appointments": {
      get: {
        tags: ["Applicants"],
        summary: "Get current applicant appointment history",
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: "Paginated appointments" } },
      },
    },
    "/availability/offices": {
      get: {
        tags: ["Availability"],
        summary: "List active NIA offices",
        responses: { 200: { description: "Active offices" } },
      },
    },
    "/availability/categories": {
      get: {
        tags: ["Availability"],
        summary: "List active appointment categories (New Card Registration, Record Update, Card Replacement)",
        responses: { 200: { description: "Appointment categories" } },
      },
    },
    "/availability": {
      get: {
        tags: ["Availability"],
        summary: "Query available appointment slots",
        responses: { 200: { description: "Slot capacities" } },
      },
    },
    "/availability/{officeId}": {
      get: {
        tags: ["Availability"],
        summary: "Get availability for a specific office",
        parameters: [{ name: "officeId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        responses: { 200: { description: "Office slots" } },
      },
    },
    "/appointments": {
      post: {
        tags: ["Appointments"],
        summary: "Atomically book an appointment (supports Idempotency-Key header)",
        security: [{ bearerAuth: [] }],
        responses: {
          201: { description: "Appointment created" },
          409: { description: "Capacity exceeded or duplicate booking" },
        },
      },
      get: {
        tags: ["Appointments"],
        summary: "List appointments (scoped to applicant or full list for staff)",
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: "Paginated appointments" } },
      },
    },
    "/appointments/{id}": {
      get: {
        tags: ["Appointments"],
        summary: "Get appointment details by ID",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        responses: { 200: { description: "Appointment details" } },
      },
    },
    "/appointments/{id}/reschedule": {
      patch: {
        tags: ["Appointments"],
        summary: "Atomically reschedule an appointment to a new slot",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        responses: { 200: { description: "Appointment rescheduled" }, 409: { description: "Cutoff passed or slot full" } },
      },
    },
    "/appointments/{id}/cancel": {
      patch: {
        tags: ["Appointments"],
        summary: "Cancel an appointment and release its capacity slot",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        responses: { 200: { description: "Appointment cancelled" } },
      },
    },
    "/attendance": {
      get: {
        tags: ["Attendance"],
        summary: "Get daily appointment register for an office and date",
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: "Daily register with summary counts" } },
      },
    },
    "/attendance/check-in": {
      post: {
        tags: ["Attendance"],
        summary: "Mark applicant PRESENT or NO_SHOW (prevents duplicate records)",
        security: [{ bearerAuth: [] }],
        responses: { 201: { description: "Attendance recorded" }, 409: { description: "Attendance already marked" } },
      },
    },
    "/attendance/reports": {
      get: {
        tags: ["Attendance"],
        summary: "Get daily attendance report and history",
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: "Daily attendance report" } },
      },
    },
    "/admin/dashboard": {
      get: {
        tags: ["Admin"],
        summary: "Get operational dashboard metrics",
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: "Dashboard summary" } },
      },
    },
    "/admin/staff": {
      get: { tags: ["Admin"], summary: "List staff accounts", security: [{ bearerAuth: [] }], responses: { 200: { description: "Staff list" } } },
      post: { tags: ["Admin"], summary: "Create staff account", security: [{ bearerAuth: [] }], responses: { 201: { description: "Staff created" } } },
    },
    "/admin/audit-logs": {
      get: { tags: ["Admin"], summary: "Query audit logs", security: [{ bearerAuth: [] }], responses: { 200: { description: "Audit log entries" } } },
    },
    "/reports/summary": {
      get: { tags: ["Reports"], summary: "Get operational summary report", security: [{ bearerAuth: [] }], responses: { 200: { description: "Report summary" } } },
    },
    "/reports/export": {
      get: { tags: ["Reports"], summary: "Export appointments report as CSV or JSON", security: [{ bearerAuth: [] }], responses: { 200: { description: "Exported file" } } },
    },
  },
};
