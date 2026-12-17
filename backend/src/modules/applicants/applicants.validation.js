import { z } from "zod";

export const updateMeSchema = z.object({
  body: z.object({
    fullName: z.string().trim().min(2).max(120).optional(),
    phone: z.string().trim().min(7).max(25).optional(),
    email: z.string().trim().email().toLowerCase().optional(),
  }),
});

export const myAppointmentsQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
    status: z.enum(["SCHEDULED", "PRESENT", "NO_SHOW", "CANCELLED", "RESCHEDULED"]).optional(),
  }),
});
