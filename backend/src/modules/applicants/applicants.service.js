import { prisma } from "../../config/prisma.js";
import { NotFoundError } from "../../utils/errors.js";
import { normalizePhone } from "../../utils/reference.js";

export async function getMyApplicantProfile(userId) {
  const applicant = await prisma.applicant.findUnique({
    where: { userId },
    select: {
      id: true,
      applicantCode: true,
      fullName: true,
      phone: true,
      email: true,
      status: true,
      createdAt: true,
    },
  });

  if (!applicant) {
    throw new NotFoundError("Applicant profile not found");
  }

  return applicant;
}

export async function updateMyApplicantProfile(userId, data) {
  const existing = await prisma.applicant.findUnique({ where: { userId } });
  if (!existing) {
    throw new NotFoundError("Applicant profile not found");
  }

  const updateData = {};
  if (data.fullName !== undefined) updateData.fullName = data.fullName;
  if (data.phone !== undefined) updateData.phone = normalizePhone(data.phone);
  if (data.email !== undefined) updateData.email = data.email;

  return prisma.applicant.update({
    where: { userId },
    data: updateData,
    select: {
      id: true,
      applicantCode: true,
      fullName: true,
      phone: true,
      email: true,
      status: true,
      updatedAt: true,
    },
  });
}

export async function getMyAppointments(userId, { page, limit, status }) {
  const applicant = await prisma.applicant.findUnique({
    where: { userId },
    select: { id: true },
  });

  if (!applicant) {
    throw new NotFoundError("Applicant profile not found");
  }

  const where = {
    applicantId: applicant.id,
    ...(status ? { status } : {}),
  };

  const [items, total] = await Promise.all([
    prisma.appointment.findMany({
      where,
      orderBy: { appointmentDate: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        office: { select: { id: true, code: true, name: true, location: true } },
        category: { select: { id: true, code: true, name: true, dateType: true } },
        attendance: { select: { status: true, checkedInAt: true } },
      },
    }),
    prisma.appointment.count({ where }),
  ]);

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}
