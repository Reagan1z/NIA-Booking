import { asyncHandler } from "../../utils/asyncHandler.js";
import * as reportsService from "./reports.service.js";

export const summary = asyncHandler(async (req, res) => {
  const report = await reportsService.getSummaryReport(req.query);
  res.status(200).json({ data: report });
});

export const exportReport = asyncHandler(async (req, res) => {
  const { format } = req.query;
  const result = await reportsService.exportAppointmentsReport(req.query);

  if (format === "json") {
    return res.status(200).json({ data: result.rows });
  }

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="nia-appointments-report.csv"');
  return res.status(200).send(result.csv);
});
