import { asyncHandler } from "../../utils/asyncHandler.js";
import * as applicantsService from "./applicants.service.js";

export const getMe = asyncHandler(async (req, res) => {
  const profile = await applicantsService.getMyApplicantProfile(req.user.id);
  res.status(200).json({ data: profile });
});

export const updateMe = asyncHandler(async (req, res) => {
  const updated = await applicantsService.updateMyApplicantProfile(req.user.id, req.body);
  res.status(200).json({ data: updated });
});

export const myAppointments = asyncHandler(async (req, res) => {
  const result = await applicantsService.getMyAppointments(req.user.id, req.query);
  res.status(200).json({ data: result.items, pagination: result.pagination });
});
