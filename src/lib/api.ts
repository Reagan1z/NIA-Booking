const ACCESS_TOKEN_KEY = "nia_aams_access_token";
const REFRESH_TOKEN_KEY = "nia_aams_refresh_token";
const USER_STORAGE_KEY = "nia_aams_user";
const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").trim().replace(/\/+$/, "");

function apiUrl(path: string): string {
  return API_BASE ? `${API_BASE}${path}` : path;
}

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(message: string, status = 500, code = "API_ERROR", details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export type BackendRoleName =
  | "APPLICANT"
  | "RECEPTION_OFFICER"
  | "APPOINTMENT_OFFICER"
  | "REGISTRATION_OFFICER"
  | "APPROVAL_OFFICER"
  | "OFFICE_ADMINISTRATOR";

export type BackendUser = {
  id: string;
  email: string;
  fullName: string;
  staffId?: string | null;
  roles: BackendRoleName[];
  applicantId?: string | null;
  applicantCode?: string | null;
};

export type BackendOffice = {
  id: string;
  code: string;
  name: string;
  location: string;
  phone?: string | null;
  email?: string | null;
  openTime: string;
  closeTime: string;
  slotDurationMin: number;
  workingDays: string[];
  isActive?: boolean;
};

export type BackendCategory = {
  id: string;
  code: "NEW_CARD_REGISTRATION" | "RECORD_UPDATE" | "CARD_REPLACEMENT";
  name: string;
  dateType: "ASSIGNED" | "ESTIMATED";
  defaultProcessingDays: number;
  description?: string | null;
};

export type AvailabilitySlot = {
  capacityId: string;
  office: { id: string; code: string; name: string };
  category: { id: string; code: BackendCategory["code"]; name: string; dateType: "ASSIGNED" | "ESTIMATED" };
  date: string;
  timeSlot: string;
  maxCapacity: number;
  bookedCount: number;
  remainingSlots: number;
  isAvailable: boolean;
};

export type BackendAppointment = {
  id: string;
  bookingReference: string;
  applicantId: string;
  officeId: string;
  categoryId: string;
  capacityId: string;
  dateType: "ASSIGNED" | "ESTIMATED";
  appointmentDate: string;
  timeSlot: string;
  status: "SCHEDULED" | "PRESENT" | "NO_SHOW" | "CANCELLED" | "RESCHEDULED";
  notes?: string | null;
  createdAt: string;
  applicant: {
    id: string;
    applicantCode: string;
    fullName: string;
    phone: string;
    email?: string | null;
  };
  office: {
    id: string;
    code: string;
    name: string;
    location?: string;
  };
  category: {
    id: string;
    code: BackendCategory["code"];
    name: string;
    dateType: "ASSIGNED" | "ESTIMATED";
  };
  attendance?: {
    id: string;
    status: "PRESENT" | "NO_SHOW";
    checkedInAt: string;
    notes?: string | null;
    markedBy?: {
      id: string;
      fullName: string;
      staffId?: string | null;
    } | null;
  } | null;
};

export type BackendStaff = {
  id: string;
  staffId: string | null;
  email: string;
  fullName: string;
  isActive: boolean;
  createdAt: string;
  roles: BackendRoleName[];
};

export type BackendAuditLog = {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  category: string;
  createdAt: string;
  actor?: {
    id: string;
    fullName: string;
    staffId?: string | null;
    email?: string;
  } | null;
};

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(ACCESS_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getStoredUser(): BackendUser | null {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as BackendUser) : null;
  } catch {
    return null;
  }
}

export function saveAuthSession(user: BackendUser, accessToken: string, refreshToken?: string) {
  try {
    localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
    if (refreshToken) {
      localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
    }
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function clearAuthSession() {
  try {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function formatRoleLabel(role: BackendRoleName | string): string {
  switch (role) {
    case "OFFICE_ADMINISTRATOR":
      return "Office Administrator";
    case "REGISTRATION_OFFICER":
      return "Registration Officer";
    case "APPROVAL_OFFICER":
      return "Approval Officer";
    case "APPOINTMENT_OFFICER":
      return "Appointment Officer";
    case "RECEPTION_OFFICER":
      return "Reception Officer";
    case "APPLICANT":
      return "Applicant";
    default:
      return role;
  }
}

export function toBackendRole(label: string): Exclude<BackendRoleName, "APPLICANT"> {
  switch (label) {
    case "Office Administrator":
      return "OFFICE_ADMINISTRATOR";
    case "Approval Officer":
      return "APPROVAL_OFFICER";
    case "Appointment Officer":
      return "APPOINTMENT_OFFICER";
    case "Reception Officer":
      return "RECEPTION_OFFICER";
    case "Registration Officer":
    default:
      return "REGISTRATION_OFFICER";
  }
}

export function formatDisplayDate(isoDate: string): string {
  const datePart = String(isoDate).slice(0, 10);
  const [y, m, d] = datePart.split("-");
  if (!y || !m || !d) return isoDate;
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const monthName = months[parseInt(m, 10) - 1] || "Jan";
  return `${parseInt(d, 10)} ${monthName} ${y}`;
}

export function formatDisplayDateTime(isoDateTime: string): string {
  const d = new Date(isoDateTime);
  if (Number.isNaN(d.getTime())) return isoDateTime;
  const dateStr = formatDisplayDate(d.toISOString());
  const timeStr = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return `${dateStr}, ${timeStr}`;
}

export function formatDisplayTimeSlot(timeSlot: string): string {
  const trimmed = timeSlot.trim();
  const match = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return trimmed;
  let hour = parseInt(match[1], 10);
  const min = match[2];
  const suffix = hour >= 12 ? "PM" : "AM";
  if (hour === 0) hour = 12;
  else if (hour > 12) hour -= 12;
  return `${hour}:${min} ${suffix}`;
}

export function toBackendTimeSlot(displayTime: string): string {
  const trimmed = displayTime.trim();
  const match24 = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (match24) {
    return `${match24[1].padStart(2, "0")}:${match24[2]}`;
  }
  const match12 = trimmed.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match12) return trimmed;
  let hour = parseInt(match12[1], 10);
  const min = match12[2];
  const period = match12[3].toUpperCase();
  if (period === "PM" && hour < 12) hour += 12;
  if (period === "AM" && hour === 12) hour = 0;
  return `${String(hour).padStart(2, "0")}:${min}`;
}

export function categoryCodeToService(
  code: BackendCategory["code"] | string,
): "New Ghana Card Registration" | "Record Update" | "Card Replacement" {
  if (code === "NEW_CARD_REGISTRATION") return "New Ghana Card Registration";
  if (code === "CARD_REPLACEMENT") return "Card Replacement";
  return "Record Update";
}

export function serviceToCategoryCode(
  service: "New Ghana Card Registration" | "Record Update" | "Card Replacement",
): BackendCategory["code"] {
  if (service === "New Ghana Card Registration") return "NEW_CARD_REGISTRATION";
  if (service === "Card Replacement") return "CARD_REPLACEMENT";
  return "RECORD_UPDATE";
}

export function backendStatusToDisplay(
  status: BackendAppointment["status"],
): "Scheduled" | "Present" | "No-show" | "Cancelled" | "Rescheduled" {
  switch (status) {
    case "PRESENT":
      return "Present";
    case "NO_SHOW":
      return "No-show";
    case "CANCELLED":
      return "Cancelled";
    case "RESCHEDULED":
      return "Rescheduled";
    case "SCHEDULED":
    default:
      return "Scheduled";
  }
}

async function tryRefreshAccessToken(): Promise<string | null> {
  try {
    const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
    if (!refreshToken) return null;

    const res = await fetch(apiUrl("/api/v1/auth/refresh"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ refreshToken }),
    });
    if (!res.ok) return null;
    const json = await res.json();
    const newAccess = json?.data?.accessToken;
    const newRefresh = json?.data?.refreshToken;
    if (newAccess) {
      localStorage.setItem(ACCESS_TOKEN_KEY, newAccess);
      if (newRefresh) localStorage.setItem(REFRESH_TOKEN_KEY, newRefresh);
      return newAccess;
    }
    return null;
  } catch {
    return null;
  }
}

async function request<T>(
  path: string,
  options: RequestInit & { skipAuth?: boolean; retryOn401?: boolean } = {},
): Promise<T> {
  const { skipAuth = false, retryOn401 = true, headers = {}, ...rest } = options;
  const reqHeaders = new Headers(headers);
  if (!reqHeaders.has("Content-Type") && rest.body && typeof rest.body === "string") {
    reqHeaders.set("Content-Type", "application/json");
  }
  if (!skipAuth) {
    const token = getStoredToken();
    if (token) {
      reqHeaders.set("Authorization", `Bearer ${token}`);
    }
  }

  let response: Response;
  try {
    response = await fetch(apiUrl(path), {
      ...rest,
      headers: reqHeaders,
      credentials: "include",
    });
  } catch (err) {
    throw new ApiError(
      err instanceof Error ? err.message : "Backend service unavailable",
      0,
      "NETWORK_UNAVAILABLE",
    );
  }

  if (response.status === 401 && !skipAuth && retryOn401) {
    const refreshed = await tryRefreshAccessToken();
    if (refreshed) {
      return request<T>(path, { ...options, retryOn401: false });
    }
    clearAuthSession();
  }

  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("text/csv")) {
    const text = await response.text();
    if (!response.ok) {
      throw new ApiError(text || "Request failed", response.status, "HTTP_ERROR");
    }
    return text as unknown as T;
  }

  let payload: any = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const message =
      payload?.error?.message ||
      payload?.message ||
      (response.status >= 502 ? "Backend server is unreachable" : `Request failed (${response.status})`);
    const code =
      payload?.error?.code || (response.status >= 502 ? "BACKEND_UNREACHABLE" : "HTTP_ERROR");
    throw new ApiError(message, response.status, code, payload?.error?.details);
  }

  return payload as T;
}

export const api = {
  async checkHealth(): Promise<{ status: string }> {
    return request("/health", { skipAuth: true, retryOn401: false });
  },

  async login(identifier: string, password: string) {
    const res = await request<{
      data: { user: BackendUser; accessToken: string; refreshToken: string };
    }>("/api/v1/auth/login", {
      method: "POST",
      skipAuth: true,
      retryOn401: false,
      body: JSON.stringify({ identifier, password }),
    });
    saveAuthSession(res.data.user, res.data.accessToken, res.data.refreshToken);
    return res.data;
  },

  async logout() {
    try {
      await request("/api/v1/auth/logout", { method: "POST", retryOn401: false });
    } finally {
      clearAuthSession();
    }
  },

  async getMe() {
    const res = await request<{ data: BackendUser }>("/api/v1/auth/me");
    return res.data;
  },

  async getOffices() {
    const res = await request<{ data: BackendOffice[] }>("/api/v1/availability/offices", {
      skipAuth: true,
    });
    return res.data;
  },

  async getCategories() {
    const res = await request<{ data: BackendCategory[] }>("/api/v1/availability/categories", {
      skipAuth: true,
    });
    return res.data;
  },

  async getAvailability(params: {
    officeId?: string;
    categoryId?: string;
    categoryCode?: string;
    date?: string;
  }) {
    const qs = new URLSearchParams();
    if (params.officeId) qs.set("officeId", params.officeId);
    if (params.categoryId) qs.set("categoryId", params.categoryId);
    if (params.categoryCode) qs.set("categoryCode", params.categoryCode);
    if (params.date) qs.set("date", params.date);
    const res = await request<{ data: AvailabilitySlot[] }>(`/api/v1/availability?${qs.toString()}`, {
      skipAuth: true,
    });
    return res.data;
  },

  async listAppointments(params: { page?: number; limit?: number; date?: string } = {}) {
    const qs = new URLSearchParams();
    qs.set("page", String(params.page ?? 1));
    qs.set("limit", String(params.limit ?? 100));
    if (params.date) qs.set("date", params.date);
    const res = await request<{ data: BackendAppointment[] }>(
      `/api/v1/appointments?${qs.toString()}`,
    );
    return res.data;
  },

  async createAppointment(
    payload: {
      applicantId?: string;
      applicantName?: string;
      applicantPhone?: string;
      officeId: string;
      categoryId: string;
      capacityId: string;
      date: string;
      timeSlot: string;
      notes?: string;
    },
    idempotencyKey?: string,
  ) {
    const res = await request<{ data: BackendAppointment; deduplicated?: boolean }>(
      "/api/v1/appointments",
      {
        method: "POST",
        headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : undefined,
        body: JSON.stringify(payload),
      },
    );
    return res.data;
  },

  async rescheduleAppointment(
    id: string,
    payload: { newCapacityId: string; newDate: string; newTimeSlot: string; reason?: string },
  ) {
    const res = await request<{ data: BackendAppointment }>(
      `/api/v1/appointments/${encodeURIComponent(id)}/reschedule`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
      },
    );
    return res.data;
  },

  async cancelAppointment(id: string, reason?: string) {
    const res = await request<{ data: BackendAppointment }>(
      `/api/v1/appointments/${encodeURIComponent(id)}/cancel`,
      {
        method: "PATCH",
        body: JSON.stringify({ reason }),
      },
    );
    return res.data;
  },

  async listDailyRegister(params: { date?: string; officeId?: string; limit?: number } = {}) {
    const qs = new URLSearchParams();
    if (params.date) qs.set("date", params.date);
    if (params.officeId) qs.set("officeId", params.officeId);
    qs.set("limit", String(params.limit ?? 100));
    const res = await request<{ data: BackendAppointment[]; date: string }>(
      `/api/v1/attendance?${qs.toString()}`,
    );
    return res;
  },

  async markAttendance(appointmentId: string, status: "PRESENT" | "NO_SHOW", notes?: string) {
    const res = await request<{ data: any }>("/api/v1/attendance/check-in", {
      method: "POST",
      body: JSON.stringify({ appointmentId, status, notes }),
    });
    return res.data;
  },

  async listStaff() {
    const res = await request<{ data: BackendStaff[] }>("/api/v1/admin/staff?limit=100");
    return res.data;
  },

  async createStaff(payload: {
    fullName: string;
    email: string;
    staffId: string;
    password: string;
    role: Exclude<BackendRoleName, "APPLICANT">;
  }) {
    const res = await request<{ data: BackendStaff }>("/api/v1/admin/staff", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return res.data;
  },

  async updateStaffStatus(id: string, isActive: boolean) {
    const res = await request<{ data: BackendStaff }>(
      `/api/v1/admin/staff/${encodeURIComponent(id)}/status`,
      {
        method: "PATCH",
        body: JSON.stringify({ isActive }),
      },
    );
    return res.data;
  },

  async getAuditLogs() {
    const res = await request<{ data: BackendAuditLog[] }>("/api/v1/admin/audit-logs?limit=50");
    return res.data;
  },

  async getSettings() {
    const res = await request<{ data: { offices: BackendOffice[]; categories: BackendCategory[] } }>(
      "/api/v1/admin/settings",
    );
    return res.data;
  },

  async updateOfficeSettings(payload: {
    officeId: string;
    name?: string;
    location?: string;
    phone?: string;
    email?: string;
    openTime?: string;
    closeTime?: string;
    slotDurationMin?: number;
    workingDays?: string[];
  }) {
    const res = await request<{ data: BackendOffice }>("/api/v1/admin/settings", {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
    return res.data;
  },

  async exportReportCsv(params: { officeId?: string; startDate?: string; endDate?: string } = {}) {
    const qs = new URLSearchParams();
    qs.set("format", "csv");
    if (params.officeId) qs.set("officeId", params.officeId);
    if (params.startDate) qs.set("startDate", params.startDate);
    if (params.endDate) qs.set("endDate", params.endDate);
    return request<string>(`/api/v1/reports/export?${qs.toString()}`);
  },
};
