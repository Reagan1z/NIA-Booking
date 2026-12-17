import { Router } from "express";
import { ADMIN_ROLES, authenticate, authorize, STAFF_ROLES } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import { listAppointmentsQuerySchema } from "../appointments/appointments.validation.js";
import * as adminController from "./admin.controller.js";
import {
  auditLogsQuerySchema,
  createStaffSchema,
  paginationQuerySchema,
  updateOfficeSettingsSchema,
  updateStaffStatusSchema,
  upsertCapacitySchema,
} from "./admin.validation.js";

const router = Router();

router.use(authenticate);

// Staff-accessible operational endpoints
router.get("/dashboard", authorize(...STAFF_ROLES), adminController.dashboard);
router.get(
  "/appointments",
  authorize(...STAFF_ROLES),
  validate(listAppointmentsQuerySchema),
  adminController.listAppointments,
);
router.get(
  "/applicants",
  authorize(...STAFF_ROLES),
  validate(paginationQuerySchema),
  adminController.listApplicants,
);

// Administrator-only endpoints
router.get("/staff", authorize(...ADMIN_ROLES), validate(paginationQuerySchema), adminController.listStaff);
router.post("/staff", authorize(...ADMIN_ROLES), validate(createStaffSchema), adminController.createStaff);
router.patch(
  "/staff/:id/status",
  authorize(...ADMIN_ROLES),
  validate(updateStaffStatusSchema),
  adminController.updateStaffStatus,
);
router.get("/audit-logs", authorize(...ADMIN_ROLES), validate(auditLogsQuerySchema), adminController.auditLogs);
router.get("/settings", authorize(...ADMIN_ROLES), adminController.getSettings);
router.patch(
  "/settings",
  authorize(...ADMIN_ROLES),
  validate(updateOfficeSettingsSchema),
  adminController.updateSettings,
);
router.post(
  "/capacities",
  authorize(...ADMIN_ROLES),
  validate(upsertCapacitySchema),
  adminController.upsertCapacity,
);

export default router;
