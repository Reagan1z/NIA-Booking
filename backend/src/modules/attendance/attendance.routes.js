import { Router } from "express";
import { authenticate, authorize, STAFF_ROLES } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import * as attendanceController from "./attendance.controller.js";
import {
  checkInSchema,
  dailyReportQuerySchema,
  listAttendanceQuerySchema,
} from "./attendance.validation.js";

const router = Router();

router.use(authenticate, authorize(...STAFF_ROLES));

router.get("/", validate(listAttendanceQuerySchema), attendanceController.list);
router.post("/check-in", validate(checkInSchema), attendanceController.checkIn);
router.get("/reports", validate(dailyReportQuerySchema), attendanceController.reports);

export default router;
