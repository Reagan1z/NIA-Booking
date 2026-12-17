import { Router } from "express";
import { authenticate, authorize, STAFF_ROLES } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import * as reportsController from "./reports.controller.js";
import { reportExportQuerySchema, reportSummaryQuerySchema } from "./reports.validation.js";

const router = Router();

router.use(authenticate, authorize(...STAFF_ROLES));

router.get("/summary", validate(reportSummaryQuerySchema), reportsController.summary);
router.get("/export", validate(reportExportQuerySchema), reportsController.exportReport);

export default router;
