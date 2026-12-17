import express from "express";
import cors from "cors";
import helmet from "helmet";
import swaggerUi from "swagger-ui-express";
import { env } from "./config/env.js";
import { getPoolMetrics, prisma } from "./config/prisma.js";
import { getRedisClient } from "./config/redis.js";
import { openApiSpec } from "./config/swagger.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { apiLimiter } from "./middleware/rateLimiter.js";
import { requestLogger } from "./middleware/requestId.js";
import adminRoutes from "./modules/admin/admin.routes.js";
import applicantsRoutes from "./modules/applicants/applicants.routes.js";
import appointmentsRoutes from "./modules/appointments/appointments.routes.js";
import attendanceRoutes from "./modules/attendance/attendance.routes.js";
import authRoutes from "./modules/auth/auth.routes.js";
import availabilityRoutes from "./modules/availability/availability.routes.js";
import reportsRoutes from "./modules/reports/reports.routes.js";

const app = express();

// Trust first proxy (load balancer / reverse proxy)
app.set("trust proxy", 1);

// Security headers and CORS
const allowedOrigins = env.CORS_ORIGIN.split(",")
  .map((o) => o.trim().replace(/\/+$/, ""))
  .filter(Boolean);

app.use(helmet());
app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "Idempotency-Key", "X-Request-Id"],
  }),
);

// Request correlation & structured logging
app.use(requestLogger);

// Request body size limits
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false, limit: "1mb" }));

// Request timeout safeguard
app.use((req, res, next) => {
  res.setTimeout(env.REQUEST_TIMEOUT_MS, () => {
    if (!res.headersSent) {
      res.status(503).json({
        error: {
          code: "REQUEST_TIMEOUT",
          message: "Request timed out before completion.",
          requestId: req.id,
        },
      });
    }
  });
  next();
});

// Liveness & readiness probes (unthrottled for load balancers)
app.get("/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
    service: "nia-aams-backend",
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

app.get("/ready", async (_req, res) => {
  const checks = { database: "down", redis: env.REDIS_ENABLED ? "down" : "disabled" };
  let healthy = true;

  try {
    await prisma.$queryRaw`SELECT 1`;
    checks.database = "up";
  } catch {
    healthy = false;
  }

  if (env.REDIS_ENABLED) {
    const redis = getRedisClient();
    try {
      if (redis && (await redis.ping()) === "PONG") {
        checks.redis = "up";
      } else {
        healthy = false;
      }
    } catch {
      healthy = false;
    }
  }

  res.status(healthy ? 200 : 503).json({
    status: healthy ? "ready" : "degraded",
    checks,
    pool: getPoolMetrics(),
    timestamp: new Date().toISOString(),
  });
});

// OpenAPI / Swagger UI documentation
app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(openApiSpec));
app.get("/api/docs.json", (_req, res) => res.status(200).json(openApiSpec));

// Global API rate limiter
app.use("/api/v1", apiLimiter);

// Modular API v1 routes
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/applicants", applicantsRoutes);
app.use("/api/v1/availability", availabilityRoutes);
app.use("/api/v1/appointments", appointmentsRoutes);
app.use("/api/v1/attendance", attendanceRoutes);
app.use("/api/v1/admin", adminRoutes);
app.use("/api/v1/reports", reportsRoutes);

// 404 and centralized error handler
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
