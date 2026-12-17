import { z } from "zod";

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const reportSummaryQuerySchema = z.object({
  query: z.object({
    officeId: z.string().uuid().optional(),
    startDate: z.string().regex(dateRegex, "startDate must be YYYY-MM-DD").optional(),
    endDate: z.string().regex(dateRegex, "endDate must be YYYY-MM-DD").optional(),
  }),
});

export const reportExportQuerySchema = z.object({
  query: z.object({
    officeId: z.string().uuid().optional(),
    startDate: z.string().regex(dateRegex, "startDate must be YYYY-MM-DD").optional(),
    endDate: z.string().regex(dateRegex, "endDate must be YYYY-MM-DD").optional(),
    format: z.enum(["csv", "json"]).default("csv"),
  }),
});
