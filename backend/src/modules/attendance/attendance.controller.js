import { asyncHandler } from "../../utils/asyncHandler.js";
import * as attendanceService from "./attendance.service.js";

export const list = asyncHandler(async (req, res) => {
  const result = await attendanceService.listDailyRegister(req.query);
  res.status(200).json({
    data: result.items,
    summary: result.summary,
    date: result.date,
    pagination: result.pagination,
  });
});

export const checkIn = asyncHandler(async (req, res) => {
  const result = await attendanceService.markAttendance(req.body, req.user.id, req.ip);
  res.status(201).json({ data: result });
});

export const reports = asyncHandler(async (req, res) => {
  const report = await attendanceService.getDailyAttendanceReport(req.query);
  res.status(200).json({ data: report });
});
