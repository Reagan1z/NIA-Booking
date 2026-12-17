import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import * as availabilityController from "./availability.controller.js";
import {
  availabilityQuerySchema,
  officeAvailabilityParamsSchema,
} from "./availability.validation.js";

const router = Router();

router.get("/offices", availabilityController.getOffices);
router.get("/categories", availabilityController.getCategories);
router.get("/", validate(availabilityQuerySchema), availabilityController.getAvailability);
router.get(
  "/:officeId",
  validate(officeAvailabilityParamsSchema),
  availabilityController.getOfficeAvailability,
);

export default router;
