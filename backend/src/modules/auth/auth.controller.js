import { env } from "../../config/env.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { recordAuditLog } from "../audit/audit.service.js";
import * as authService from "./auth.service.js";

function getRefreshCookieOptions() {
  const isProd = env.NODE_ENV === "production";
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/api/v1/auth",
  };
}

function setRefreshCookie(res, refreshToken) {
  res.cookie("refreshToken", refreshToken, getRefreshCookieOptions());
}

export const register = asyncHandler(async (req, res) => {
  const result = await authService.registerApplicant(req.body, req.ip);
  setRefreshCookie(res, result.refreshToken);
  res.status(201).json({
    data: {
      user: result.user,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    },
  });
});

export const login = asyncHandler(async (req, res) => {
  const result = await authService.loginUser(req.body, req.ip);
  setRefreshCookie(res, result.refreshToken);
  res.status(200).json({
    data: {
      user: result.user,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    },
  });
});

export const refresh = asyncHandler(async (req, res) => {
  const cookieHeader = req.headers.cookie || "";
  const cookieToken = cookieHeader
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith("refreshToken="))
    ?.split("=")[1];

  const token = req.body?.refreshToken || cookieToken;
  const tokens = await authService.refreshAccessToken(token);
  setRefreshCookie(res, tokens.refreshToken);
  res.status(200).json({ data: tokens });
});

export const logout = asyncHandler(async (req, res) => {
  if (req.user?.id) {
    await recordAuditLog({
      actorUserId: req.user.id,
      action: "User logout",
      entityType: "User",
      entityId: req.user.id,
      category: "Security",
      ipAddress: req.ip,
    });
  }
  const { maxAge: _maxAge, ...clearOpts } = getRefreshCookieOptions();
  res.clearCookie("refreshToken", clearOpts);
  res.status(200).json({ data: { message: "Logged out successfully" } });
});

export const me = asyncHandler(async (req, res) => {
  res.status(200).json({ data: req.user });
});
