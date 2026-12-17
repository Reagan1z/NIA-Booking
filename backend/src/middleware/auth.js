import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { ForbiddenError, UnauthorizedError } from "../utils/errors.js";

export function authenticate(req, _res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return next(new UnauthorizedError("Missing or invalid Authorization header"));
  }

  const token = authHeader.slice(7).trim();
  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET);
    req.user = {
      id: payload.sub,
      email: payload.email,
      fullName: payload.fullName,
      staffId: payload.staffId || null,
      applicantId: payload.applicantId || null,
      roles: Array.isArray(payload.roles) ? payload.roles : [],
    };
    return next();
  } catch {
    return next(new UnauthorizedError("Invalid or expired access token"));
  }
}

export function authorize(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new UnauthorizedError("Authentication required"));
    }

    const hasRole = req.user.roles.some((role) => allowedRoles.includes(role));
    if (!hasRole) {
      return next(new ForbiddenError("Insufficient permissions for this operation"));
    }

    return next();
  };
}

export const STAFF_ROLES = [
  "RECEPTION_OFFICER",
  "APPOINTMENT_OFFICER",
  "REGISTRATION_OFFICER",
  "APPROVAL_OFFICER",
  "OFFICE_ADMINISTRATOR",
];

export const ADMIN_ROLES = ["OFFICE_ADMINISTRATOR"];
