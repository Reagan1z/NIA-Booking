import crypto from "node:crypto";

export function generateBookingReference(categoryCode) {
  const year = new Date().getUTCFullYear();
  const prefix = categoryCode === "NEW_CARD_REGISTRATION" ? "NCB" : "BKG";
  const randomPart = crypto.randomInt(100000, 999999);
  return `${prefix}-${year}-${randomPart}`;
}

export function generateApplicantCode() {
  const randomPart = crypto.randomInt(10000, 99999);
  const suffix = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `NIA-APL-${randomPart}${suffix}`;
}

export function normalizePhone(phone) {
  return phone.replace(/\s+/g, "").trim();
}
