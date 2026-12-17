import { asyncHandler } from "../../utils/asyncHandler.js";
import * as appointmentsService from "./appointments.service.js";

export const create = asyncHandler(async (req, res) => {
  const idempotencyKey = req.get("Idempotency-Key") || null;
  const { appointment, deduplicated } = await appointmentsService.createAppointment(
    req.body,
    req.user,
    idempotencyKey,
    req.ip,
  );
  res.status(deduplicated ? 200 : 201).json({
    data: appointment,
    ...(deduplicated ? { deduplicated: true } : {}),
  });
});

export const list = asyncHandler(async (req, res) => {
  const result = await appointmentsService.listAppointments(req.query, req.user);
  res.status(200).json({ data: result.items, pagination: result.pagination });
});

export const getById = asyncHandler(async (req, res) => {
  const appointment = await appointmentsService.getAppointmentById(req.params.id, req.user);
  res.status(200).json({ data: appointment });
});

export const reschedule = asyncHandler(async (req, res) => {
  const updated = await appointmentsService.rescheduleAppointment(
    req.params.id,
    req.body,
    req.user,
    req.ip,
  );
  res.status(200).json({ data: updated });
});

export const cancel = asyncHandler(async (req, res) => {
  const cancelled = await appointmentsService.cancelAppointment(
    req.params.id,
    req.body,
    req.user,
    req.ip,
  );
  res.status(200).json({ data: cancelled });
});
