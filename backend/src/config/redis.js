import Redis from "ioredis";
import { env } from "./env.js";
import { logger } from "./logger.js";

let redisClient = null;

if (env.REDIS_ENABLED) {
  redisClient = new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
    lazyConnect: true,
    retryStrategy(times) {
      if (times > 5) return null;
      return Math.min(times * 200, 2000);
    },
  });

  redisClient.on("error", (err) => {
    logger.warn({ err: err.message }, "Redis connection warning");
  });

  redisClient.on("connect", () => {
    logger.info("Redis connected");
  });
}

export function getRedisClient() {
  return redisClient;
}

export async function getCache(key) {
  if (!redisClient || redisClient.status !== "ready") return null;
  try {
    const raw = await redisClient.get(key);
    return raw ? JSON.parse(raw) : null;
  } catch (err) {
    logger.warn({ err: err.message, key }, "Redis cache get failed; bypassing cache");
    return null;
  }
}

export async function setCache(key, value, ttlSeconds = 60) {
  if (!redisClient || redisClient.status !== "ready") return;
  try {
    await redisClient.set(key, JSON.stringify(value), "EX", ttlSeconds);
  } catch (err) {
    logger.warn({ err: err.message, key }, "Redis cache set failed");
  }
}

export async function deleteCachePattern(prefix) {
  if (!redisClient || redisClient.status !== "ready") return;
  try {
    const keys = await redisClient.keys(`${prefix}*`);
    if (keys.length > 0) {
      await redisClient.del(...keys);
    }
  } catch (err) {
    logger.warn({ err: err.message, prefix }, "Redis cache invalidation failed");
  }
}

export async function disconnectRedis() {
  if (redisClient) {
    await redisClient.quit();
  }
}
