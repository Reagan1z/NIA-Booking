import { z } from "zod";

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const listAttendanceQuerySchema = z.object({
  query: z.object({
    officeId: z.string().uuid().optional(),
    date: z.string().regex(dateRegex, "date must be in YYYY-MM-DD format").optional(),
    categoryId: z.string().uuid().optional(),
    status: z.enum(["SCHEDULED", "PRESENT", "NO_SHOW", "RESCHEDULED"]).optional(),
    search: z.string().max(100).optional(),
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(50),
  }),
});

export const checkInSchema = z.object({
  body: z.object({
    appointmentId: z.string().uuid("appointmentId must be a valid UUID"),
    status: z.enum(["PRESENT", "NO_SHOW"]),
    notes: z.string().max(500).optional(),
  }),
});

export const dailyReportQuerySchema = z.object({
  query: z.object({
    officeId: z.string().uuid().optional(),
    date: z.string().regex(dateRegex, "date must be in YYYY-MM-DD format").optional(),
  }),
});
