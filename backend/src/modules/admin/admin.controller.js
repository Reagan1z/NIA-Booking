import { asyncHandler } from "../../utils/asyncHandler.js";
import * as appointmentsService from "../appointments/appointments.service.js";
import * as adminService from "./admin.service.js";

export const dashboard = asyncHandler(async (_req, res) => {
  const stats = await adminService.getDashboardStats();
  res.status(200).json({ data: stats });
});

export const listAppointments = asyncHandler(async (req, res) => {
  const result = await appointmentsService.listAppointments(req.query, req.user);
  res.status(200).json({ data: result.items, pagination: result.pagination });
});

export const listApplicants = asyncHandler(async (req, res) => {
  const result = await adminService.listApplicants(req.query);
  res.status(200).json({ data: result.items, pagination: result.pagination });
});

export const listStaff = asyncHandler(async (req, res) => {
  const result = await adminService.listStaff(req.query);
  res.status(200).json({ data: result.items, pagination: result.pagination });
});

export const createStaff = asyncHandler(async (req, res) => {
  const staff = await adminService.createStaffAccount(req.body, req.user.id, req.ip);
  res.status(201).json({ data: staff });
});

export const updateStaffStatus = asyncHandler(async (req, res) => {
  const updated = await adminService.updateStaffStatus(
    req.params.id,
    req.body.isActive,
    req.user.id,
    req.ip,
  );
  res.status(200).json({ data: updated });
});

export const auditLogs = asyncHandler(async (req, res) => {
  const result = await adminService.getAuditLogs(req.query);
  res.status(200).json({ data: result.items, pagination: result.pagination });
});

export const getSettings = asyncHandler(async (_req, res) => {
  const settings = await adminService.getSettings();
  res.status(200).json({ data: settings });
});

export const updateSettings = asyncHandler(async (req, res) => {
  const updated = await adminService.updateOfficeSettings(req.body, req.user.id, req.ip);
  res.status(200).json({ data: updated });
});

export const upsertCapacity = asyncHandler(async (req, res) => {
  const slot = await adminService.upsertCapacity(req.body, req.user.id, req.ip);
  res.status(200).json({ data: slot });
});
