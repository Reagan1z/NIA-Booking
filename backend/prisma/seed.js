import bcrypt from "bcryptjs";
import { prisma, disconnectDatabase } from "../src/config/prisma.js";

const ROLES = [
  { name: "APPLICANT", description: "Applicant self-service booking and status tracking" },
  { name: "RECEPTION_OFFICER", description: "Front desk check-in and daily register" },
  { name: "APPOINTMENT_OFFICER", description: "Appointment scheduling and rescheduling desk" },
  { name: "REGISTRATION_OFFICER", description: "Biometric and card registration officer" },
  { name: "APPROVAL_OFFICER", description: "Record update and replacement approval officer" },
  { name: "OFFICE_ADMINISTRATOR", description: "Full office administration and audit access" },
];

const CATEGORIES = [
  {
    code: "NEW_CARD_REGISTRATION",
    name: "New Card Registration",
    dateType: "ASSIGNED",
    defaultProcessingDays: 1,
    description: "First-time Ghana Card registration using assigned appointment dates.",
  },
  {
    code: "RECORD_UPDATE",
    name: "Record Update",
    dateType: "ESTIMATED",
    defaultProcessingDays: 5,
    description: "Correction or update of existing NIA records using estimated appointment dates.",
  },
  {
    code: "CARD_REPLACEMENT",
    name: "Card Replacement",
    dateType: "ESTIMATED",
    defaultProcessingDays: 7,
    description: "Replacement of lost, damaged, or stolen cards using estimated appointment dates.",
  },
];

const TIME_SLOTS = ["09:00", "10:30", "11:30", "13:30", "14:30"];

async function seed() {
  console.log("Seeding NIA AAMS database...");

  // 1. Upsert all roles
  const roleMap = {};
  for (const role of ROLES) {
    const record = await prisma.role.upsert({
      where: { name: role.name },
      update: { description: role.description },
      create: role,
    });
    roleMap[role.name] = record;
  }

  // 2. Upsert Accra Central office
  const office = await prisma.office.upsert({
    where: { code: "ACC-CENTRAL" },
    update: {},
    create: {
      code: "ACC-CENTRAL",
      name: "Accra Central Office",
      location: "Ridge, Accra",
      phone: "+233 30 200 1000",
      email: "accra.central@nia.gov.gh",
      openTime: "09:00",
      closeTime: "16:00",
      slotDurationMin: 60,
      workingDays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
      isActive: true,
    },
  });

  // 3. Upsert the 3 appointment categories
  const categoryRecords = [];
  for (const cat of CATEGORIES) {
    const record = await prisma.appointmentCategory.upsert({
      where: { code: cat.code },
      update: {
        name: cat.name,
        dateType: cat.dateType,
        defaultProcessingDays: cat.defaultProcessingDays,
        description: cat.description,
      },
      create: cat,
    });
    categoryRecords.push(record);
  }

  // 4. Seed AppointmentCapacity slots for next 30 days
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  for (let dayOffset = 0; dayOffset < 30; dayOffset++) {
    const slotDate = new Date(today);
    slotDate.setUTCDate(today.getUTCDate() + dayOffset);

    // Skip Saturday (6) and Sunday (0)
    const dayOfWeek = slotDate.getUTCDay();
    if (dayOfWeek === 0 || dayOfWeek === 6) continue;

    for (const category of categoryRecords) {
      for (const timeSlot of TIME_SLOTS) {
        await prisma.appointmentCapacity.upsert({
          where: {
            officeId_categoryId_date_timeSlot: {
              officeId: office.id,
              categoryId: category.id,
              date: slotDate,
              timeSlot,
            },
          },
          update: {},
          create: {
            officeId: office.id,
            categoryId: category.id,
            date: slotDate,
            timeSlot,
            maxCapacity: 12,
            bookedCount: 0,
          },
        });
      }
    }
  }

  // 5. Upsert default Office Administrator user
  const adminPasswordHash = await bcrypt.hash("AdminPass123!", 12);
  const adminUser = await prisma.user.upsert({
    where: { email: "admin@nia.gov.gh" },
    update: {},
    create: {
      staffId: "ADM-0042",
      email: "admin@nia.gov.gh",
      passwordHash: adminPasswordHash,
      fullName: "Kofi Mensah (Office Admin)",
      isActive: true,
    },
  });

  await prisma.userRole.upsert({
    where: {
      userId_roleId: {
        userId: adminUser.id,
        roleId: roleMap.OFFICE_ADMINISTRATOR.id,
      },
    },
    update: {},
    create: {
      userId: adminUser.id,
      roleId: roleMap.OFFICE_ADMINISTRATOR.id,
    },
  });

  console.log("Seed complete:", {
    office: office.code,
    categories: categoryRecords.map((c) => c.code),
    adminStaffId: adminUser.staffId,
  });
}

seed()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await disconnectDatabase();
  });
