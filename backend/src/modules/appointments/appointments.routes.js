import { Router } from "express";
import { authenticate } from "../../middleware/auth.js";
import { bookingLimiter } from "../../middleware/rateLimiter.js";
import { validate } from "../../middleware/validate.js";
import * as appointmentsController from "./appointments.controller.js";
import {
  appointmentParamsSchema,
  cancelAppointmentSchema,
  createAppointmentSchema,
  listAppointmentsQuerySchema,
  rescheduleAppointmentSchema,
} from "./appointments.validation.js";

const router = Router();

router.use(authenticate);

router.post("/", bookingLimiter, validate(createAppointmentSchema), appointmentsController.create);
router.get("/", validate(listAppointmentsQuerySchema), appointmentsController.list);
router.get("/:id", validate(appointmentParamsSchema), appointmentsController.getById);
router.patch("/:id/reschedule", validate(rescheduleAppointmentSchema), appointmentsController.reschedule);
router.patch("/:id/cancel", validate(cancelAppointmentSchema), appointmentsController.cancel);

export default router;
