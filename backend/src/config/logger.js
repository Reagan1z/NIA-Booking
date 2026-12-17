import pino from "pino";
import { env } from "./env.js";

export const logger = pino({
  level: env.NODE_ENV === "test" ? "silent" : env.LOG_LEVEL,
  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      "*.password",
      "*.passwordHash",
      "*.token",
      "*.accessToken",
      "*.refreshToken",
      "*.phone",
      "*.email",
    ],
    censor: "[REDACTED]",
  },
  base: {
    service: "nia-aams-backend",
    env: env.NODE_ENV,
  },
});
