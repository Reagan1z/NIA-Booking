import { prisma } from "../../config/prisma.js";
import { getCache, setCache } from "../../config/redis.js";
import { NotFoundError } from "../../utils/errors.js";

export async function listActiveOffices() {
  const cacheKey = "public:offices:active";
  const cached = await getCache(cacheKey);
  if (cached) return cached;

  const offices = await prisma.office.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
    select: {
      id: true,
      code: true,
      name: true,
      location: true,
      phone: true,
      email: true,
      openTime: true,
      closeTime: true,
      slotDurationMin: true,
      workingDays: true,
    },
  });

  await setCache(cacheKey, offices, 300);
  return offices;
}

export async function listActiveCategories() {
  const cacheKey = "public:categories:active";
  const cached = await getCache(cacheKey);
  if (cached) return cached;

  const categories = await prisma.appointmentCategory.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
    select: {
      id: true,
      code: true,
      name: true,
      dateType: true,
      defaultProcessingDays: true,
      description: true,
    },
  });

  await setCache(cacheKey, categories, 300);
  return categories;
}

export async function checkAvailability({ officeId, categoryId, categoryCode, date }) {
  let resolvedCategoryId = categoryId;
  if (!resolvedCategoryId && categoryCode) {
    const cat = await prisma.appointmentCategory.findUnique({
      where: { code: categoryCode },
      select: { id: true },
    });
    if (!cat) throw new NotFoundError("Appointment category not found");
    resolvedCategoryId = cat.id;
  }

  const where = {
    ...(officeId ? { officeId } : {}),
    ...(resolvedCategoryId ? { categoryId: resolvedCategoryId } : {}),
    ...(date ? { date: new Date(`${date}T00:00:00.000Z`) } : {}),
  };

  const slots = await prisma.appointmentCapacity.findMany({
    where,
    orderBy: [{ date: "asc" }, { timeSlot: "asc" }],
    include: {
      office: { select: { id: true, code: true, name: true } },
      category: { select: { id: true, code: true, name: true, dateType: true } },
    },
  });

  return slots.map((slot) => ({
    capacityId: slot.id,
    office: slot.office,
    category: slot.category,
    date: slot.date.toISOString().slice(0, 10),
    timeSlot: slot.timeSlot,
    maxCapacity: slot.maxCapacity,
    bookedCount: slot.bookedCount,
    remainingSlots: Math.max(0, slot.maxCapacity - slot.bookedCount),
    isAvailable: slot.bookedCount < slot.maxCapacity,
  }));
}

export async function getOfficeAvailability(officeId, { categoryId, date }) {
  const office = await prisma.office.findUnique({
    where: { id: officeId },
    select: { id: true, code: true, name: true, isActive: true },
  });

  if (!office || !office.isActive) {
    throw new NotFoundError("Office not found or inactive");
  }

  const slots = await checkAvailability({ officeId, categoryId, date });
  return { office, slots };
}
