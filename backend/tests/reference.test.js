import { describe, expect, it } from "vitest";
import {
  generateApplicantCode,
  generateBookingReference,
  normalizePhone,
} from "../src/utils/reference.js";

describe("Reference & Phone Utilities", () => {
  it("generates NCB-YYYY-XXXXXX for NEW_CARD_REGISTRATION", () => {
    const ref = generateBookingReference("NEW_CARD_REGISTRATION");
    expect(ref).toMatch(/^NCB-\d{4}-\d{6}$/);
  });

  it("generates BKG-YYYY-XXXXXX for RECORD_UPDATE and CARD_REPLACEMENT", () => {
    expect(generateBookingReference("RECORD_UPDATE")).toMatch(/^BKG-\d{4}-\d{6}$/);
    expect(generateBookingReference("CARD_REPLACEMENT")).toMatch(/^BKG-\d{4}-\d{6}$/);
  });

  it("generates NIA-APL-* applicant codes", () => {
    const code = generateApplicantCode();
    expect(code).toMatch(/^NIA-APL-\d{5}[0-9A-F]{4}$/);
  });

  it("normalizes whitespace in phone numbers", () => {
    expect(normalizePhone(" +233 24 123 4567 ")).toBe("+233241234567");
  });
});
