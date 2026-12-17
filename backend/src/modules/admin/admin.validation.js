import { z } from "zod";

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const paginationQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
    search: z.string().max(100).optional(),
  }),
});

export const createStaffSchema = z.object({
  body: z.object({
    fullName: z.string().min(2).max(120),
    email: z.string().email(),
    staffId: z.string().min(3).max(40),
    password: z.string().min(8).max(128),
    role: z.enum([
      "RECEPTION_OFFICER",
      "APPOINTMENT_OFFICER",
      "REGISTRATION_OFFICER",
      "APPROVAL_OFFICER",
      "OFFICE_ADMINISTRATOR",
    ]),
  }),
});

export const updateStaffStatusSchema = z.object({
  params: z.object({
    id: z.string().uuid("Invalid staff user ID"),
  }),
  body: z.object({
    isActive: z.boolean(),
  }),
});

export const auditLogsQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
    category: z.string().max(50).optional(),
    action: z.string().max(80).optional(),
    entityType: z.string().max(50).optional(),
    search: z.string().max(100).optional(),
  }),
});

export const updateOfficeSettingsSchema = z.object({
  body: z.object({
    officeId: z.string().uuid("officeId must be a valid UUID"),
    name: z.string().min(2).max(120).optional(),
    location: z.string().min(2).max(200).optional(),
    phone: z.string().max(30).optional(),
    email: z.string().email().optional(),
    openTime: z.string().regex(/^\d{2}:\d{2}$/, "openTime must be HH:MM").optional(),
    closeTime: z.string().regex(/^\d{2}:\d{2}$/, "closeTime must be HH:MM").optional(),
    slotDurationMin: z.coerce.number().int().min(10).max(180).optional(),
    workingDays: z.array(z.string()).min(1).optional(),
    isActive: z.boolean().optional(),
  }),
});

export const upsertCapacitySchema = z.object({
  body: z.object({
    officeId: z.string().uuid(),
    categoryId: z.string().uuid(),
    date: z.string().regex(dateRegex, "date must be YYYY-MM-DD"),
    timeSlot: z.string().min(1).max(32),
    maxCapacity: z.coerce.number().int().positive().max(500),
  }),
});
