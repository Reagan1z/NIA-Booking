import { asyncHandler } from "../../utils/asyncHandler.js";
import * as availabilityService from "./availability.service.js";

export const getOffices = asyncHandler(async (_req, res) => {
  const offices = await availabilityService.listActiveOffices();
  res.status(200).json({ data: offices });
});

export const getCategories = asyncHandler(async (_req, res) => {
  const categories = await availabilityService.listActiveCategories();
  res.status(200).json({ data: categories });
});

export const getAvailability = asyncHandler(async (req, res) => {
  const slots = await availabilityService.checkAvailability(req.query);
  res.status(200).json({ data: slots });
});

export const getOfficeAvailability = asyncHandler(async (req, res) => {
  const result = await availabilityService.getOfficeAvailability(req.params.officeId, req.query);
  res.status(200).json({ data: result });
});
