import { z } from "zod";

export const availabilityQuerySchema = z.object({
  query: z.object({
    officeId: z.string().uuid().optional(),
    categoryId: z.string().uuid().optional(),
    categoryCode: z
      .enum(["NEW_CARD_REGISTRATION", "RECORD_UPDATE", "CARD_REPLACEMENT"])
      .optional(),
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format")
      .optional(),
  }),
});

export const officeAvailabilityParamsSchema = z.object({
  params: z.object({
    officeId: z.string().uuid("Valid officeId UUID is required"),
  }),
  query: z.object({
    categoryId: z.string().uuid().optional(),
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format")
      .optional(),
  }),
});
