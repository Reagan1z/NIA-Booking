import { z } from "zod";

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const createAppointmentSchema = z.object({
  body: z.object({
    applicantId: z.string().uuid("applicantId must be a valid UUID").optional(),
    applicantName: z.string().trim().min(2, "applicantName must be at least 2 characters").max(120).optional(),
    applicantPhone: z.string().trim().min(7, "applicantPhone must be a valid phone number").max(25).optional(),
    officeId: z.string().uuid("officeId must be a valid UUID"),
    categoryId: z.string().uuid("categoryId must be a valid UUID"),
    capacityId: z.string().uuid("capacityId must be a valid UUID"),
    date: z.string().regex(dateRegex, "date must be in YYYY-MM-DD format"),
    timeSlot: z.string().min(1, "timeSlot is required").max(32),
    notes: z.string().max(500).optional(),
  }),
});

export const listAppointmentsQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
    officeId: z.string().uuid().optional(),
    categoryId: z.string().uuid().optional(),
    date: z.string().regex(dateRegex).optional(),
    status: z.enum(["SCHEDULED", "PRESENT", "NO_SHOW", "CANCELLED", "RESCHEDULED"]).optional(),
    search: z.string().max(100).optional(),
  }),
});

export const appointmentParamsSchema = z.object({
  params: z.object({
    id: z.string().uuid("Invalid appointment ID"),
  }),
});

export const rescheduleAppointmentSchema = z.object({
  params: z.object({
    id: z.string().uuid("Invalid appointment ID"),
  }),
  body: z.object({
    newCapacityId: z.string().uuid("newCapacityId must be a valid UUID"),
    newDate: z.string().regex(dateRegex, "newDate must be in YYYY-MM-DD format"),
    newTimeSlot: z.string().min(1, "newTimeSlot is required").max(32),
    reason: z.string().max(500).optional(),
  }),
});

export const cancelAppointmentSchema = z.object({
  params: z.object({
    id: z.string().uuid("Invalid appointment ID"),
  }),
  body: z.object({
    reason: z.string().max(500).optional(),
  }),
});
