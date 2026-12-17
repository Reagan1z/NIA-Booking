import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { prisma } from "../../config/prisma.js";
import { env } from "../../config/env.js";
import { ConflictError, ForbiddenError, UnauthorizedError } from "../../utils/errors.js";
import { generateApplicantCode, normalizePhone } from "../../utils/reference.js";
import { recordAuditLog } from "../audit/audit.service.js";

function signTokens(user, roles, applicantId = null) {
  const payload = {
    sub: user.id,
    email: user.email,
    fullName: user.fullName,
    staffId: user.staffId,
    applicantId,
    roles,
  };

  const accessToken = jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN,
  });

  const refreshToken = jwt.sign({ sub: user.id, type: "refresh" }, env.JWT_REFRESH_SECRET, {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN,
  });

  return { accessToken, refreshToken };
}

export async function registerApplicant({ fullName, email, phone, password }, ipAddress) {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new ConflictError("An account with this email already exists", "EMAIL_EXISTS");
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const result = await prisma.$transaction(async (tx) => {
    const applicantRole = await tx.role.upsert({
      where: { name: "APPLICANT" },
      update: {},
      create: { name: "APPLICANT", description: "Self-service applicant account" },
    });

    const user = await tx.user.create({
      data: {
        email,
        fullName,
        passwordHash,
        isActive: true,
        roles: {
          create: {
            roleId: applicantRole.id,
          },
        },
      },
    });

    const applicant = await tx.applicant.create({
      data: {
        userId: user.id,
        applicantCode: generateApplicantCode(),
        fullName,
        phone: normalizePhone(phone),
        email,
        status: "ACTIVE",
      },
    });

    await recordAuditLog(
      {
        actorUserId: user.id,
        action: "Applicant registered",
        entityType: "User",
        entityId: user.id,
        category: "Security",
        ipAddress,
      },
      tx,
    );

    return { user, applicant };
  });

  const roles = ["APPLICANT"];
  const tokens = signTokens(result.user, roles, result.applicant.id);

  return {
    user: {
      id: result.user.id,
      email: result.user.email,
      fullName: result.user.fullName,
      roles,
      applicantId: result.applicant.id,
      applicantCode: result.applicant.applicantCode,
    },
    ...tokens,
  };
}

export async function loginUser({ identifier, password }, ipAddress) {
  const normalized = identifier.trim();
  const user = await prisma.user.findFirst({
    where: {
      OR: [{ email: normalized.toLowerCase() }, { staffId: normalized }],
    },
    include: {
      roles: { include: { role: true } },
      applicantProfile: { select: { id: true, applicantCode: true } },
    },
  });

  if (!user) {
    throw new UnauthorizedError("Invalid credentials");
  }

  if (!user.isActive) {
    throw new ForbiddenError("Account is deactivated. Contact an administrator.");
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    throw new UnauthorizedError("Invalid credentials");
  }

  const roles = user.roles.map((r) => r.role.name);
  const applicantId = user.applicantProfile?.id || null;
  const tokens = signTokens(user, roles, applicantId);

  await recordAuditLog({
    actorUserId: user.id,
    action: user.staffId ? "Staff login" : "Applicant login",
    entityType: "User",
    entityId: user.staffId || user.id,
    category: "Security",
    ipAddress,
  });

  return {
    user: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      staffId: user.staffId,
      roles,
      applicantId,
      applicantCode: user.applicantProfile?.applicantCode || null,
    },
    ...tokens,
  };
}

export async function refreshAccessToken(refreshToken) {
  if (!refreshToken) {
    throw new UnauthorizedError("Refresh token is required");
  }

  let payload;
  try {
    payload = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET);
  } catch {
    throw new UnauthorizedError("Invalid or expired refresh token");
  }

  if (payload.type !== "refresh") {
    throw new UnauthorizedError("Invalid token type");
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    include: {
      roles: { include: { role: true } },
      applicantProfile: { select: { id: true } },
    },
  });

  if (!user || !user.isActive) {
    throw new UnauthorizedError("Account is unavailable");
  }

  const roles = user.roles.map((r) => r.role.name);
  return signTokens(user, roles, user.applicantProfile?.id || null);
}
