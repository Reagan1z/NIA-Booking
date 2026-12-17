import { Router } from "express";
import { authenticate } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import * as applicantsController from "./applicants.controller.js";
import { myAppointmentsQuerySchema, updateMeSchema } from "./applicants.validation.js";

const router = Router();

router.use(authenticate);

router.get("/me", applicantsController.getMe);
router.patch("/me", validate(updateMeSchema), applicantsController.updateMe);
router.get(
  "/me/appointments",
  validate(myAppointmentsQuerySchema),
  applicantsController.myAppointments,
);

export default router;
