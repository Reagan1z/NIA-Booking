import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { AppError, NotFoundError } from "../utils/errors.js";

export function notFoundHandler(req, _res, next) {
  next(new NotFoundError(`Route ${req.method} ${req.originalUrl} not found`));
}

const DB_UNAVAILABLE_CODES = new Set([
  "ECONNREFUSED",
  "ETIMEDOUT",
  "ENOTFOUND",
  "ECONNRESET",
  "P1001",
  "P1002",
  "P1008",
  "P1017",
  "57P01",
]);

export function errorHandler(err, req, res, _next) {
  const requestId = req.id || req.headers["x-request-id"];

  // Handle database connectivity / initialization errors cleanly without leaking Prisma internals
  if (DB_UNAVAILABLE_CODES.has(err?.code) || err?.name === "PrismaClientInitializationError") {
    logger.error({ err, requestId, path: req.originalUrl }, "Database connection unavailable");
    return res.status(503).json({
      error: {
        code: "DATABASE_UNAVAILABLE",
        message: "Database service is currently unavailable. Please verify PostgreSQL is running.",
        requestId,
      },
    });
  }

  // Handle Prisma known request errors cleanly without leaking SQL/schema details
  if (err?.code === "P2002") {
    return res.status(409).json({
      error: {
        code: "DUPLICATE_RESOURCE",
        message: "A record with the same unique identifier already exists.",
        requestId,
      },
    });
  }

  if (err?.code === "P2025") {
    return res.status(404).json({
      error: {
        code: "NOT_FOUND",
        message: "Requested record was not found.",
        requestId,
      },
    });
  }

  if (err?.code === "P2003") {
    return res.status(400).json({
      error: {
        code: "INVALID_REFERENCE",
        message: "Referenced resource does not exist or cannot be modified.",
        requestId,
      },
    });
  }

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
        requestId,
      },
    });
  }

  // Malformed JSON payload
  if (err?.type === "entity.parse.failed") {
    return res.status(400).json({
      error: {
        code: "INVALID_JSON",
        message: "Malformed JSON request body.",
        requestId,
      },
    });
  }

  logger.error({ err, requestId, path: req.originalUrl }, "Unhandled server error");

  return res.status(500).json({
    error: {
      code: "INTERNAL_SERVER_ERROR",
      message: env.NODE_ENV === "production" ? "An unexpected error occurred." : err.message,
      requestId,
    },
  });
}
