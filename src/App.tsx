import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  api,
  ApiError,
  backendStatusToDisplay,
  categoryCodeToService,
  formatDisplayDate,
  formatDisplayDateTime,
  formatDisplayTimeSlot,
  formatRoleLabel,
  getStoredToken,
  getStoredUser,
  serviceToCategoryCode,
  toBackendRole,
  toBackendTimeSlot,
  type AvailabilitySlot,
  type BackendAppointment,
  type BackendCategory,
  type BackendOffice,
} from "./lib/api";
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  BarChart3,
  Bell,
  Calendar,
  CalendarCheck,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  CircleUserRound,
  ClipboardCheck,
  ClipboardList,
  Clock3,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileCheck2,
  FileText,
  Filter,
  Globe,
  HelpCircle,
  History,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  Menu,
  Moon,
  MoreHorizontal,
  Package,
  Plus,
  Printer,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Sun,
  UserCheck,
  UserCog,
  UserPlus,
  Users,
  Wallet,
  X,
  XCircle,
} from "lucide-react";

type Page =
  | "Dashboard"
  | "New Card Registration"
  | "Appointment Bookings"
  | "Appointment Calendar"
  | "Daily Register"
  | "Reports & Analytics"
  | "Staff Management"
  | "Audit Logs"
  | "Settings";
type Service = "Record Update" | "Card Replacement" | "New Ghana Card Registration";
type AppStatus = "Active" | "Inactive" | "Approved" | "Scheduled" | "Completed";
type BookingStatus = "Scheduled" | "Present" | "No-show" | "Cancelled" | "Rescheduled";

// dateType is derived from service:
//   "New Ghana Card Registration" → "Assigned" (a specific assigned day)
//   "Record Update" | "Card Replacement" → "Estimated" (an estimated day)
type DateType = "Assigned" | "Estimated";

type Booking = {
  id: string;
  backendId?: string;
  officeId?: string;
  categoryId?: string;
  capacityId?: string;
  isoDate?: string;
  rawTimeSlot?: string;
  applicantName: string;
  phone?: string;
  service: Service;
  dateType: DateType;
  appointmentDate: string;
  bookingDate: string;
  status: BookingStatus;
  time?: string;
  officer?: string;
  arrivalTime?: string;
  markedBy?: string;
};
// Legacy alias kept only where old data is referenced
type NewCardBooking = Booking;

type Applicant = {
  id: string;
  name: string;
  phone: string;
  email: string;
  registered: string;
  applications: number;
  status: "Active" | "Inactive" | "Approved";
};
type Application = {
  id: string;
  applicant: string;
  phone: string;
  service: Service;
  submitted: string;
  requirements: number;
  status: AppStatus;
  officer: string;
  approvalDate?: string;
};
type Appointment = {
  id: string;
  backendId?: string;
  appId: string;
  applicant: string;
  phone?: string;
  service: Service;
  dateType: DateType;
  date: string;
  time: string;
  status: "Scheduled" | "Present" | "No-show" | "Cancelled" | "Rescheduled";
  officer: string;
  arrivalTime?: string;
  markedBy?: string;
};

const initialApplicants: Applicant[] = [
  {
    id: "NIA-APL-00482",
    name: "Ama Serwaa Mensah",
    phone: "+233 24 318 5072",
    email: "ama.mensah@example.com",
    registered: "24 Jun 2025",
    applications: 2,
    status: "Active",
  },
  {
    id: "NIA-APL-00481",
    name: "Kwame Asante",
    phone: "+233 55 702 1946",
    email: "kwame.asante@example.com",
    registered: "24 Jun 2025",
    applications: 1,
    status: "Active",
  },
  {
    id: "NIA-APL-00480",
    name: "Naa Dedei Aryee",
    phone: "+233 20 446 9031",
    email: "naa.aryee@example.com",
    registered: "23 Jun 2025",
    applications: 1,
    status: "Approved",
  },
  {
    id: "NIA-APL-00479",
    name: "Kofi Boadu",
    phone: "+233 27 114 6728",
    email: "kofi.boadu@example.com",
    registered: "23 Jun 2025",
    applications: 1,
    status: "Active",
  },
  {
    id: "NIA-APL-00478",
    name: "Akosua Frempong",
    phone: "+233 24 909 1240",
    email: "akosua.f@example.com",
    registered: "22 Jun 2025",
    applications: 1,
    status: "Approved",
  },
];

// Helper: derive date type from service
function getDateType(service: Service): DateType {
  return service === "New Ghana Card Registration" ? "Assigned" : "Estimated";
}

const initialAppointments: Appointment[] = [
  {
    id: "APT-250625-031",
    appId: "BKG-2025-0201",
    applicant: "Naa Dedei Aryee",
    phone: "+233 20 819 4432",
    service: "Card Replacement",
    dateType: "Estimated",
    date: "25 Jun 2025",
    time: "9:00 AM",
    status: "Scheduled",
    officer: "—",
  },
  {
    id: "APT-250625-032",
    appId: "BKG-2025-0202",
    applicant: "Kojo Ansah",
    phone: "+233 24 551 0928",
    service: "Record Update",
    dateType: "Estimated",
    date: "25 Jun 2025",
    time: "10:00 AM",
    status: "Scheduled",
    officer: "—",
  },
  {
    id: "APT-250625-033",
    appId: "BKG-2025-0203",
    applicant: "Esi Nyarko",
    phone: "+233 55 310 9821",
    service: "Card Replacement",
    dateType: "Estimated",
    date: "25 Jun 2025",
    time: "11:00 AM",
    status: "Present",
    arrivalTime: "25 Jun 2025, 08:52 AM",
    markedBy: "Abena Darko",
    officer: "Abena Darko",
  },
  {
    id: "APT-250625-034",
    appId: "BKG-2025-0204",
    applicant: "Josephine Lamptey",
    phone: "+233 26 443 8812",
    service: "Record Update",
    dateType: "Estimated",
    date: "25 Jun 2025",
    time: "1:00 PM",
    status: "Scheduled",
    officer: "—",
  },
  {
    id: "APT-250625-035",
    appId: "NCB-2025-0101",
    applicant: "Kofi Owusu Boateng",
    phone: "+233 54 882 1904",
    service: "New Ghana Card Registration",
    dateType: "Assigned",
    date: "25 Jun 2025",
    time: "9:00 AM",
    status: "Scheduled",
    officer: "—",
  },
  {
    id: "APT-250625-036",
    appId: "NCB-2025-0102",
    applicant: "Akosua Mansa Frimpong",
    phone: "+233 27 650 3319",
    service: "New Ghana Card Registration",
    dateType: "Assigned",
    date: "25 Jun 2025",
    time: "10:30 AM",
    status: "Present",
    arrivalTime: "25 Jun 2025, 09:14 AM",
    markedBy: "Abena Darko",
    officer: "Abena Darko",
  },
];

// Unified bookings (all 3 services)
const initialBookings: Booking[] = [
  // New Card Registration (Assigned Day)
  {
    id: "NCB-2025-0101",
    applicantName: "Kofi Owusu Boateng",
    phone: "+233 54 882 1904",
    service: "New Ghana Card Registration",
    dateType: "Assigned",
    appointmentDate: "25 Jun 2025",
    bookingDate: "22 Jun 2025",
    status: "Scheduled",
    time: "9:00 AM",
    officer: "—",
  },
  {
    id: "NCB-2025-0102",
    applicantName: "Akosua Mansa Frimpong",
    phone: "+233 27 650 3319",
    service: "New Ghana Card Registration",
    dateType: "Assigned",
    appointmentDate: "25 Jun 2025",
    bookingDate: "23 Jun 2025",
    status: "Present",
    time: "10:30 AM",
    officer: "Abena Darko",
    arrivalTime: "25 Jun 2025, 09:14 AM",
    markedBy: "Abena Darko",
  },
  {
    id: "NCB-2025-0103",
    applicantName: "Yaw Emmanuel Darko",
    phone: "+233 20 772 3819",
    service: "New Ghana Card Registration",
    dateType: "Assigned",
    appointmentDate: "26 Jun 2025",
    bookingDate: "23 Jun 2025",
    status: "Scheduled",
    time: "11:00 AM",
    officer: "—",
  },
  {
    id: "NCB-2025-0104",
    applicantName: "Abena Pokua Osei",
    phone: "+233 24 109 5531",
    service: "New Ghana Card Registration",
    dateType: "Assigned",
    appointmentDate: "24 Jun 2025",
    bookingDate: "20 Jun 2025",
    status: "No-show",
    time: "1:30 PM",
    officer: "—",
  },
  {
    id: "NCB-2025-0105",
    applicantName: "Kwabena Adjei Annan",
    phone: "+233 55 418 2203",
    service: "New Ghana Card Registration",
    dateType: "Assigned",
    appointmentDate: "27 Jun 2025",
    bookingDate: "24 Jun 2025",
    status: "Scheduled",
    time: "2:00 PM",
    officer: "—",
  },
  // Record Update (Estimated Day)
  {
    id: "BKG-2025-0201",
    applicantName: "Naa Dedei Aryee",
    phone: "+233 20 819 4432",
    service: "Record Update",
    dateType: "Estimated",
    appointmentDate: "25 Jun 2025",
    bookingDate: "22 Jun 2025",
    status: "Scheduled",
    time: "9:00 AM",
    officer: "—",
  },
  {
    id: "BKG-2025-0202",
    applicantName: "Kojo Ansah",
    phone: "+233 24 551 0928",
    service: "Record Update",
    dateType: "Estimated",
    appointmentDate: "25 Jun 2025",
    bookingDate: "23 Jun 2025",
    status: "Scheduled",
    time: "10:00 AM",
    officer: "—",
  },
  {
    id: "BKG-2025-0203",
    applicantName: "Josephine Lamptey",
    phone: "+233 26 443 8812",
    service: "Record Update",
    dateType: "Estimated",
    appointmentDate: "25 Jun 2025",
    bookingDate: "23 Jun 2025",
    status: "Scheduled",
    time: "1:00 PM",
    officer: "—",
  },
  {
    id: "BKG-2025-0204",
    applicantName: "Kwame Asante",
    phone: "+233 55 702 1946",
    service: "Record Update",
    dateType: "Estimated",
    appointmentDate: "27 Jun 2025",
    bookingDate: "24 Jun 2025",
    status: "Rescheduled",
    time: "11:30 AM",
    officer: "—",
  },
  // Card Replacement (Estimated Day)
  {
    id: "BKG-2025-0205",
    applicantName: "Esi Nyarko",
    phone: "+233 55 310 9821",
    service: "Card Replacement",
    dateType: "Estimated",
    appointmentDate: "25 Jun 2025",
    bookingDate: "22 Jun 2025",
    status: "Present",
    time: "11:00 AM",
    officer: "Abena Darko",
    arrivalTime: "25 Jun 2025, 08:52 AM",
    markedBy: "Abena Darko",
  },
  {
    id: "BKG-2025-0206",
    applicantName: "Yaw Ofori",
    phone: "+233 54 672 3320",
    service: "Card Replacement",
    dateType: "Estimated",
    appointmentDate: "26 Jun 2025",
    bookingDate: "23 Jun 2025",
    status: "Scheduled",
    time: "9:30 AM",
    officer: "—",
  },
  {
    id: "BKG-2025-0207",
    applicantName: "Efua Sarpong Mensah",
    phone: "+233 27 981 4420",
    service: "Card Replacement",
    dateType: "Estimated",
    appointmentDate: "24 Jun 2025",
    bookingDate: "21 Jun 2025",
    status: "No-show",
    time: "10:00 AM",
    officer: "—",
  },
  {
    id: "BKG-2025-0208",
    applicantName: "Nana Kwasi Asare",
    phone: "+233 24 345 8812",
    service: "Card Replacement",
    dateType: "Estimated",
    appointmentDate: "28 Jun 2025",
    bookingDate: "24 Jun 2025",
    status: "Rescheduled",
    time: "9:30 AM",
    officer: "—",
  },
];

const navGroups: {
  label: string;
  items: { name: Page; label?: string; icon: any; badge?: string }[];
}[] = [
  {
    label: "APPOINTMENT MANAGEMENT",
    items: [
      { name: "Dashboard", label: "Dashboard", icon: LayoutDashboard },
      { name: "New Card Registration", label: "New Card Registration", icon: UserPlus },
      { name: "Appointment Bookings", label: "Appointment Bookings", icon: CalendarPlus },
      { name: "Appointment Calendar", label: "Appointment Calendar", icon: Calendar },
      { name: "Daily Register", label: "Daily Register", icon: CalendarCheck },
    ],
  },
  {
    label: "REPORTS & ADMINISTRATION",
    items: [
      { name: "Reports & Analytics", label: "Reports & Analytics", icon: BarChart3 },
      { name: "Staff Management", label: "Staff Management", icon: UserCog },
      { name: "Audit Logs", label: "Audit Logs", icon: History },
    ],
  },
  {
    label: "SUPPORT",
    items: [{ name: "Settings", label: "Settings", icon: Settings }],
  },
];

function FlowerLogo({ size = 32, animated = false }: { size?: number; animated?: boolean }) {
  const petals = [
    { color: "#253AE8", opacity: 1.0 },
    { color: "#2E44EB", opacity: 0.92 },
    { color: "#3B52EE", opacity: 0.85 },
    { color: "#4E65F1", opacity: 0.77 },
    { color: "#647AF3", opacity: 0.68 },
    { color: "#7D91F6", opacity: 0.58 },
    { color: "#98A9F8", opacity: 0.48 },
    { color: "#B3C1FA", opacity: 0.38 },
    { color: "#CDD7FC", opacity: 0.28 },
    { color: "#E1E7FD", opacity: 0.2 },
    { color: "#C5D1FA", opacity: 0.35 },
    { color: "#8E9FF7", opacity: 0.65 },
  ];
  return (
    <svg
      width={size}
      height={size}
      viewBox="-20 -20 40 40"
      className={animated ? "animate-spin" : ""}
      style={{ display: "inline-block", flexShrink: 0 }}
    >
      {petals.map((p, i) => (
        <rect
          key={i}
          x="-2"
          y="-17"
          width="4"
          height="9"
          rx="2"
          fill={p.color}
          opacity={p.opacity}
          transform={`rotate(${i * 30})`}
        />
      ))}
    </svg>
  );
}

function IntroSplash({ onFinish }: { onFinish: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onFinish, 2600);
    return () => clearTimeout(timer);
  }, [onFinish]);

  return (
    <div className="intro-splash-overlay" onClick={onFinish} title="Click to skip">
      <div className="intro-pill-card">
        <img
          src="/coat-of-arms.jpg"
          alt="Ghana Coat of Arms"
          className="brand-logo"
          style={{ width: 48, height: 48, objectFit: "contain" }}
        />
        <strong>NIA Operations</strong>
      </div>
    </div>
  );
}

function Status({ children }: { children: ReactNode }) {
  const text = String(children);
  const tone = ["Approved", "Completed", "Attended", "Present", "Active", "Verified"].includes(text)
    ? "green"
    : ["Pending Approval", "Scheduled", "Arrived", "Pending"].includes(text)
      ? "blue"
      : ["Returned", "No-show"].includes(text)
        ? "amber"
        : ["Rejected", "Cancelled", "Inactive"].includes(text)
          ? "red"
          : ["Rescheduled"].includes(text)
            ? "purple"
            : "gray";
  return (
    <span className={`status status-${tone}`}>
      <span />
      {children}
    </span>
  );
}

function Button({
  children,
  variant = "primary",
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
}) {
  return (
    <button className={`btn btn-${variant} ${className}`} {...props}>
      {children}
    </button>
  );
}

function Modal({
  title,
  subtitle,
  onClose,
  children,
  wide = false,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className={`modal ${wide ? "modal-wide" : ""}`} onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button className="icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="brand">
      <img
        src="/coat-of-arms.jpg"
        alt="Ghana Coat of Arms"
        className="brand-logo"
        style={{
          width: compact ? 36 : 40,
          height: compact ? 36 : 40,
          objectFit: "contain",
          flexShrink: 0,
        }}
      />
      {!compact && (
        <div className="brand-info">
          <strong>NIA AAMS</strong>
          <small>Ghana Card Operations</small>
        </div>
      )}
    </div>
  );
}

function mapBackendAppointmentToRecords(apt: BackendAppointment): {
  booking: Booking;
  appointment: Appointment;
} {
  const service = categoryCodeToService(apt.category.code);
  const dateType: DateType = apt.dateType === "ASSIGNED" ? "Assigned" : "Estimated";
  const status = backendStatusToDisplay(apt.status);
  const formattedDate = formatDisplayDate(apt.appointmentDate);
  const formattedTime = formatDisplayTimeSlot(apt.timeSlot);
  const arrivalTime = apt.attendance?.checkedInAt
    ? formatDisplayDateTime(apt.attendance.checkedInAt)
    : undefined;
  const markedBy = apt.attendance?.markedBy?.fullName || undefined;

  return {
    booking: {
      id: apt.bookingReference,
      backendId: apt.id,
      officeId: apt.officeId,
      categoryId: apt.categoryId,
      capacityId: apt.capacityId,
      isoDate: String(apt.appointmentDate).slice(0, 10),
      rawTimeSlot: apt.timeSlot,
      applicantName: apt.applicant.fullName,
      phone: apt.applicant.phone,
      service,
      dateType,
      appointmentDate: formattedDate,
      bookingDate: formatDisplayDate(apt.createdAt),
      status,
      time: formattedTime,
      officer: markedBy || "—",
      arrivalTime,
      markedBy,
    },
    appointment: {
      id: apt.bookingReference,
      backendId: apt.id,
      appId: apt.bookingReference,
      applicant: apt.applicant.fullName,
      phone: apt.applicant.phone,
      service,
      dateType,
      date: formattedDate,
      time: formattedTime,
      status,
      officer: markedBy || "—",
      arrivalTime,
      markedBy,
    },
  };
}

function Login({
  onLogin,
}: {
  onLogin: (mode: "live" | "offline", user?: { name: string; role: string; initials: string }) => void;
}) {
  const [identifier, setIdentifier] = useState("ADM-0042");
  const [password, setPassword] = useState("AdminPass123!");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const signIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const auth = await api.login(identifier.trim(), password);
      const primaryRole = auth.user.roles?.[0] ? formatRoleLabel(auth.user.roles[0]) : "Staff Member";
      const initials = auth.user.fullName
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0].toUpperCase())
        .join("") || "ST";
      onLogin("live", { name: auth.user.fullName, role: primaryRole, initials });
    } catch (err) {
      const isInfraUnavailable =
        err instanceof ApiError &&
        (err.status === 0 ||
          err.status === 502 ||
          err.status === 503 ||
          err.code === "DATABASE_UNAVAILABLE" ||
          (err.status === 500 && err.message.toLowerCase().includes("prisma")));
      if (isInfraUnavailable) {
        onLogin("offline");
      } else {
        setError(err instanceof Error ? err.message : "Failed to sign in");
      }
    } finally {
      setLoading(false);
    }
  };
  return (
    <div className="login-page">
      <section className="login-panel">
        <div className="login-wrap">
          <Logo />
          <div className="login-copy">
            <span className="eyebrow">STAFF PORTAL</span>
            <h1>Welcome back</h1>
            <p>Sign in to manage applicant services and appointments.</p>
          </div>
          <form onSubmit={signIn}>
            <div className="form-grid">
              <label className="full">
                Staff ID or email
                <input
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="Enter staff ID or email"
                />
              </label>
              <label className="full">
                Password
                <div className="relative">
                  <input
                    required
                    type={show ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    style={{ width: "100%", paddingRight: "40px" }}
                  />
                  <button
                    type="button"
                    onClick={() => setShow(!show)}
                    style={{
                      position: "absolute",
                      right: "12px",
                      top: "50%",
                      transform: "translateY(-50%)",
                      background: "none",
                      border: "none",
                      color: "#94a3b8",
                    }}
                  >
                    {show ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </label>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", margin: "14px 0" }}>
              <label
                style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "13px" }}
              >
                <input type="checkbox" defaultChecked /> Remember me
              </label>
              <button type="button" className="table-link" style={{ fontSize: "13px" }}>
                Forgot password?
              </button>
            </div>
            {error && (
              <div className="warning" style={{ marginBottom: "14px" }}>
                <AlertCircle size={16} />
                {error}
              </div>
            )}
            <Button style={{ width: "100%", height: "44px" }} disabled={loading}>
              {loading ? "Signing in…" : "Sign in securely"}
            </Button>
          </form>
          <div className="info">
            <ShieldCheck size={18} />
            <span>Authorized staff access only. All activity is logged and monitored.</span>
          </div>
        </div>
      </section>
      <aside className="login-aside">
        <div>
          <Logo />
        </div>
        <div>
          <span
            style={{
              fontSize: "12px",
              fontWeight: "700",
              color: "#354ae9",
              letterSpacing: "0.08em",
            }}
          >
            MODERN OPERATIONS SYSTEM
          </span>
          <h2>
            Clean metrics.
            <br />
            Efficient workflows.
          </h2>
          <p style={{ color: "#64748b", fontSize: "15px", lineHeight: "1.6", maxWidth: "440px" }}>
            A unified workspace for processing identity services, tracking orders, and optimizing
            appointment queues with real-time analytics.
          </p>
        </div>
        <small style={{ color: "#94a3b8" }}>National Identification Operations Platform</small>
      </aside>
    </div>
  );
}

function Sidebar({
  page,
  setPage,
  collapsed,
  setCollapsed,
  open,
  setOpen,
  onLogout,
  userProfile,
}: {
  page: Page;
  setPage: (p: Page) => void;
  collapsed: boolean;
  setCollapsed: (v: boolean) => void;
  open: boolean;
  setOpen: (v: boolean) => void;
  onLogout: () => void;
  userProfile: { name: string; role: string; initials: string };
}) {
  return (
    <>
      {open && <div className="side-scrim" onClick={() => setOpen(false)} />}
      <aside className={`sidebar ${collapsed ? "collapsed" : ""} ${open ? "mobile-open" : ""}`}>
        <div className="side-top">
          <Logo compact={collapsed} />
          <button
            className="collapse-btn"
            onClick={() => setCollapsed(!collapsed)}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
          </button>
        </div>
        <nav>
          {navGroups.map((group) => (
            <div className="nav-group" key={group.label}>
              {!collapsed && <p>{group.label}</p>}
              <div className="nav-group-items">
                {group.items.map(({ name, label, icon: Icon, badge }) => (
                  <button
                    key={name}
                    className={page === name ? "active" : ""}
                    onClick={() => {
                      setPage(name);
                      setOpen(false);
                    }}
                    title={collapsed ? label || name : undefined}
                  >
                    <Icon size={18} />
                    {!collapsed && <span>{label || name}</span>}
                    {badge && !collapsed && <b>{badge}</b>}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </nav>
        <div className="staff-card">
          <div className="avatar">{userProfile.initials}</div>
          {!collapsed && (
            <>
              <div className="staff-info">
                <strong>{userProfile.name}</strong>
                <span>{userProfile.role}</span>
              </div>
              <button className="logout-icon-btn" onClick={onLogout} title="Sign out">
                <LogOut size={16} />
              </button>
            </>
          )}
        </div>
      </aside>
    </>
  );
}

function Topbar({
  page,
  setOpen,
  onLogout,
  userProfile,
  setUserProfile,
  darkMode,
  setDarkMode,
  globalSearch,
  setGlobalSearch,
  setPage,
  notificationsCount,
}: {
  page: Page;
  setOpen: (v: boolean) => void;
  onLogout: () => void;
  userProfile: { name: string; role: string; initials: string };
  setUserProfile: React.Dispatch<
    React.SetStateAction<{ name: string; role: string; initials: string }>
  >;
  darkMode: boolean;
  setDarkMode: (v: boolean) => void;
  globalSearch: string;
  setGlobalSearch: (s: string) => void;
  setPage: (p: Page) => void;
  notificationsCount: number;
}) {
  const [profile, setProfile] = useState(false);
  const [notifications, setNotifications] = useState(false);

  return (
    <header className="topbar">
      <div className="title-area">
        <button className="mobile-menu" onClick={() => setOpen(true)}>
          <Menu size={20} />
        </button>
        <label className="global-search">
          <Search size={16} />
          <input
            value={globalSearch}
            onChange={(e) => {
              setGlobalSearch(e.target.value);
              if (e.target.value.trim() && page !== "New Card Registration" && page !== "Appointment Bookings" && page !== "Daily Register") {
                setPage("Appointment Bookings");
              }
            }}
            placeholder="Search applicant, reference, or phone…"
          />
        </label>
      </div>
      <div className="top-actions">
        <button
          className="top-icon-btn"
          aria-label="Theme toggle"
          onClick={() => setDarkMode(!darkMode)}
          title="Toggle light / dark mode"
        >
          {darkMode ? <Sun size={18} /> : <Moon size={18} />}
        </button>
        <div className="relative">
          <button
            className="top-icon-btn"
            onClick={() => setNotifications(!notifications)}
            aria-label="Notifications"
          >
            <Bell size={18} />
            {notificationsCount > 0 && <b />}
          </button>
          {notifications && (
            <div className="popover notifications-pop">
              <strong>Live Alerts</strong>
              <div className="notification-row">
                <span className="dot blue" />
                <b>{notificationsCount} scheduled appointments today</b>
                <small>Updated live from booking register</small>
              </div>
              <div className="notification-row">
                <span className="dot amber" />
                <b>Accra Central slot utilization active</b>
                <small>Operations running normally</small>
              </div>
              <div className="notification-row">
                <span className="dot green" />
                <b>All services operating</b>
                <small>Assigned Day & Estimated Day intake active</small>
              </div>
            </div>
          )}
        </div>
        <div className="relative">
          <button className="profile-btn" onClick={() => setProfile(!profile)}>
            <div className="avatar">{userProfile.initials}</div>
            <span>
              <strong>{userProfile.name}</strong>
              <small>{userProfile.role}</small>
            </span>
            <ChevronDown size={14} />
          </button>
          {profile && (
            <div className="popover profile-pop">
              <button
                onClick={() => {
                  setProfile(false);
                  setPage("Settings");
                }}
              >
                <CircleUserRound size={16} />
                My profile & settings
              </button>
              <button
                onClick={() => {
                  setProfile(false);
                  setPage("Audit Logs");
                }}
              >
                <History size={16} />
                Audit activity
              </button>
              <button
                onClick={() => {
                  setProfile(false);
                  onLogout();
                }}
              >
                <LogOut size={16} />
                Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

function ApplicationStatusDonut({ bookings }: { bookings: Booking[] }) {
  const total = bookings.length || 1;
  const newCardCount = bookings.filter((b) => b.service === "New Ghana Card Registration").length;
  const updateCount = bookings.filter((b) => b.service === "Record Update").length;
  const replacementCount = bookings.filter((b) => b.service === "Card Replacement").length;

  const newPct = Math.round((newCardCount / total) * 100);
  const updatePct = Math.round((updateCount / total) * 100);
  const repPct = Math.max(0, 100 - newPct - updatePct);

  const segments = [
    { label: "New Card Registration", count: String(newCardCount), color: "#354AE9", percent: newPct },
    { label: "Record Update", count: String(updateCount), color: "#10B981", percent: updatePct },
    { label: "Card Replacement", count: String(replacementCount), color: "#F59E0B", percent: repPct },
  ];
  const size = 180;
  const strokeWidth = 18;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const gap = 8;
  let accumulatedPercent = 0;

  return (
    <div className="donut-wrapper">
      <div className="donut-svg-container">
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          {segments.map((seg) => {
            const segLength = (seg.percent / 100) * circumference;
            const strokeDasharray = `${Math.max(0, segLength - gap)} ${circumference - (segLength - gap)}`;
            const strokeDashoffset = -((accumulatedPercent / 100) * circumference) + gap / 2;
            accumulatedPercent += seg.percent;

            return (
              <circle
                key={seg.label}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={strokeWidth}
                strokeDasharray={strokeDasharray}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
                style={{ transition: "stroke-dashoffset 0.6s ease" }}
              />
            );
          })}
        </svg>
        <div className="donut-center-text">
          <div className="donut-center-value">{bookings.length.toLocaleString()}</div>
          <div className="donut-center-sub">Total Bookings</div>
        </div>
      </div>
      <div className="donut-legend">
        {segments.map((seg) => (
          <div key={seg.label} className="legend-item">
            <span className="legend-swatch" style={{ backgroundColor: seg.color }} />
            <span className="legend-label">{seg.label} ({seg.count})</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function WeeklyProcessingChart() {
  const [activeDay, setActiveDay] = useState<number>(4);

  const processingData = [
    { day: "Mon", value: "78 Bookings", height: 78, fullDate: "23 June 2025" },
    { day: "Tue", value: "47 Bookings", height: 47, fullDate: "24 June 2025" },
    { day: "Wed", value: "65 Bookings", height: 65, fullDate: "25 June 2025" },
    { day: "Thu", value: "59 Bookings", height: 59, fullDate: "26 June 2025" },
    { day: "Fri", value: "92 Bookings", height: 92, fullDate: "27 June 2025", isFriday: true },
    { day: "Sat", value: "83 Bookings", height: 83, fullDate: "28 June 2025" },
    { day: "Sun", value: "71 Bookings", height: 71, fullDate: "29 June 2025" },
  ];

  const yAxisTicks = ["100", "80", "60", "40", "20", "0"];

  return (
    <section className="card total-sales-card">
      <CardHead title="Weekly Appointment Volume" action="•••" />
      <div className="bar-chart-area">
        <div className="y-axis-labels">
          {yAxisTicks.map((tick) => (
            <span key={tick}>{tick}</span>
          ))}
        </div>
        <div className="bars-container">
          <div className="horizontal-grid-lines">
            {yAxisTicks.map((tick) => (
              <span key={tick} />
            ))}
          </div>
          <div className="bars-row">
            {processingData.map((item, idx) => {
              const isActive = activeDay === idx;
              return (
                <div
                  key={item.day}
                  className={`bar-column ${isActive ? "active-col" : ""}`}
                  onMouseEnter={() => setActiveDay(idx)}
                  onClick={() => setActiveDay(idx)}
                >
                  {isActive && (
                    <div className="bar-tooltip-dark">
                      <small>{item.fullDate}</small>
                      <strong>{item.value}</strong>
                      <i className="bar-tooltip-pointer" />
                    </div>
                  )}
                  <div
                    className={`bar-shape ${isActive ? "active-bar" : ""}`}
                    style={{ height: `${item.height}%` }}
                  />
                  <span className="x-axis-day">{item.day}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

function AppointmentCapacityHeatmap() {
  const operationsSlots = [
    { name: "09:00 AM", levels: [2, 3, 4, 3, 4, 3] },
    { name: "10:00 AM", levels: [4, 4, 3, 4, 4, 4] },
    { name: "11:00 AM", levels: [3, 3, 4, 4, 3, 2] },
    { name: "01:00 PM", levels: [1, 2, 3, 2, 4, 3] },
    { name: "02:00 PM", levels: [2, 4, 3, 4, 3, 4] },
  ];

  return (
    <section className="card product-reach-card">
      <CardHead title="Appointment Slot Capacity" action="•••" />
      <div className="heatmap-matrix-area">
        {operationsSlots.map((row) => (
          <div key={row.name} className="heatmap-channel-row">
            <span className="channel-name">{row.name}</span>
            {row.levels.map((lvl, colIdx) => (
              <div
                key={colIdx}
                className={`heat-tile heat-lvl-${lvl}`}
                title={`${row.name} Day ${colIdx + 1}: Level ${lvl}`}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="heatmap-legend-row">
        <span className="heat-legend-item">
          <i className="heat-swatch heat-lvl-1" /> 0–25%
        </span>
        <span className="heat-legend-item">
          <i className="heat-swatch heat-lvl-2" /> 25–50%
        </span>
        <span className="heat-legend-item">
          <i className="heat-swatch heat-lvl-3" /> 50–75%
        </span>
        <span className="heat-legend-item">
          <i className="heat-swatch heat-lvl-4" /> 75%+
        </span>
      </div>
    </section>
  );
}

const operationsMetricCards = [
  {
    label: "Total Bookings",
    value: "2,966",
    change: "9.1%",
    note: "vs last month (all 3 services)",
    icon: CalendarPlus,
  },
  {
    label: "Today's Appointments",
    value: "38",
    change: "6",
    note: "scheduled for today",
    icon: CalendarCheck,
  },
  {
    label: "Present Today",
    value: "24",
    change: "63%",
    note: "attendance rate today",
    icon: CheckCircle2,
  },
  {
    label: "No-shows (Month)",
    value: "145",
    change: "5%",
    note: "of total appointments",
    icon: Activity,
  },
];

function Dashboard({
  setPage,
  bookings,
  appointments,
}: {
  setPage: (p: Page) => void;
  bookings: Booking[];
  appointments: Appointment[];
}) {
  const totalBookings = bookings.length;
  const todayApts = appointments.filter((a) => a.date.includes("25 Jun"));
  const todayCount = todayApts.length;
  const presentCount = appointments.filter((a) => a.status === "Present").length;
  const noShowCount = appointments.filter((a) => a.status === "No-show").length;

  const dynamicMetricCards = [
    {
      label: "Total Bookings",
      value: totalBookings.toLocaleString(),
      change: "Active",
      note: "All 3 registered services",
      icon: CalendarPlus,
    },
    {
      label: "Today's Appointments",
      value: String(todayCount),
      change: `${todayCount} slots`,
      note: "Scheduled for today (25 Jun)",
      icon: CalendarCheck,
    },
    {
      label: "Present Today",
      value: String(presentCount),
      change: totalBookings ? `${Math.round((presentCount / totalBookings) * 100)}%` : "0%",
      note: "Checked-in attendance",
      icon: CheckCircle2,
    },
    {
      label: "No-shows (Month)",
      value: String(noShowCount),
      change: totalBookings ? `${Math.round((noShowCount / totalBookings) * 100)}%` : "0%",
      note: "Applicants who missed slot",
      icon: Activity,
    },
  ];

  return (
    <div className="dashboard-page">
      <div className="page-intro">
        <div>
          <h2>Operations Overview</h2>
          <p>
            Accra Central office applicant registrations, verification decisions, and appointment
            capacity.
          </p>
        </div>
        <button className="date-control">
          <Calendar size={16} />
          <span>Jun 1, 2025 – Jun 25, 2025</span>
          <ChevronDown size={14} />
        </button>
      </div>

      {/* Top 2-Column Grid */}
      <div className="dashboard-top-grid">
        <div className="metric-2x2-grid">
          {dynamicMetricCards.map((m) => {
            const Icon = m.icon;
            return (
              <div key={m.label} className="metric-card-clean">
                <div className="metric-top-row">
                  <div className="metric-icon-wrap">
                    <Icon size={18} />
                  </div>
                  <span className="metric-label-clean">{m.label}</span>
                  <button className="card-more-btn">
                    <MoreHorizontal size={16} />
                  </button>
                </div>
                <div>
                  <div className="metric-reading-row">
                    <span className="metric-number-bold">{m.value}</span>
                    <span className="growth-badge-green">↑ {m.change}</span>
                  </div>
                  <p className="metric-subtext-clean">{m.note}</p>
                </div>
              </div>
            );
          })}
        </div>

        <section className="card order-info-card">
          <CardHead title="Bookings by Service" action="•••" />
          <ApplicationStatusDonut bookings={bookings} />
        </section>
      </div>

      {/* Bottom 2-Column Grid */}
      <div className="dashboard-bottom-grid">
        <WeeklyProcessingChart />
        <AppointmentCapacityHeatmap />
      </div>

      <div className="quick-row">
        <div>
          <b>Quick actions</b>
          <span>Book appointments and manage applicant records</span>
        </div>
        <Button variant="secondary" onClick={() => setPage("New Card Registration")}>
          <UserPlus size={16} /> New card registration
        </Button>
        <Button variant="secondary" onClick={() => setPage("Appointment Bookings")}>
          <CalendarPlus size={16} /> Update & Replacement
        </Button>
        <Button variant="secondary" onClick={() => setPage("Daily Register")}>
          <CalendarCheck size={16} /> Daily register
        </Button>
        <Button variant="secondary" onClick={() => setPage("Appointment Calendar")}>
          <Calendar size={16} /> View calendar
        </Button>
      </div>
    </div>
  );
}

function CardHead({
  title,
  subtitle,
  action,
  onAction,
}: {
  title: string;
  subtitle?: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <div className="card-head">
      <div>
        <h3>{title}</h3>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {action && (
        <button onClick={onAction}>
          {action}
          {onAction && <ChevronRight size={15} />}
        </button>
      )}
    </div>
  );
}

function TableToolbar({
  search,
  setSearch,
  placeholder,
  children,
}: {
  search: string;
  setSearch: (s: string) => void;
  placeholder: string;
  children?: ReactNode;
}) {
  return (
    <div className="table-toolbar">
      <label>
        <Search size={17} />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={placeholder}
        />
      </label>
      <div>{children}</div>
    </div>
  );
}

function getNextWeekdayIso(): string {
  const d = new Date();
  if (d.getUTCDay() === 6) d.setUTCDate(d.getUTCDate() + 2);
  else if (d.getUTCDay() === 0) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

function AppointmentBookingsPage({
  bookings,
  setBookings,
  appointments,
  setAppointments,
  onToast,
  fixedService,
  currentUser,
  externalSearch = "",
  backendLive = false,
  offices = [],
  categories = [],
  onRefreshBackend,
}: {
  bookings: Booking[];
  setBookings: React.Dispatch<React.SetStateAction<Booking[]>>;
  appointments: Appointment[];
  setAppointments: React.Dispatch<React.SetStateAction<Appointment[]>>;
  onToast: (msg: string) => void;
  fixedService?: Service;
  currentUser?: { name: string; role: string; initials: string };
  externalSearch?: string;
  backendLive?: boolean;
  offices?: BackendOffice[];
  categories?: BackendCategory[];
  onRefreshBackend?: () => Promise<void>;
}) {
  const isNewCardReg = fixedService === "New Ghana Card Registration";
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (externalSearch) {
      setSearch(externalSearch);
    }
  }, [externalSearch]);
  const [serviceFilter, setServiceFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [dateFilter, setDateFilter] = useState("");

  const [isBookModalOpen, setIsBookModalOpen] = useState(false);
  const [detailBooking, setDetailBooking] = useState<Booking | null>(null);
  const [editBooking, setEditBooking] = useState<Booking | null>(null);
  const [rescheduleBooking, setRescheduleBooking] = useState<Booking | null>(null);
  const [cancelBookingConfirm, setCancelBookingConfirm] = useState<Booking | null>(null);

  // Form states for simplified booking
  const [serviceType, setServiceType] = useState<Service>(
    isNewCardReg ? "New Ghana Card Registration" : "Record Update",
  );
  const [applicantName, setApplicantName] = useState("");
  const [applicantPhone, setApplicantPhone] = useState("");
  const [appointmentDate, setAppointmentDate] = useState(() =>
    backendLive ? getNextWeekdayIso() : "2025-06-26",
  );
  const [appointmentTime, setAppointmentTime] = useState("9:00 AM");
  const [attempted, setAttempted] = useState(false);
  const [bookingSubmitting, setBookingSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState("");
  const [availableSlots, setAvailableSlots] = useState<AvailabilitySlot[]>([]);

  // Edit form state
  const [editName, setEditName] = useState("");

  // Reschedule form state
  const [rescheduleDate, setRescheduleDate] = useState(() =>
    backendLive ? getNextWeekdayIso() : "2025-06-27",
  );
  const [rescheduleTime, setRescheduleTime] = useState("10:30 AM");
  const [rescheduleSlots, setRescheduleSlots] = useState<AvailabilitySlot[]>([]);
  const [rescheduleError, setRescheduleError] = useState("");

  useEffect(() => {
    if (!backendLive || !isBookModalOpen || !appointmentDate) return;
    const effectiveService: Service = isNewCardReg ? "New Ghana Card Registration" : serviceType;
    const targetCode = serviceToCategoryCode(effectiveService);
    const office = offices[0];
    const category = categories.find((c) => c.code === targetCode);
    if (!office || !category) return;

    let cancelled = false;
    api
      .getAvailability({ officeId: office.id, categoryId: category.id, date: appointmentDate })
      .then((slots) => {
        if (!cancelled) {
          setAvailableSlots(slots);
          if (slots.length > 0) {
            const formattedFirst = formatDisplayTimeSlot(slots[0].timeSlot);
            const currentMatches = slots.some(
              (s) => formatDisplayTimeSlot(s.timeSlot) === appointmentTime,
            );
            if (!currentMatches) setAppointmentTime(formattedFirst);
          }
        }
      })
      .catch(() => {
        if (!cancelled) setAvailableSlots([]);
      });
    return () => {
      cancelled = true;
    };
  }, [backendLive, isBookModalOpen, appointmentDate, serviceType, isNewCardReg, offices, categories]);

  useEffect(() => {
    if (!backendLive || !rescheduleBooking || !rescheduleDate) return;
    const targetCode = serviceToCategoryCode(rescheduleBooking.service);
    const officeId = rescheduleBooking.officeId || offices[0]?.id;
    const categoryId =
      rescheduleBooking.categoryId || categories.find((c) => c.code === targetCode)?.id;
    if (!officeId || !categoryId) return;

    let cancelled = false;
    api
      .getAvailability({ officeId, categoryId, date: rescheduleDate })
      .then((slots) => {
        if (!cancelled) {
          setRescheduleSlots(slots);
          if (slots.length > 0) {
            const currentMatches = slots.some(
              (s) => formatDisplayTimeSlot(s.timeSlot) === rescheduleTime,
            );
            if (!currentMatches) setRescheduleTime(formatDisplayTimeSlot(slots[0].timeSlot));
          }
        }
      })
      .catch(() => {
        if (!cancelled) setRescheduleSlots([]);
      });
    return () => {
      cancelled = true;
    };
  }, [backendLive, rescheduleBooking, rescheduleDate, offices, categories]);

  // Summary counts and base dataset:
  // - New Card Registration screen: ONLY applicants coming for a new card ("New Ghana Card Registration")
  // - Appointment Bookings screen: ONLY applicants coming for replacement and update ("Record Update" | "Card Replacement")
  const relevantBookings = useMemo(() => {
    return isNewCardReg
      ? bookings.filter((b) => b.service === "New Ghana Card Registration")
      : bookings.filter((b) => b.service === "Record Update" || b.service === "Card Replacement");
  }, [bookings, isNewCardReg]);

  const totalCount = relevantBookings.length;
  const scheduledCount = relevantBookings.filter((b) => b.status === "Scheduled").length;
  const attendedCount = relevantBookings.filter((b) => b.status === "Present").length;
  const noShowCount = relevantBookings.filter((b) => b.status === "No-show").length;

  const filtered = useMemo(() => {
    return relevantBookings.filter((b) => {
      const q = search.toLowerCase();
      const matchesSearch =
        b.applicantName.toLowerCase().includes(q) || b.id.toLowerCase().includes(q);
      const matchesService = serviceFilter === "All" || b.service === serviceFilter;
      const matchesStatus =
        statusFilter === "All" ||
        b.status === statusFilter ||
        (statusFilter === "Present" && b.status === "Present");
      const matchesDate = !dateFilter || b.appointmentDate.includes(dateFilter);
      return matchesSearch && matchesService && matchesStatus && matchesDate;
    });
  }, [relevantBookings, search, serviceFilter, statusFilter, dateFilter]);

  const handleCreateBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setAttempted(true);
    setBookingError("");
    if (!applicantName.trim() || !appointmentDate) return;

    const effectiveService: Service = isNewCardReg ? "New Ghana Card Registration" : serviceType;
    const isNew = effectiveService === "New Ghana Card Registration";

    if (backendLive) {
      const targetCode = serviceToCategoryCode(effectiveService);
      const office = offices[0];
      const category = categories.find((c) => c.code === targetCode);
      const targetSlotStr = toBackendTimeSlot(appointmentTime);
      const slot = availableSlots.find(
        (s) => s.timeSlot === targetSlotStr || formatDisplayTimeSlot(s.timeSlot) === appointmentTime,
      );

      if (!office || !category) {
        setBookingError("Office or service category metadata is not loaded from backend.");
        return;
      }
      if (!slot) {
        setBookingError(
          "No capacity slot configured for the selected date/time. Choose a weekday within the seeded window.",
        );
        return;
      }
      if (!slot.isAvailable || slot.remainingSlots <= 0) {
        setBookingError("Selected time slot is at full capacity. Please choose another time.");
        return;
      }

      setBookingSubmitting(true);
      try {
        const idempotencyKey =
          typeof crypto !== "undefined" && crypto.randomUUID
            ? crypto.randomUUID()
            : `booking-${Date.now()}-${Math.random()}`;
        const created = await api.createAppointment(
          {
            applicantName: applicantName.trim(),
            applicantPhone: applicantPhone.trim() || undefined,
            officeId: office.id,
            categoryId: category.id,
            capacityId: slot.capacityId,
            date: appointmentDate,
            timeSlot: slot.timeSlot,
          },
          idempotencyKey,
        );
        const mapped = mapBackendAppointmentToRecords(created);
        setBookings((prev) => [mapped.booking, ...prev.filter((b) => b.id !== mapped.booking.id)]);
        setAppointments((prev) => [
          mapped.appointment,
          ...prev.filter((a) => a.id !== mapped.appointment.id),
        ]);
        setIsBookModalOpen(false);
        setApplicantName("");
        setApplicantPhone("");
        setAttempted(false);
        if (onRefreshBackend) await onRefreshBackend();
        const typeDesc = isNew
          ? "New Ghana Card Registration (Assigned Day)"
          : `${effectiveService} (Estimated Day)`;
        onToast(`Appointment booked (${created.bookingReference}) for ${created.applicant.fullName} (${typeDesc})`);
      } catch (err) {
        setBookingError(err instanceof Error ? err.message : "Failed to create booking");
      } finally {
        setBookingSubmitting(false);
      }
      return;
    }

    let formattedDate = appointmentDate;
    if (appointmentDate.includes("-")) {
      const [y, m, d] = appointmentDate.split("-");
      const months = [
        "Jan",
        "Feb",
        "Mar",
        "Apr",
        "May",
        "Jun",
        "Jul",
        "Aug",
        "Sep",
        "Oct",
        "Nov",
        "Dec",
      ];
      const monthName = months[parseInt(m, 10) - 1] || "Jun";
      formattedDate = `${parseInt(d, 10)} ${monthName} ${y}`;
    }

    const dateClassification: DateType = isNew ? "Assigned" : "Estimated";
    const nextNumber = 100 + bookings.length + 1;
    const prefix = isNew ? "NCB-2025" : "BKG-2025";
    const newId = `${prefix}-${String(nextNumber).padStart(4, "0")}`;

    const effectivePhone = applicantPhone.trim() || ("+233 24 " + Math.floor(1000000 + Math.random() * 9000000));

    const newBooking: Booking = {
      id: newId,
      applicantName: applicantName.trim(),
      service: effectiveService,
      dateType: dateClassification,
      appointmentDate: formattedDate,
      bookingDate: "25 Jun 2025",
      status: "Scheduled",
      time: appointmentTime,
      officer: "—",
      phone: effectivePhone,
    };

    setBookings((prev) => [newBooking, ...prev]);

    // Also add to appointments calendar/register
    const nextAppId = `APT-250625-${String(appointments.length + 1).padStart(3, "0")}`;
    const newAppointment: Appointment = {
      id: nextAppId,
      appId: newId,
      applicant: applicantName.trim(),
      service: effectiveService,
      dateType: dateClassification,
      date: formattedDate,
      time: appointmentTime,
      status: "Scheduled",
      officer: "Unassigned",
      phone: effectivePhone,
    };
    setAppointments((prev) => [newAppointment, ...prev]);

    setIsBookModalOpen(false);
    setApplicantName("");
    setApplicantPhone("");
    setAttempted(false);

    const typeDesc = isNew
      ? "New Ghana Card Registration (Assigned Day)"
      : `${effectiveService} (Estimated Day)`;
    onToast(`Appointment booked successfully for ${applicantName.trim()} (${typeDesc})`);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editBooking || !editName.trim()) return;
    const id = editBooking.id;
    const updated = editName.trim();
    setBookings((prev) => prev.map((b) => (b.id === id ? { ...b, applicantName: updated } : b)));
    setAppointments((prev) => prev.map((a) => (a.appId === id ? { ...a, applicant: updated } : a)));
    if (detailBooking && detailBooking.id === id) {
      setDetailBooking((prev) => (prev ? { ...prev, applicantName: updated } : null));
    }
    setEditBooking(null);
    onToast(`Booking ${id} updated for ${updated}`);
  };

  const handleSaveReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleBooking || !rescheduleDate) return;
    setRescheduleError("");

    if (backendLive && rescheduleBooking.backendId) {
      const targetSlotStr = toBackendTimeSlot(rescheduleTime);
      const slot = rescheduleSlots.find(
        (s) => s.timeSlot === targetSlotStr || formatDisplayTimeSlot(s.timeSlot) === rescheduleTime,
      );
      if (!slot) {
        setRescheduleError("No capacity slot found for the selected reschedule date/time.");
        return;
      }
      try {
        const updated = await api.rescheduleAppointment(rescheduleBooking.backendId, {
          newCapacityId: slot.capacityId,
          newDate: rescheduleDate,
          newTimeSlot: slot.timeSlot,
        });
        const mapped = mapBackendAppointmentToRecords(updated);
        setBookings((prev) => prev.map((b) => (b.id === mapped.booking.id ? mapped.booking : b)));
        setAppointments((prev) =>
          prev.map((a) => (a.appId === mapped.appointment.appId ? mapped.appointment : a)),
        );
        if (detailBooking && detailBooking.id === mapped.booking.id) {
          setDetailBooking(mapped.booking);
        }
        setRescheduleBooking(null);
        if (onRefreshBackend) await onRefreshBackend();
        onToast(`Booking ${mapped.booking.id} rescheduled to ${mapped.booking.appointmentDate} at ${mapped.booking.time}`);
      } catch (err) {
        setRescheduleError(err instanceof Error ? err.message : "Failed to reschedule appointment");
      }
      return;
    }

    let formattedDate = rescheduleDate;
    if (rescheduleDate.includes("-")) {
      const [y, m, d] = rescheduleDate.split("-");
      const months = [
        "Jan",
        "Feb",
        "Mar",
        "Apr",
        "May",
        "Jun",
        "Jul",
        "Aug",
        "Sep",
        "Oct",
        "Nov",
        "Dec",
      ];
      const monthName = months[parseInt(m, 10) - 1] || "Jun";
      formattedDate = `${parseInt(d, 10)} ${monthName} ${y}`;
    }
    const id = rescheduleBooking.id;
    setBookings((prev) =>
      prev.map((b) =>
        b.id === id
          ? {
              ...b,
              appointmentDate: formattedDate,
              time: rescheduleTime,
              status: "Rescheduled",
            }
          : b,
      ),
    );
    setAppointments((prev) =>
      prev.map((a) =>
        a.appId === id
          ? { ...a, date: formattedDate, time: rescheduleTime, status: "Rescheduled" }
          : a,
      ),
    );
    if (detailBooking && detailBooking.id === id) {
      setDetailBooking((prev) =>
        prev
          ? {
              ...prev,
              appointmentDate: formattedDate,
              time: rescheduleTime,
              status: "Rescheduled",
            }
          : null,
      );
    }
    setRescheduleBooking(null);
    const dayLabel = rescheduleBooking.dateType === "Assigned" ? "Assigned Day" : "Estimated Day";
    onToast(`Booking ${id} rescheduled to ${formattedDate} (${dayLabel}) at ${rescheduleTime}`);
  };

  const handleConfirmCancel = async () => {
    if (!cancelBookingConfirm) return;
    const id = cancelBookingConfirm.id;
    if (backendLive && cancelBookingConfirm.backendId) {
      try {
        await api.cancelAppointment(cancelBookingConfirm.backendId, "Cancelled by staff");
        if (onRefreshBackend) await onRefreshBackend();
      } catch (err) {
        onToast(err instanceof Error ? err.message : "Failed to cancel booking");
        return;
      }
    }
    setBookings((prev) => prev.map((b) => (b.id === id ? { ...b, status: "Cancelled" } : b)));
    setAppointments((prev) =>
      prev.map((a) => (a.appId === id ? { ...a, status: "Cancelled" } : a)),
    );
    if (detailBooking && detailBooking.id === id) {
      setDetailBooking((prev) => (prev ? { ...prev, status: "Cancelled" } : null));
    }
    setCancelBookingConfirm(null);
    onToast(`Booking ${id} has been cancelled`);
  };

  const handleMarkPresent = async (b: Booking) => {
    if (backendLive && b.backendId) {
      try {
        await api.markAttendance(b.backendId, "PRESENT");
        if (onRefreshBackend) await onRefreshBackend();
      } catch (err) {
        onToast(err instanceof Error ? err.message : "Failed to mark attendance");
        return;
      }
    }

    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const arrivalTimestamp = `${formatDisplayDate(now.toISOString())}, ${timeStr}`;
    const staffName = currentUser?.name || "Abena Darko";

    setBookings((prev) =>
      prev.map((item) =>
        item.id === b.id
          ? {
              ...item,
              status: "Present",
              arrivalTime: arrivalTimestamp,
              markedBy: staffName,
              officer: staffName,
            }
          : item,
      ),
    );
    setAppointments((prev) =>
      prev.map((app) =>
        app.appId === b.id || app.applicant === b.applicantName
          ? {
              ...app,
              status: "Present",
              arrivalTime: arrivalTimestamp,
              officer: staffName,
              markedBy: staffName,
            }
          : app,
      ),
    );
    onToast(`${b.applicantName} marked as Present at ${timeStr} by ${staffName}`);
  };

  const handleMarkNoShow = async (b: Booking) => {
    if (backendLive && b.backendId) {
      try {
        await api.markAttendance(b.backendId, "NO_SHOW");
        if (onRefreshBackend) await onRefreshBackend();
      } catch (err) {
        onToast(err instanceof Error ? err.message : "Failed to mark no-show");
        return;
      }
    }

    const staffName = currentUser?.name || "Abena Darko";
    setBookings((prev) =>
      prev.map((item) =>
        item.id === b.id
          ? {
              ...item,
              status: "No-show",
              markedBy: staffName,
              officer: staffName,
            }
          : item,
      ),
    );
    setAppointments((prev) =>
      prev.map((app) =>
        app.appId === b.id || app.applicant === b.applicantName
          ? {
              ...app,
              status: "No-show",
              officer: staffName,
              markedBy: staffName,
            }
          : app,
      ),
    );
    onToast(`${b.applicantName} marked as No-show`);
  };

  return (
    <div className="page">
      <div className="page-intro">
        <div>
          <h2>{isNewCardReg ? "New Card Registration" : "Appointment Bookings"}</h2>
          <p>
            {isNewCardReg
              ? "Manage appointments and assigned visit days for applicants visiting the office for their first Ghana Card registration."
              : "Manage appointments for applicants visiting the office for Card Replacement and Record Update."}
          </p>
        </div>
        <Button
          onClick={() => {
            setIsBookModalOpen(true);
            setServiceType(isNewCardReg ? "New Ghana Card Registration" : "Record Update");
            setApplicantName("");
            setAttempted(false);
          }}
        >
          <Plus size={17} /> {isNewCardReg ? "Book New Applicant" : "Book Appointment"}
        </Button>
      </div>

      {/* Summary Cards matching dashboard cards */}
      <div className="metric-4-grid">
        <div className="metric-card-clean">
          <div className="metric-top-row">
            <div className="metric-icon-wrap">
              <CalendarPlus size={18} />
            </div>
            <span className="metric-label-clean">
              {isNewCardReg ? "Total New Card Bookings" : "Total Bookings"}
            </span>
            <button className="card-more-btn" title="Options">
              <MoreHorizontal size={16} />
            </button>
          </div>
          <div>
            <div className="metric-reading-row">
              <span className="metric-number-bold">{totalCount}</span>
              <span className="growth-badge-green">
                ↑ {isNewCardReg ? "New" : "Active"}
              </span>
            </div>
            <p className="metric-subtext-clean">
              {isNewCardReg
                ? "Total first-time registration appointments"
                : "Total replacement and record update appointments"}
            </p>
          </div>
        </div>

        <div className="metric-card-clean">
          <div className="metric-top-row">
            <div className="metric-icon-wrap">
              <CalendarCheck size={18} />
            </div>
            <span className="metric-label-clean">Scheduled Applicants</span>
            <button className="card-more-btn" title="Options">
              <MoreHorizontal size={16} />
            </button>
          </div>
          <div>
            <div className="metric-reading-row">
              <span className="metric-number-bold">{scheduledCount}</span>
              <span className="growth-badge-green">
                ↑ {scheduledCount} slots
              </span>
            </div>
            <p className="metric-subtext-clean">Upcoming visits awaiting intake</p>
          </div>
        </div>

        <div className="metric-card-clean">
          <div className="metric-top-row">
            <div className="metric-icon-wrap">
              <CheckCircle2 size={18} />
            </div>
            <span className="metric-label-clean">Present / Attended</span>
            <button className="card-more-btn" title="Options">
              <MoreHorizontal size={16} />
            </button>
          </div>
          <div>
            <div className="metric-reading-row">
              <span className="metric-number-bold">{attendedCount}</span>
              <span className="growth-badge-green">
                ↑ {totalCount ? `${Math.round((attendedCount / totalCount) * 100)}%` : "0%"}
              </span>
            </div>
            <p className="metric-subtext-clean">Checked in at office counter</p>
          </div>
        </div>

        <div className="metric-card-clean">
          <div className="metric-top-row">
            <div className="metric-icon-wrap">
              <Activity size={18} />
            </div>
            <span className="metric-label-clean">No-show Applicants</span>
            <button className="card-more-btn" title="Options">
              <MoreHorizontal size={16} />
            </button>
          </div>
          <div>
            <div className="metric-reading-row">
              <span className="metric-number-bold">{noShowCount}</span>
              <span className="growth-badge-green">
                ↑ {totalCount ? `${Math.round((noShowCount / totalCount) * 100)}%` : "0%"}
              </span>
            </div>
            <p className="metric-subtext-clean">Did not appear on appointment day</p>
          </div>
        </div>
      </div>

      {/* Main Bookings Table Card */}
      <div className="card table-card">
        <TableToolbar
          search={search}
          setSearch={setSearch}
          placeholder="Search by applicant name or booking reference…"
        >
          {!isNewCardReg && (
            <label className="filter-chip" style={{ position: "relative" }}>
              <select
                value={serviceFilter}
                onChange={(e) => setServiceFilter(e.target.value)}
                style={{
                  border: "none",
                  background: "transparent",
                  fontSize: "13px",
                  outline: "none",
                  cursor: "pointer",
                  fontWeight: 500,
                  color: "inherit",
                }}
              >
                <option value="All">All services (Update & Replacement)</option>
                <option value="Record Update">Record Update</option>
                <option value="Card Replacement">Card Replacement</option>
              </select>
            </label>
          )}

          <label className="filter-chip" style={{ position: "relative" }}>
            <Calendar size={14} />
            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              style={{
                border: "none",
                background: "transparent",
                fontSize: "13px",
                outline: "none",
                cursor: "pointer",
                fontWeight: 500,
                color: "inherit",
              }}
            >
              <option value="">All appointment dates</option>
              <option value="24 Jun">24 Jun 2025</option>
              <option value="25 Jun">25 Jun 2025 (Today)</option>
              <option value="26 Jun">26 Jun 2025</option>
              <option value="27 Jun">27 Jun 2025</option>
              <option value="28 Jun">28 Jun 2025</option>
            </select>
          </label>

          <label className="filter-chip" style={{ position: "relative" }}>
            <Filter size={14} />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              style={{
                border: "none",
                background: "transparent",
                fontSize: "13px",
                outline: "none",
                cursor: "pointer",
                fontWeight: 500,
                color: "inherit",
              }}
            >
              <option value="All">All statuses</option>
              <option value="Scheduled">Scheduled</option>
              <option value="Present">Present</option>
              <option value="No-show">No-show</option>
              <option value="Rescheduled">Rescheduled</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </label>
        </TableToolbar>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th style={{ width: "48px", textAlign: "center" }}>#</th>
                <th>Applicant Full Name</th>
                {!isNewCardReg && <th>Service Type</th>}
                <th>Appointment Date</th>
                <th>Booking Date</th>
                <th>Status</th>
                <th style={{ textAlign: "right", minWidth: isNewCardReg ? "250px" : "120px" }}>
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={isNewCardReg ? 6 : 7}
                    style={{ textAlign: "center", padding: "32px", color: "#64748b" }}
                  >
                    No booking records match your search or filter.
                  </td>
                </tr>
              ) : (
                filtered.map((b, idx) => (
                  <tr key={b.id}>
                    <td
                      style={{
                        textAlign: "center",
                        color: "#94a3b8",
                        fontWeight: 600,
                        fontSize: "13px",
                      }}
                    >
                      {idx + 1}
                    </td>
                    <td>
                      <span>
                        <b>{b.applicantName}</b>
                        <small style={{ display: "block", color: "#64748b" }}>
                          {b.phone || "+233 24 318 5072"}
                        </small>
                      </span>
                    </td>
                    {!isNewCardReg && (
                      <td>
                        <span
                          style={{
                            fontWeight: 600,
                            color: b.service === "Record Update" ? "#0d9488" : "#7c3aed",
                          }}
                        >
                          {b.service}
                        </span>
                      </td>
                    )}
                    <td>
                      <b>{b.appointmentDate}</b>
                      <small style={{ display: "block", color: "#64748b" }}>
                        {b.time || "9:00 AM"}
                      </small>
                    </td>
                    <td>{b.bookingDate}</td>
                    <td>
                      <Status>{b.status}</Status>
                    </td>
                    <td style={{ minWidth: isNewCardReg ? "250px" : "auto", whiteSpace: "nowrap" }}>
                      {isNewCardReg ? (
                        b.status === "Scheduled" ? (
                          <div
                            className="row-actions attendance"
                            style={{
                              display: "inline-flex",
                              gap: "8px",
                              alignItems: "center",
                              justifyContent: "flex-end",
                              whiteSpace: "nowrap",
                            }}
                          >
                            <button
                              type="button"
                              className="btn-pill-present"
                              onClick={() => handleMarkPresent(b)}
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "6px",
                                padding: "6px 14px",
                                backgroundColor: "#16a34a",
                                color: "#ffffff",
                                border: "1px solid #15803d",
                                borderRadius: "9999px",
                                fontSize: "12px",
                                fontWeight: 600,
                                cursor: "pointer",
                                whiteSpace: "nowrap",
                                width: "auto",
                                minWidth: "fit-content",
                                height: "32px",
                                flexShrink: 0,
                                boxShadow: "0 1px 2px rgba(0,0,0,0.06)",
                                transition: "all 0.15s ease",
                              }}
                            >
                              <Check size={14} strokeWidth={2.5} /> Mark as Present
                            </button>
                            <button
                              type="button"
                              className="btn-pill-noshow"
                              onClick={() => handleMarkNoShow(b)}
                              title="Mark as No-show"
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "5px",
                                padding: "6px 14px",
                                backgroundColor: "#fffbeb",
                                color: "#b45309",
                                border: "1px solid #fde68a",
                                borderRadius: "9999px",
                                fontSize: "12px",
                                fontWeight: 600,
                                cursor: "pointer",
                                whiteSpace: "nowrap",
                                width: "auto",
                                minWidth: "fit-content",
                                height: "32px",
                                flexShrink: 0,
                                boxShadow: "0 1px 2px rgba(0,0,0,0.04)",
                                transition: "all 0.15s ease",
                              }}
                            >
                              <XCircle size={14} /> No-show
                            </button>
                          </div>
                        ) : b.status === "Present" ? (
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "flex-end",
                              alignItems: "center",
                              gap: "6px",
                            }}
                          >
                            <Status>Present</Status>
                            {b.arrivalTime && (
                              <small
                                style={{ color: "#16a34a", fontSize: "11px", fontWeight: 600 }}
                              >
                                ✓ {b.arrivalTime.split(",")[1] || b.arrivalTime}
                              </small>
                            )}
                          </div>
                        ) : b.status === "No-show" ? (
                          <div style={{ display: "flex", justifyContent: "flex-end" }}>
                            <Status>No-show</Status>
                          </div>
                        ) : (
                          <div style={{ display: "flex", justifyContent: "flex-end" }}>
                            <Status>{b.status}</Status>
                          </div>
                        )
                      ) : (
                        <div className="row-actions" style={{ justifyContent: "flex-end" }}>
                          <button title="View booking details" onClick={() => setDetailBooking(b)}>
                            <Eye size={17} />
                          </button>
                          <button
                            title="Edit applicant name"
                            onClick={() => {
                              setEditBooking(b);
                              setEditName(b.applicantName);
                            }}
                          >
                            <Edit3 size={17} />
                          </button>
                          <button
                            title="Reschedule appointment"
                            onClick={() => {
                              setRescheduleBooking(b);
                              setRescheduleDate(
                                b.appointmentDate.includes("2025") ? "2025-06-27" : "2025-06-27",
                              );
                              setRescheduleTime(b.time || "10:00 AM");
                            }}
                          >
                            <Calendar size={17} />
                          </button>
                          {b.status !== "Cancelled" && (
                            <button
                              title="Cancel booking"
                              onClick={() => setCancelBookingConfirm(b)}
                              style={{ color: "#ef4444" }}
                            >
                              <XCircle size={17} />
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination count={filtered.length} />
      </div>

      {/* Book Applicant Modal */}
      {isBookModalOpen && (
        <Modal
          title={isNewCardReg ? "Book New Applicant" : "Book Appointment"}
          subtitle={
            isNewCardReg
              ? "Record appointment details for first-time Ghana Card registration."
              : "Record appointment details for Card Replacement or Record Update."
          }
          onClose={() => setIsBookModalOpen(false)}
          wide
        >
          <form onSubmit={handleCreateBooking}>
            <div className="modal-body form-grid">
              {isNewCardReg ? (
                <label className="full">
                  Service Category
                  <input
                    value="New Ghana Card Registration (Assigned Day)"
                    disabled
                    style={{
                      background: "#f8fafc",
                      color: "#1e293b",
                      fontWeight: 600,
                      cursor: "not-allowed",
                    }}
                  />
                  <small style={{ color: "#64748b", marginTop: "4px", display: "block" }}>
                    First-time applicants: officially assigned a specific visit day.
                  </small>
                </label>
              ) : (
                <label className="full">
                  Service Type (Select one)
                  <select
                    value={serviceType}
                    onChange={(e) => setServiceType(e.target.value as Service)}
                    style={{
                      width: "100%",
                      height: "42px",
                      borderRadius: "10px",
                      border: "1px solid #cbd5e1",
                      padding: "0 12px",
                      background: "#ffffff",
                      fontWeight: 600,
                      fontSize: "14px",
                    }}
                  >
                    <option value="Record Update">Record Update (Estimated Day)</option>
                    <option value="Card Replacement">Card Replacement (Estimated Day)</option>
                  </select>
                  <small style={{ color: "#64748b", marginTop: "4px", display: "block" }}>
                    Existing cardholders: assigned an estimated visit day for update or replacement.
                  </small>
                </label>
              )}

              <label className="full">
                Applicant Full Name
                <input
                  value={applicantName}
                  onChange={(e) => setApplicantName(e.target.value)}
                  placeholder="Enter applicant's full name"
                  required
                  autoFocus
                />
                {attempted && !applicantName.trim() && (
                  <small className="field-error">Applicant full name is required</small>
                )}
              </label>

              <label className="full">
                Telephone Number
                <input
                  type="tel"
                  value={applicantPhone}
                  onChange={(e) => setApplicantPhone(e.target.value)}
                  placeholder="e.g. +233 24 123 4567"
                />
                <small style={{ color: "#64748b", marginTop: "4px", display: "block" }}>
                  Contact telephone number for SMS alerts and appointment reminders.
                </small>
              </label>

              {/* Dynamic Date Label & Explanation based on Service */}
              <label>
                {isNewCardReg || serviceType === "New Ghana Card Registration" ? (
                  <>
                    <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      Assigned Day <span style={{ color: "#ef4444" }}>*</span>
                      <span
                        style={{
                          fontSize: "11px",
                          fontWeight: 600,
                          padding: "1px 6px",
                          borderRadius: "4px",
                          background: "#eff6ff",
                          color: "#1d4ed8",
                        }}
                      >
                        Official Assigned Day
                      </span>
                    </span>
                  </>
                ) : (
                  <>
                    <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      Estimated Day <span style={{ color: "#ef4444" }}>*</span>
                      <span
                        style={{
                          fontSize: "11px",
                          fontWeight: 600,
                          padding: "1px 6px",
                          borderRadius: "4px",
                          background: "#fef3c7",
                          color: "#b45309",
                        }}
                      >
                        Estimated Day
                      </span>
                    </span>
                  </>
                )}
                <input
                  type="date"
                  value={appointmentDate}
                  onChange={(e) => setAppointmentDate(e.target.value)}
                  min={backendLive ? new Date().toISOString().slice(0, 10) : "2025-06-25"}
                  required
                />
                <small style={{ color: "#64748b" }}>
                  {isNewCardReg || serviceType === "New Ghana Card Registration"
                    ? "Specific day officially assigned to the applicant to visit the office."
                    : "Estimated day for the applicant to visit the office. (Target estimate)"}
                </small>
              </label>

              <label>
                Preferred Time Slot
                <select
                  value={appointmentTime}
                  onChange={(e) => setAppointmentTime(e.target.value)}
                  style={{
                    width: "100%",
                    height: "40px",
                    borderRadius: "10px",
                    border: "1px solid #e2e8f0",
                    padding: "0 12px",
                    background: "#ffffff",
                  }}
                >
                  {backendLive && availableSlots.length > 0 ? (
                    availableSlots.map((slot) => {
                      const labelTime = formatDisplayTimeSlot(slot.timeSlot);
                      return (
                        <option key={slot.capacityId} value={labelTime} disabled={!slot.isAvailable}>
                          {labelTime} ({slot.remainingSlots} of {slot.maxCapacity} slots available)
                        </option>
                      );
                    })
                  ) : (
                    <>
                      <option value="9:00 AM">09:00 AM – 10:00 AM (12 slots available)</option>
                      <option value="10:30 AM">10:30 AM – 11:30 AM (8 slots available)</option>
                      <option value="11:30 AM">11:30 AM – 12:30 PM (15 slots available)</option>
                      <option value="1:30 PM">01:30 PM – 02:30 PM (10 slots available)</option>
                      <option value="2:30 PM">02:30 PM – 03:30 PM (14 slots available)</option>
                    </>
                  )}
                </select>
                <small style={{ color: "#64748b" }}>
                  {offices[0]?.name || "Accra Central Office"} slot capacity
                </small>
              </label>

              {bookingError && (
                <div className="warning full" style={{ marginBottom: 0 }}>
                  <AlertCircle size={16} />
                  {bookingError}
                </div>
              )}

              <div
                className="full"
                style={{
                  padding: "12px 16px",
                  background: isNewCardReg ? "#eff6ff" : "#fffbeb",
                  border: `1px solid ${isNewCardReg ? "#bfdbfe" : "#fde68a"}`,
                  borderRadius: "12px",
                  display: "flex",
                  gap: "10px",
                  alignItems: "center",
                }}
              >
                <AlertCircle
                  size={18}
                  style={{
                    color: isNewCardReg ? "#2563eb" : "#d97706",
                    flexShrink: 0,
                  }}
                />
                <span style={{ fontSize: "12.5px", color: "#334155" }}>
                  <b>Date Classification:</b>{" "}
                  {isNewCardReg
                    ? "This appointment is registered with an Assigned Day. The applicant will attend on this specific official date."
                    : "This appointment is registered with an Estimated Day. This date serves as an estimated target day for office visit."}{" "}
                  No prior application approval required.
                </span>
              </div>
            </div>
            <div className="modal-foot split">
              <Button variant="ghost" type="button" onClick={() => setIsBookModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={bookingSubmitting}>
                {bookingSubmitting
                  ? "Booking…"
                  : isNewCardReg
                    ? "Confirm New Booking"
                    : "Confirm Booking"}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Booking Details View Modal */}
      {detailBooking && (
        <Modal
          title="Booking Details"
          subtitle={`Reference: ${detailBooking.id}`}
          onClose={() => setDetailBooking(null)}
        >
          <div className="modal-body appointment-detail">
            <Status>{detailBooking.status}</Status>
            <h3 style={{ marginTop: "12px", marginBottom: "4px" }}>
              {detailBooking.applicantName}
            </h3>
            <p style={{ color: "#64748b", fontSize: "13px", marginBottom: "16px" }}>
              {detailBooking.id} · {detailBooking.service}
            </p>
            <dl>
              <dt>Booking Reference</dt>
              <dd style={{ fontFamily: "monospace" }}>{detailBooking.id}</dd>

              <dt>Service Type</dt>
              <dd style={{ fontWeight: 600, color: "#2563eb" }}>{detailBooking.service}</dd>

              <dt>{detailBooking.dateType === "Assigned" ? "Assigned Day" : "Estimated Day"}</dt>
              <dd>
                <b>{detailBooking.appointmentDate}</b> at {detailBooking.time || "9:00 AM"}
                <span
                  style={{
                    display: "inline-block",
                    marginLeft: "8px",
                    fontSize: "11px",
                    fontWeight: 600,
                    padding: "2px 8px",
                    borderRadius: "6px",
                    background: detailBooking.dateType === "Assigned" ? "#eff6ff" : "#fef3c7",
                    color: detailBooking.dateType === "Assigned" ? "#1d4ed8" : "#b45309",
                  }}
                >
                  {detailBooking.dateType === "Assigned"
                    ? "Official Assigned Day"
                    : "Estimated Day"}
                </span>
              </dd>

              <dt>Date Classification Meaning</dt>
              <dd>
                {detailBooking.dateType === "Assigned"
                  ? "A specific day officially assigned to the applicant to visit the office."
                  : "An estimated day for the applicant to visit the office."}
              </dd>

              <dt>Booking Creation Date</dt>
              <dd>{detailBooking.bookingDate}</dd>

              <dt>Registration Center</dt>
              <dd>Accra Central Regional Office</dd>
            </dl>
          </div>
          <div className="modal-foot split">
            <Button
              variant="danger"
              type="button"
              onClick={() => {
                setCancelBookingConfirm(detailBooking);
                setDetailBooking(null);
              }}
            >
              Cancel booking
            </Button>
            <div style={{ display: "flex", gap: "8px" }}>
              <Button
                variant="secondary"
                type="button"
                onClick={() => {
                  setEditBooking(detailBooking);
                  setEditName(detailBooking.applicantName);
                  setDetailBooking(null);
                }}
              >
                Edit
              </Button>
              <Button
                type="button"
                onClick={() => {
                  setRescheduleBooking(detailBooking);
                  setRescheduleDate(
                    detailBooking.appointmentDate.includes("2025") ? "2025-06-27" : "2025-06-27",
                  );
                  setRescheduleTime(detailBooking.time || "10:00 AM");
                  setDetailBooking(null);
                }}
              >
                Reschedule
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Edit Booking Modal */}
      {editBooking && (
        <Modal
          title="Edit Booking"
          subtitle={`Update record for ${editBooking.id}`}
          onClose={() => setEditBooking(null)}
        >
          <form onSubmit={handleSaveEdit}>
            <div className="modal-body form-grid">
              <label className="full">
                Applicant Full Name
                <input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                  autoFocus
                />
              </label>
              <label className="full">
                Booking Reference
                <input
                  value={editBooking.id}
                  disabled
                  style={{ background: "#f8fafc", color: "#64748b" }}
                />
              </label>
              <label className="full">
                Service Category
                <input
                  value={editBooking.service}
                  disabled
                  style={{ background: "#f8fafc", color: "#64748b" }}
                />
              </label>
            </div>
            <div className="modal-foot split">
              <Button variant="ghost" type="button" onClick={() => setEditBooking(null)}>
                Cancel
              </Button>
              <Button type="submit">Save Changes</Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Reschedule Booking Modal */}
      {rescheduleBooking && (
        <Modal
          title="Reschedule Booking"
          subtitle={`Change appointment date for ${rescheduleBooking.applicantName} (${rescheduleBooking.id})`}
          onClose={() => setRescheduleBooking(null)}
        >
          <form onSubmit={handleSaveReschedule}>
            <div className="modal-body form-grid">
              <label className="full">
                Current Appointment
                <input
                  value={`${rescheduleBooking.appointmentDate} at ${rescheduleBooking.time || "9:00 AM"} (${rescheduleBooking.dateType === "Assigned" ? "Assigned Day" : "Estimated Day"})`}
                  disabled
                  style={{ background: "#f8fafc", color: "#64748b" }}
                />
              </label>
              <label className="full">
                {rescheduleBooking.dateType === "Assigned"
                  ? "New Assigned Day"
                  : "New Estimated Day"}
                <input
                  type="date"
                  value={rescheduleDate}
                  onChange={(e) => setRescheduleDate(e.target.value)}
                  min={backendLive ? new Date().toISOString().slice(0, 10) : "2025-06-25"}
                  required
                />
                <small style={{ color: "#64748b" }}>
                  {rescheduleBooking.dateType === "Assigned"
                    ? "Select a new specific day officially assigned for visit."
                    : "Select a new estimated target day for office visit."}
                </small>
              </label>
              <label className="full">
                New Time Slot
                <select
                  value={rescheduleTime}
                  onChange={(e) => setRescheduleTime(e.target.value)}
                  style={{
                    width: "100%",
                    height: "40px",
                    borderRadius: "10px",
                    border: "1px solid #e2e8f0",
                    padding: "0 12px",
                    background: "#ffffff",
                  }}
                >
                  {backendLive && rescheduleSlots.length > 0 ? (
                    rescheduleSlots.map((slot) => {
                      const labelTime = formatDisplayTimeSlot(slot.timeSlot);
                      return (
                        <option key={slot.capacityId} value={labelTime} disabled={!slot.isAvailable}>
                          {labelTime} ({slot.remainingSlots} available)
                        </option>
                      );
                    })
                  ) : (
                    <>
                      <option value="9:00 AM">09:00 AM – 10:00 AM</option>
                      <option value="10:30 AM">10:30 AM – 11:30 AM</option>
                      <option value="11:30 AM">11:30 AM – 12:30 PM</option>
                      <option value="1:30 PM">01:30 PM – 02:30 PM</option>
                      <option value="2:30 PM">02:30 PM – 03:30 PM</option>
                    </>
                  )}
                </select>
              </label>
              {rescheduleError && (
                <div className="warning full" style={{ marginBottom: 0 }}>
                  <AlertCircle size={16} />
                  {rescheduleError}
                </div>
              )}
            </div>
            <div className="modal-foot split">
              <Button variant="ghost" type="button" onClick={() => setRescheduleBooking(null)}>
                Cancel
              </Button>
              <Button type="submit">Confirm Reschedule</Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Cancel Booking Confirmation Modal */}
      {cancelBookingConfirm && (
        <Modal
          title="Cancel Booking"
          subtitle={`Confirmation for ${cancelBookingConfirm.id}`}
          onClose={() => setCancelBookingConfirm(null)}
        >
          <div className="modal-body">
            <div
              style={{
                display: "flex",
                gap: "12px",
                alignItems: "flex-start",
                padding: "14px",
                background: "#fef2f2",
                borderRadius: "12px",
                border: "1px solid #fee2e2",
              }}
            >
              <AlertCircle
                size={20}
                style={{ color: "#ef4444", flexShrink: 0, marginTop: "2px" }}
              />
              <div>
                <b style={{ color: "#991b1b" }}>Are you sure you want to cancel this booking?</b>
                <p style={{ margin: "4px 0 0", fontSize: "13px", color: "#7f1d1d" }}>
                  The appointment slot on <b>{cancelBookingConfirm.appointmentDate}</b> for{" "}
                  <b>{cancelBookingConfirm.applicantName}</b> will be marked as cancelled and
                  released for other applicants.
                </p>
              </div>
            </div>
          </div>
          <div className="modal-foot split">
            <Button variant="ghost" type="button" onClick={() => setCancelBookingConfirm(null)}>
              Keep Booking
            </Button>
            <Button variant="danger" type="button" onClick={handleConfirmCancel}>
              Yes, Cancel Booking
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}

const NewCardBookingsPage = AppointmentBookingsPage;

function CalendarPage({
  appointments,
  onToast,
}: {
  appointments: Appointment[];
  onToast: (s: string) => void;
}) {
  const [view, setView] = useState("Month");
  const [detail, setDetail] = useState<Appointment | null>(null);
  const [serviceFilter, setServiceFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");

  const filteredAppointments = useMemo(() => {
    return appointments.filter((a) => {
      const matchService = serviceFilter === "All" || a.service === serviceFilter;
      const matchStatus = statusFilter === "All" || a.status === statusFilter;
      return matchService && matchStatus;
    });
  }, [appointments, serviceFilter, statusFilter]);

  const days = Array.from({ length: 35 }, (_, i) => i - 5);
  return (
    <div className="page">
      <div className="page-intro">
        <div>
          <h2>Appointment calendar</h2>
          <p>View schedules, availability and appointment status across all service categories.</p>
        </div>
        <div className="segmented">
          {["Month", "Week", "Day"].map((v) => (
            <button className={view === v ? "active" : ""} onClick={() => setView(v)} key={v}>
              {v}
            </button>
          ))}
        </div>
      </div>
      <div className="card calendar-card">
        <div className="calendar-toolbar">
          <div>
            <button>
              <ChevronLeft />
            </button>
            <button>Today</button>
            <button>
              <ChevronRight />
            </button>
            <h3>{view === "Day" ? "25 June 2025" : "June 2025"}</h3>
          </div>
          <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
            <label className="filter-chip" style={{ position: "relative" }}>
              <Filter size={14} />
              <select
                value={serviceFilter}
                onChange={(e) => setServiceFilter(e.target.value)}
                style={{
                  border: "none",
                  background: "transparent",
                  fontSize: "13px",
                  outline: "none",
                  cursor: "pointer",
                  fontWeight: 500,
                  color: "inherit",
                }}
              >
                <option value="All">All services</option>
                <option value="New Ghana Card Registration">New Ghana Card Registration</option>
                <option value="Record Update">Record Update</option>
                <option value="Card Replacement">Card Replacement</option>
              </select>
            </label>
            <label className="filter-chip" style={{ position: "relative" }}>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                style={{
                  border: "none",
                  background: "transparent",
                  fontSize: "13px",
                  outline: "none",
                  cursor: "pointer",
                  fontWeight: 500,
                  color: "inherit",
                }}
              >
                <option value="All">All statuses</option>
                <option value="Scheduled">Scheduled</option>
                <option value="Present">Present</option>
                <option value="No-show">No-show</option>
                <option value="Rescheduled">Rescheduled</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </label>
          </div>
        </div>
        <div className="calendar-week">
          {["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"].map((x) => (
            <b key={x}>{x}</b>
          ))}
        </div>
        <div className="calendar-grid">
          {days.map((d, i) => {
            const dayApts = filteredAppointments.filter((a) => a.date.includes(`${d} Jun`));
            return (
              <div
                key={i}
                className={`${d === 25 ? "today" : ""} ${d < 1 || d > 30 ? "outside" : ""}`}
              >
                <span>{d > 0 && d <= 30 ? d : ""}</span>
                {dayApts.map((a, n) => {
                  const isNewReg = a.service === "New Ghana Card Registration";
                  return (
                    <button
                      key={a.id}
                      className={`event e${n % 4}`}
                      style={
                        isNewReg
                          ? {
                              borderLeft: "3px solid #2563eb",
                              background: "#eff6ff",
                              color: "#1d4ed8",
                            }
                          : {
                              borderLeft: "3px solid #f59e0b",
                              background: "#fffbeb",
                              color: "#b45309",
                            }
                      }
                      onClick={() => setDetail(a)}
                      title={`${a.time} - ${a.applicant} (${a.service} - ${isNewReg ? "Assigned Day" : "Estimated Day"})`}
                    >
                      <b>{a.time}</b> {a.applicant}
                      <span
                        style={{
                          fontSize: "10px",
                          marginLeft: "4px",
                          fontWeight: 700,
                          color: isNewReg ? "#2563eb" : "#d97706",
                        }}
                      >
                        {isNewReg ? "(Assigned)" : "(Estimated)"}
                      </span>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
      {detail && (
        <Modal title="Appointment details" subtitle={detail.id} onClose={() => setDetail(null)}>
          <div className="modal-body appointment-detail">
            <Status>{detail.status}</Status>
            <h3 style={{ marginTop: "12px", marginBottom: "4px" }}>{detail.applicant}</h3>
            <p style={{ color: "#64748b", fontSize: "13px", marginBottom: "16px" }}>
              {detail.appId} · {detail.service}
            </p>
            <dl>
              <dt>Reference</dt>
              <dd style={{ fontFamily: "monospace" }}>{detail.appId}</dd>
              <dt>Service</dt>
              <dd style={{ fontWeight: 600, color: "#2563eb" }}>{detail.service}</dd>
              <dt>
                {detail.service === "New Ghana Card Registration"
                  ? "Assigned Day"
                  : "Estimated Day"}
              </dt>
              <dd>
                <b>{detail.date}</b>
                <span
                  style={{
                    display: "inline-block",
                    marginLeft: "8px",
                    fontSize: "11px",
                    fontWeight: 600,
                    padding: "2px 8px",
                    borderRadius: "6px",
                    background:
                      detail.service === "New Ghana Card Registration" ? "#eff6ff" : "#fef3c7",
                    color: detail.service === "New Ghana Card Registration" ? "#1d4ed8" : "#b45309",
                  }}
                >
                  {detail.service === "New Ghana Card Registration"
                    ? "Official Assigned Day"
                    : "Estimated Day"}
                </span>
              </dd>
              <dt>Date Classification</dt>
              <dd>
                {detail.service === "New Ghana Card Registration"
                  ? "A specific day officially assigned to the applicant to visit the office."
                  : "An estimated day for the applicant to visit the office."}
              </dd>
              <dt>Time</dt>
              <dd>{detail.time}</dd>
              <dt>Office</dt>
              <dd>Accra Central Regional Office</dd>
            </dl>
          </div>
          <div className="modal-foot split">
            <Button
              variant="danger"
              onClick={() => {
                setDetail(null);
                onToast("Appointment cancelled");
              }}
            >
              Cancel appointment
            </Button>
            <Button
              onClick={() => {
                setDetail(null);
                onToast("Select a new date from the scheduling calendar");
              }}
            >
              Reschedule
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function DailyRegister({
  appointments,
  setAppointments,
  onToast,
  onUpdateBookingStatus,
  currentUser,
  backendLive = false,
  onRefreshBackend,
}: {
  appointments: Appointment[];
  setAppointments: React.Dispatch<React.SetStateAction<Appointment[]>>;
  onToast: (s: string) => void;
  onUpdateBookingStatus?: (ref: string, status: BookingStatus) => void;
  currentUser?: { name: string; role: string; initials: string };
  backendLive?: boolean;
  onRefreshBackend?: () => Promise<void>;
}) {
  const [search, setSearch] = useState("");
  const [attendanceFilter, setAttendanceFilter] = useState("All");
  const [serviceFilter, setServiceFilter] = useState("All");

  const markPresent = async (a: Appointment) => {
    if (backendLive && a.backendId) {
      try {
        await api.markAttendance(a.backendId, "PRESENT");
        if (onRefreshBackend) await onRefreshBackend();
      } catch (err) {
        onToast(err instanceof Error ? err.message : "Failed to mark attendance");
        return;
      }
    }

    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const arrivalTimestamp = `${formatDisplayDate(now.toISOString())}, ${timeStr}`;
    const staffName = currentUser?.name || "Abena Darko";

    setAppointments((prev) =>
      prev.map((x) =>
        x.id === a.id
          ? {
              ...x,
              status: "Present",
              arrivalTime: arrivalTimestamp,
              officer: staffName,
              markedBy: staffName,
            }
          : x,
      ),
    );
    if (onUpdateBookingStatus) {
      onUpdateBookingStatus(a.appId, "Present");
    }
    onToast(`${a.applicant} (${a.service}) marked as Present at ${timeStr} by ${staffName}`);
  };

  const markNoShow = async (a: Appointment) => {
    if (backendLive && a.backendId) {
      try {
        await api.markAttendance(a.backendId, "NO_SHOW");
        if (onRefreshBackend) await onRefreshBackend();
      } catch (err) {
        onToast(err instanceof Error ? err.message : "Failed to mark no-show");
        return;
      }
    }

    const staffName = currentUser?.name || "Abena Darko";
    setAppointments((prev) =>
      prev.map((x) =>
        x.id === a.id
          ? {
              ...x,
              status: "No-show",
              officer: staffName,
            }
          : x,
      ),
    );
    if (onUpdateBookingStatus) {
      onUpdateBookingStatus(a.appId, "No-show");
    }
    onToast(`${a.applicant} marked as No-show`);
  };

  const filtered = appointments.filter((a) => {
    const q = search.toLowerCase();
    const matchSearch =
      a.applicant.toLowerCase().includes(q) ||
      a.id.toLowerCase().includes(q) ||
      a.appId.toLowerCase().includes(q) ||
      (a.phone && a.phone.toLowerCase().includes(q));
    const matchAttendance = attendanceFilter === "All" || a.status === attendanceFilter;
    const matchService = serviceFilter === "All" || a.service === serviceFilter;
    return matchSearch && matchAttendance && matchService;
  });

  const presentCount = appointments.filter((a) => a.status === "Present").length;
  const scheduledCount = appointments.filter((a) => a.status === "Scheduled").length;
  const noShowCount = appointments.filter((a) => a.status === "No-show").length;

  return (
    <div className="page">
      <div className="page-intro">
        <div>
          <h2>Daily appointment register</h2>
          <p>
            Verify and record attendance for scheduled applicants visiting the office today across
            all services.
          </p>
        </div>
        <div className="intro-actions">
          <Button variant="secondary">
            <Printer /> Print
          </Button>
          <Button variant="secondary">
            <Download /> Export CSV
          </Button>
        </div>
      </div>
      <div className="register-summary">
        <div>
          <CalendarCheck />
          <span>
            <b>Wednesday, 25 June 2025</b>
            <small>Accra Central Office</small>
          </span>
        </div>
        <div className="register-stats-pills">
          <div className="reg-pill">
            <span className="reg-pill-num">{appointments.length}</span>
            <span className="reg-pill-lbl">Expected</span>
          </div>
          <div className="reg-pill">
            <span className="reg-pill-num text-green">{presentCount}</span>
            <span className="reg-pill-lbl">Present</span>
          </div>
          <div className="reg-pill">
            <span className="reg-pill-num text-blue">{scheduledCount}</span>
            <span className="reg-pill-lbl">Scheduled</span>
          </div>
          <div className="reg-pill">
            <span className="reg-pill-num text-amber">{noShowCount}</span>
            <span className="reg-pill-lbl">No-show</span>
          </div>
        </div>
        <button className="date-control">
          <Calendar /> Change date <ChevronDown />
        </button>
      </div>
      <div className="card table-card">
        <TableToolbar
          search={search}
          setSearch={setSearch}
          placeholder="Search name, appointment or phone…"
        >
          <label className="filter-chip" style={{ position: "relative" }}>
            <select
              value={serviceFilter}
              onChange={(e) => setServiceFilter(e.target.value)}
              style={{
                border: "none",
                background: "transparent",
                fontSize: "13px",
                outline: "none",
                cursor: "pointer",
                fontWeight: 500,
                color: "inherit",
              }}
            >
              <option value="All">All services</option>
              <option value="New Ghana Card Registration">New Ghana Card Registration</option>
              <option value="Record Update">Record Update</option>
              <option value="Card Replacement">Card Replacement</option>
            </select>
          </label>
          <label className="filter-chip" style={{ position: "relative" }}>
            <select
              value={attendanceFilter}
              onChange={(e) => setAttendanceFilter(e.target.value)}
              style={{
                border: "none",
                background: "transparent",
                fontSize: "13px",
                outline: "none",
                cursor: "pointer",
                fontWeight: 500,
                color: "inherit",
              }}
            >
              <option value="All">All attendance</option>
              <option value="Scheduled">Scheduled</option>
              <option value="Present">Present</option>
              <option value="No-show">No-show</option>
            </select>
          </label>
        </TableToolbar>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Time</th>
                <th>Applicant</th>
                <th>References</th>
                <th>Service</th>
                <th>Phone</th>
                <th>Attendance</th>
                <th>Verification officer</th>
                <th style={{ textAlign: "right", minWidth: "260px" }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((a) => (
                <tr key={a.id}>
                  <td>
                    <b>{a.time}</b>
                    {a.arrivalTime && (
                      <small
                        style={{
                          display: "block",
                          color: "#16a34a",
                          fontSize: "11px",
                          fontWeight: 600,
                        }}
                      >
                        ✓ {a.arrivalTime.split(",")[1] || a.arrivalTime}
                      </small>
                    )}
                  </td>
                  <td>
                    <b>{a.applicant}</b>
                    {a.service === "New Ghana Card Registration" && (
                      <small style={{ display: "block", color: "#2563eb", fontWeight: 600 }}>
                        First-time Registration
                      </small>
                    )}
                  </td>
                  <td>
                    <b className="normal">{a.id}</b>
                    <small>{a.appId}</small>
                  </td>
                  <td>
                    <span
                      style={{
                        fontWeight: 600,
                        color:
                          a.service === "New Ghana Card Registration"
                            ? "#2563eb"
                            : a.service === "Record Update"
                              ? "#0d9488"
                              : "#7c3aed",
                      }}
                    >
                      {a.service}
                    </span>
                  </td>
                  <td>{a.phone || "+233 24 318 5072"}</td>
                  <td>
                    <Status>{a.status}</Status>
                    {a.arrivalTime && (
                      <small
                        style={{
                          display: "block",
                          color: "var(--muted)",
                          fontSize: "11px",
                          marginTop: "3px",
                        }}
                      >
                        Arrived: {a.arrivalTime}
                      </small>
                    )}
                  </td>
                  <td>
                    <div style={{ display: "flex", flexDirection: "column" }}>
                      <b>{a.markedBy || a.officer}</b>
                      {a.markedBy && (
                        <small style={{ color: "var(--muted)", fontSize: "11px" }}>
                          Recorded attendance
                        </small>
                      )}
                    </div>
                  </td>
                  <td style={{ minWidth: "260px", whiteSpace: "nowrap" }}>
                    {a.status === "Scheduled" ? (
                      <div
                        className="row-actions attendance"
                        style={{
                          display: "inline-flex",
                          gap: "8px",
                          alignItems: "center",
                          justifyContent: "flex-end",
                          whiteSpace: "nowrap",
                        }}
                      >
                        <button
                          type="button"
                          className="btn-pill-present"
                          onClick={() => markPresent(a)}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                            padding: "6px 14px",
                            backgroundColor: "#16a34a",
                            color: "#ffffff",
                            border: "1px solid #15803d",
                            borderRadius: "9999px",
                            fontSize: "12px",
                            fontWeight: 600,
                            cursor: "pointer",
                            whiteSpace: "nowrap",
                            width: "auto",
                            minWidth: "fit-content",
                            height: "32px",
                            flexShrink: 0,
                            boxShadow: "0 1px 2px rgba(0,0,0,0.06)",
                            transition: "all 0.15s ease",
                          }}
                        >
                          <Check size={14} strokeWidth={2.5} /> Mark as Present
                        </button>
                        <button
                          type="button"
                          className="btn-pill-noshow"
                          onClick={() => markNoShow(a)}
                          title="Mark as No-show"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "5px",
                            padding: "6px 14px",
                            backgroundColor: "#fffbeb",
                            color: "#b45309",
                            border: "1px solid #fde68a",
                            borderRadius: "9999px",
                            fontSize: "12px",
                            fontWeight: 600,
                            cursor: "pointer",
                            whiteSpace: "nowrap",
                            width: "auto",
                            minWidth: "fit-content",
                            height: "32px",
                            flexShrink: 0,
                            boxShadow: "0 1px 2px rgba(0,0,0,0.04)",
                            transition: "all 0.15s ease",
                          }}
                        >
                          <XCircle size={14} /> No-show
                        </button>
                      </div>
                    ) : a.status === "Present" ? (
                      <div style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                        <Status>Present</Status>
                      </div>
                    ) : a.status === "No-show" ? (
                      <Status>No-show</Status>
                    ) : (
                      <Status>{a.status}</Status>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function ReportsPage({
  bookings,
  appointments,
  onToast,
  backendLive = false,
}: {
  bookings: Booking[];
  appointments: Appointment[];
  onToast: (s: string) => void;
  backendLive?: boolean;
}) {
  const total = bookings.length;
  const attended = bookings.filter((b) => b.status === "Present").length;
  const scheduled = bookings.filter((b) => b.status === "Scheduled").length;
  const noShow = bookings.filter((b) => b.status === "No-show").length;
  const rescheduled = bookings.filter((b) => b.status === "Rescheduled").length;
  const attendanceRate = total > 0 ? ((attended / total) * 100).toFixed(1) : "0.0";

  const newCardBookings = bookings.filter((b) => b.service === "New Ghana Card Registration");
  const updateBookings = bookings.filter((b) => b.service === "Record Update");
  const repBookings = bookings.filter((b) => b.service === "Card Replacement");

  const calcRate = (arr: Booking[]) => {
    if (!arr.length) return "0.0%";
    const att = arr.filter((b) => b.status === "Present").length;
    return `${((att / arr.length) * 100).toFixed(1)}%`;
  };

  const handleExport = async () => {
    if (backendLive) {
      try {
        const csvText = await api.exportReportCsv();
        const blob = new Blob([csvText], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `NIA_Operations_Report_${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        onToast("Report exported from backend successfully as CSV");
        return;
      } catch {
        // Fall through to client export if server export fails
      }
    }
    const csvContent =
      "data:text/csv;charset=utf-8," +
      ["Reference,Applicant,Phone,Service,Date,Status,Officer"]
        .concat(
          bookings.map(
            (b) =>
              `"${b.id}","${b.applicantName}","${b.phone || ""}","${b.service}","${b.appointmentDate}","${b.status}","${b.officer}"`,
          ),
        )
        .join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `NIA_Operations_Report_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    onToast("Report exported successfully as CSV");
  };

  return (
    <div className="page">
      <div className="page-intro">
        <div>
          <h2>Reports & analytics</h2>
          <p>Operational performance and service delivery insights.</p>
        </div>
        <div className="intro-actions">
          <button className="date-control">
            <Calendar size={15} /> 01 Jun – 25 Jun 2025
          </button>
          <Button variant="secondary" onClick={handleExport}>
            <Download size={15} /> Export report
          </Button>
        </div>
      </div>
      <div className="report-metrics-grid">
        {[
          ["Total bookings", total.toLocaleString(), `${total} registered`, CalendarPlus],
          ["Attendance rate", `${attendanceRate}%`, `${attended} present`, CheckCircle2],
          ["Scheduled active", String(scheduled), "Awaiting intake", CalendarCheck],
          ["No-shows", String(noShow), "Missed appointment", Activity],
        ].map(([title, val, note, Icon]: any) => (
          <div className="metric-card-clean" key={title}>
            <div className="metric-top-row">
              <div className="metric-icon-wrap">
                <Icon size={18} />
              </div>
              <span className="metric-label-clean">{title}</span>
            </div>
            <div>
              <div className="metric-reading-row">
                <span className="metric-number-bold">{val}</span>
              </div>
              <p className="metric-subtext-clean">{note}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="reports-grid">
        <section className="card chart-card">
          <CardHead title="Appointments by month" subtitle="Monthly trend across all 3 services" />
          <div className="line-chart">
            <div className="grid-lines">
              <i />
              <i />
              <i />
              <i />
            </div>
            <svg viewBox="0 0 700 200" preserveAspectRatio="none">
              <polyline
                points="0,170 115,140 230,150 350,95 465,105 580,55 700,35"
                fill="none"
                stroke="#2367d1"
                strokeWidth="4"
              />
              <polyline
                points="0,190 115,175 230,165 350,150 465,140 580,110 700,95"
                fill="none"
                stroke="#8fb7ef"
                strokeWidth="4"
              />
            </svg>
            <div className="axis">
              {["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul"].map((x) => (
                <span key={x}>{x}</span>
              ))}
            </div>
          </div>
        </section>
        <section className="card">
          <CardHead title="Appointment outcomes" subtitle="Live statistics from current records" />
          <div className="outcome-list">
            {[
              ["Present & Attended", String(attended), `${total ? Math.round((attended / total) * 100) : 0}%`],
              ["Scheduled", String(scheduled), `${total ? Math.round((scheduled / total) * 100) : 0}%`],
              ["Rescheduled", String(rescheduled), `${total ? Math.round((rescheduled / total) * 100) : 0}%`],
              ["No-show", String(noShow), `${total ? Math.round((noShow / total) * 100) : 0}%`],
            ].map((x, i) => (
              <div key={x[0]}>
                <p>
                  <span>{x[0]}</span>
                  <b>
                    {x[1]} <small>{x[2]}</small>
                  </b>
                </p>
                <i>
                  <em
                    style={{
                      width: x[2],
                      background: ["#1b7f5b", "#2367d1", "#e09a24", "#cf4b4b"][i],
                    }}
                  />
                </i>
              </div>
            ))}
          </div>
        </section>

        {/* Service Category Distribution Breakdown */}
        <section className="card" style={{ gridColumn: "1 / -1" }}>
          <CardHead
            title="Service category distribution & attendance"
            subtitle="Current live records across all 3 services"
          />
          <div className="outcome-list">
            {[
              [
                "New Ghana Card Registration (Assigned Day)",
                `${newCardBookings.length} bookings • ${calcRate(newCardBookings)} attendance`,
                total ? `${Math.round((newCardBookings.length / total) * 100)}%` : "0%",
              ],
              [
                "Record Update (Estimated Day)",
                `${updateBookings.length} bookings • ${calcRate(updateBookings)} attendance`,
                total ? `${Math.round((updateBookings.length / total) * 100)}%` : "0%",
              ],
              [
                "Card Replacement (Estimated Day)",
                `${repBookings.length} bookings • ${calcRate(repBookings)} attendance`,
                total ? `${Math.round((repBookings.length / total) * 100)}%` : "0%",
              ],
            ].map((x, i) => (
              <div key={x[0]}>
                <p>
                  <span>{x[0]}</span>
                  <b>
                    {x[1]} <small>{x[2]}</small>
                  </b>
                </p>
                <i>
                  <em
                    style={{
                      width: x[2],
                      background: ["#354ae9", "#10b981", "#f59e0b"][i],
                    }}
                  />
                </i>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

const initialStaff = [
  ["Daniel Owusu", "STF-0018", "daniel.owusu@nia.gov.gh", "Approval Officer", "Active"],
  ["Esi Addo", "STF-0024", "esi.addo@nia.gov.gh", "Registration Officer", "Active"],
  ["Linda Tetteh", "STF-0031", "linda.tetteh@nia.gov.gh", "Reception Officer", "Active"],
  ["Michael Quaye", "STF-0038", "michael.quaye@nia.gov.gh", "Appointment Officer", "Inactive"],
];

type StaffRow = {
  backendId?: string;
  name: string;
  staffId: string;
  email: string;
  role: string;
  status: "Active" | "Inactive";
  createdAt: string;
};

function StaffPage({
  onToast,
  backendLive = false,
}: {
  onToast: (s: string) => void;
  backendLive?: boolean;
}) {
  const [staffList, setStaffList] = useState<StaffRow[]>(() =>
    initialStaff.map((s) => ({
      name: s[0],
      staffId: s[1],
      email: s[2],
      role: s[3],
      status: s[4] as "Active" | "Inactive",
      createdAt: "12 Jan 2025",
    })),
  );
  const [search, setSearch] = useState("");
  const [add, setAdd] = useState(false);
  const [newStaffName, setNewStaffName] = useState("");
  const [newStaffId, setNewStaffId] = useState("");
  const [newStaffEmail, setNewStaffEmail] = useState("");
  const [newStaffPassword, setNewStaffPassword] = useState("StaffPass123!");
  const [newStaffRole, setNewStaffRole] = useState("Registration Officer");

  useEffect(() => {
    if (!backendLive) return;
    let cancelled = false;
    api
      .listStaff()
      .then((rows) => {
        if (!cancelled) {
          setStaffList(
            rows.map((u) => ({
              backendId: u.id,
              name: u.fullName,
              staffId: u.staffId || "—",
              email: u.email,
              role: u.roles?.[0] ? formatRoleLabel(u.roles[0]) : "Staff",
              status: u.isActive ? "Active" : "Inactive",
              createdAt: formatDisplayDate(u.createdAt),
            })),
          );
        }
      })
      .catch(() => {
        // Non-admin staff users keep fallback view without crashing
      });
    return () => {
      cancelled = true;
    };
  }, [backendLive]);

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStaffName.trim()) return;
    const generatedId = newStaffId.trim() || `STF-00${staffList.length + 40}`;
    const generatedEmail =
      newStaffEmail.trim() ||
      `${newStaffName.trim().toLowerCase().replace(/\s+/g, ".")}@nia.gov.gh`;

    if (backendLive) {
      try {
        const created = await api.createStaff({
          fullName: newStaffName.trim(),
          staffId: generatedId,
          email: generatedEmail,
          password: newStaffPassword || "StaffPass123!",
          role: toBackendRole(newStaffRole),
        });
        setStaffList((prev) => [
          {
            backendId: created.id,
            name: created.fullName,
            staffId: created.staffId || generatedId,
            email: created.email,
            role: created.roles?.[0] ? formatRoleLabel(created.roles[0]) : newStaffRole,
            status: created.isActive ? "Active" : "Inactive",
            createdAt: formatDisplayDate(created.createdAt),
          },
          ...prev,
        ]);
        setNewStaffName("");
        setNewStaffId("");
        setNewStaffEmail("");
        setAdd(false);
        onToast(`Staff account created for ${created.fullName} (${newStaffRole})`);
      } catch (err) {
        onToast(err instanceof Error ? err.message : "Failed to create staff account");
      }
      return;
    }

    setStaffList((prev) => [
      ...prev,
      {
        name: newStaffName.trim(),
        staffId: generatedId,
        email: generatedEmail,
        role: newStaffRole,
        status: "Active",
        createdAt: "12 Jan 2025",
      },
    ]);
    setNewStaffName("");
    setNewStaffId("");
    setNewStaffEmail("");
    setAdd(false);
    onToast(`Staff account created for ${newStaffName.trim()} (${newStaffRole})`);
  };

  const toggleStaffStatus = async (row: StaffRow) => {
    const nextActive = row.status !== "Active";
    if (backendLive && row.backendId) {
      try {
        await api.updateStaffStatus(row.backendId, nextActive);
      } catch (err) {
        onToast(err instanceof Error ? err.message : "Failed to update staff status");
        return;
      }
    }
    setStaffList((prev) =>
      prev.map((s) =>
        s.staffId === row.staffId ? { ...s, status: nextActive ? "Active" : "Inactive" } : s,
      ),
    );
    onToast("Staff account status updated");
  };

  const filteredStaff = staffList.filter((s) => {
    const q = search.toLowerCase();
    return (
      s.name.toLowerCase().includes(q) ||
      s.staffId.toLowerCase().includes(q) ||
      s.email.toLowerCase().includes(q) ||
      s.role.toLowerCase().includes(q)
    );
  });

  return (
    <div className="page">
      <div className="page-intro">
        <div>
          <h2>Staff management</h2>
          <p>Manage staff access, roles and account status.</p>
        </div>
        <Button onClick={() => setAdd(true)}>
          <Plus size={16} /> Add staff member
        </Button>
      </div>
      <div className="card table-card">
        <TableToolbar search={search} setSearch={setSearch} placeholder="Search staff by name, ID or role…" />
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Staff member</th>
                <th>Staff ID</th>
                <th>Email</th>
                <th>Assigned role</th>
                <th>Status</th>
                <th>Date created</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredStaff.map((s) => (
                <tr key={s.backendId || s.staffId}>
                  <td>
                    <div className="table-person">
                      <div className="initial">
                        {s.name
                          .split(" ")
                          .filter(Boolean)
                          .slice(0, 2)
                          .map((x) => x[0])
                          .join("")}
                      </div>
                      <b>{s.name}</b>
                    </div>
                  </td>
                  <td style={{ fontFamily: "monospace" }}>{s.staffId}</td>
                  <td>{s.email}</td>
                  <td>
                    <span className="role-label">{s.role}</span>
                  </td>
                  <td>
                    <button
                      onClick={() => toggleStaffStatus(s)}
                      style={{ background: "transparent", border: "none", padding: 0, cursor: "pointer" }}
                      title="Click to toggle status"
                    >
                      <Status>{s.status}</Status>
                    </button>
                  </td>
                  <td>{s.createdAt}</td>
                  <td>
                    <Button
                      variant="ghost"
                      onClick={() => toggleStaffStatus(s)}
                      style={{ fontSize: "12px", height: "30px", padding: "0 8px" }}
                    >
                      {s.status === "Active" ? "Deactivate" : "Activate"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {add && (
        <Modal
          title="Add staff member"
          subtitle="Create an authorized internal staff account."
          onClose={() => setAdd(false)}
        >
          <form onSubmit={handleAddStaff}>
            <div className="modal-body form-grid">
              <label>
                Full name
                <input
                  required
                  value={newStaffName}
                  onChange={(e) => setNewStaffName(e.target.value)}
                  placeholder="e.g. Samuel Osei"
                  autoFocus
                />
              </label>
              <label>
                Staff ID
                <input
                  value={newStaffId}
                  onChange={(e) => setNewStaffId(e.target.value)}
                  placeholder="e.g. STF-0050 (Optional)"
                />
              </label>
              <label className="full">
                NIA email address
                <input
                  type="email"
                  value={newStaffEmail}
                  onChange={(e) => setNewStaffEmail(e.target.value)}
                  placeholder="e.g. samuel.osei@nia.gov.gh"
                />
              </label>
              <label>
                Assigned role
                <select
                  value={newStaffRole}
                  onChange={(e) => setNewStaffRole(e.target.value)}
                >
                  {[
                    "Office Administrator",
                    "Registration Officer",
                    "Approval Officer",
                    "Appointment Officer",
                    "Reception Officer",
                  ].map((x) => (
                    <option key={x} value={x}>{x}</option>
                  ))}
                </select>
              </label>
              <label>
                Temporary password
                <input
                  type="password"
                  value={newStaffPassword}
                  onChange={(e) => setNewStaffPassword(e.target.value)}
                  minLength={8}
                  required={backendLive}
                />
              </label>
            </div>
            <div className="modal-foot">
              <Button variant="ghost" type="button" onClick={() => setAdd(false)}>
                Cancel
              </Button>
              <Button type="submit">
                Create staff account
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

function AuditPage({
  auditLogs,
  onToast,
}: {
  auditLogs: { timestamp: string; staff: string; action: string; record: string; category: string }[];
  onToast: (s: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");

  const handleExport = () => {
    const csvContent =
      "data:text/csv;charset=utf-8," +
      ["Timestamp,Staff,Action,Record,Category"]
        .concat(
          auditLogs.map(
            (r) => `"${r.timestamp}","${r.staff}","${r.action}","${r.record}","${r.category}"`,
          ),
        )
        .join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `NIA_Audit_Logs_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    onToast("Audit logs exported successfully as CSV");
  };

  const filteredLogs = auditLogs.filter((r) => {
    const q = search.toLowerCase();
    const matchSearch =
      r.staff.toLowerCase().includes(q) ||
      r.action.toLowerCase().includes(q) ||
      r.record.toLowerCase().includes(q) ||
      r.category.toLowerCase().includes(q);
    const matchCat = categoryFilter === "All" || r.category === categoryFilter;
    return matchSearch && matchCat;
  });

  return (
    <div className="page">
      <div className="page-intro">
        <div>
          <h2>Audit logs</h2>
          <p>Immutable historical record of important system activity.</p>
        </div>
        <Button variant="secondary" onClick={handleExport}>
          <Download size={15} /> Export logs
        </Button>
      </div>
      <div className="card table-card">
        <TableToolbar search={search} setSearch={setSearch} placeholder="Search action, staff or record…">
          <label className="filter-chip" style={{ position: "relative" }}>
            <Calendar size={14} /> 25 Jun 2025
          </label>
          <label className="filter-chip" style={{ position: "relative" }}>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              style={{
                border: "none",
                background: "transparent",
                fontSize: "13px",
                outline: "none",
                cursor: "pointer",
                fontWeight: 500,
                color: "inherit",
              }}
            >
              <option value="All">All categories</option>
              <option value="Booking">Booking</option>
              <option value="Attendance">Attendance</option>
              <option value="Security">Security</option>
              <option value="Staff">Staff</option>
              <option value="Settings">Settings</option>
            </select>
          </label>
        </TableToolbar>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Date & time</th>
                <th>Staff member</th>
                <th>Action performed</th>
                <th>Affected record</th>
                <th>Category</th>
                <th>Description</th>
              </tr>
            </thead>
            <tbody>
              {filteredLogs.map((r, i) => (
                <tr key={i}>
                  <td>{r.timestamp}</td>
                  <td>
                    <b>{r.staff}</b>
                  </td>
                  <td>{r.action}</td>
                  <td>
                    <button className="table-link">{r.record}</button>
                  </td>
                  <td>
                    <span className="role-label">{r.category}</span>
                  </td>
                  <td>Record logged from Accra Central office</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function SettingsPage({
  onToast,
  userProfile,
  setUserProfile,
  backendLive = false,
  offices = [],
}: {
  onToast: (s: string) => void;
  userProfile: { name: string; role: string; initials: string };
  setUserProfile: React.Dispatch<React.SetStateAction<{ name: string; role: string; initials: string }>>;
  backendLive?: boolean;
  offices?: BackendOffice[];
}) {
  const [section, setSection] = useState("Office settings");
  const [activeOfficeId, setActiveOfficeId] = useState<string | null>(offices[0]?.id || null);
  const [officeSettings, setOfficeSettings] = useState({
    name: "NIA Accra Central Office",
    location: "Independence Avenue, Accra",
    phone: "+233 30 299 9306",
    email: "accra.central@nia.gov.gh",
  });
  const [appointmentSettings, setAppointmentSettings] = useState({
    openTime: "08:00",
    closeTime: "16:00",
    duration: "60 minutes",
    capacity: "10",
  });

  useEffect(() => {
    if (!backendLive) return;
    let cancelled = false;
    api
      .getSettings()
      .then(({ offices: loadedOffices }) => {
        if (!cancelled && loadedOffices.length > 0) {
          const primary = loadedOffices[0];
          setActiveOfficeId(primary.id);
          setOfficeSettings({
            name: primary.name,
            location: primary.location,
            phone: primary.phone || "",
            email: primary.email || "",
          });
          setAppointmentSettings((prev) => ({
            ...prev,
            openTime: primary.openTime || prev.openTime,
            closeTime: primary.closeTime || prev.closeTime,
            duration: `${primary.slotDurationMin || 60} minutes`,
          }));
        }
      })
      .catch(() => {
        // Non-admin staff users keep existing view
      });
    return () => {
      cancelled = true;
    };
  }, [backendLive]);

  const [togglesState, setTogglesState] = useState<Record<string, boolean>>({
    "Appointment confirmation notifications": true,
    "48-hour appointment reminders": true,
    "Cancellation notifications": true,
    "Enforce strong password policy": false,
    "Automatically end inactive sessions": false,
  });

  const sections = [
    ["Office settings", Settings],
    ["Appointment settings", Clock3],
    ["Service settings", FileCheck2],
    ["Notification settings", Bell],
    ["User & security", LockKeyhole],
  ];

  const handleSave = async () => {
    if (backendLive && activeOfficeId) {
      try {
        await api.updateOfficeSettings({
          officeId: activeOfficeId,
          name: officeSettings.name,
          location: officeSettings.location,
          phone: officeSettings.phone || undefined,
          email: officeSettings.email || undefined,
          openTime: appointmentSettings.openTime,
          closeTime: appointmentSettings.closeTime,
          slotDurationMin: parseInt(appointmentSettings.duration, 10) || 60,
        });
        onToast("System settings saved to database");
        return;
      } catch (err) {
        onToast(err instanceof Error ? err.message : "Failed to save settings");
        return;
      }
    }
    onToast("System settings successfully saved");
  };

  return (
    <div className="page">
      <div className="page-intro">
        <div>
          <h2>System settings</h2>
          <p>Configure office operations, services and security.</p>
        </div>
        <Button onClick={handleSave}>
          <Check size={16} /> Save changes
        </Button>
      </div>
      <div className="settings-layout">
        <aside className="settings-nav">
          {sections.map(([s, I]: any) => (
            <button className={section === s ? "active" : ""} key={s} onClick={() => setSection(s)}>
              <I size={16} />
              {s}
              <ChevronRight size={14} />
            </button>
          ))}
        </aside>
        <section className="card settings-form">
          <div className="settings-head">
            <h3>{section}</h3>
            <p>Manage configuration for {section.toLowerCase()}.</p>
          </div>
          {section === "Office settings" ? (
            <div className="form-grid settings-fields">
              <label className="full">
                Office name
                <input
                  value={officeSettings.name}
                  onChange={(e) => setOfficeSettings((p) => ({ ...p, name: e.target.value }))}
                />
              </label>
              <label className="full">
                Office location
                <input
                  value={officeSettings.location}
                  onChange={(e) => setOfficeSettings((p) => ({ ...p, location: e.target.value }))}
                />
              </label>
              <label>
                Contact phone
                <input
                  value={officeSettings.phone}
                  onChange={(e) => setOfficeSettings((p) => ({ ...p, phone: e.target.value }))}
                />
              </label>
              <label>
                Contact email
                <input
                  type="email"
                  value={officeSettings.email}
                  onChange={(e) => setOfficeSettings((p) => ({ ...p, email: e.target.value }))}
                />
              </label>
            </div>
          ) : section === "Appointment settings" ? (
            <div className="form-grid settings-fields">
              <label>
                Opening time
                <input
                  type="time"
                  value={appointmentSettings.openTime}
                  onChange={(e) => setAppointmentSettings((p) => ({ ...p, openTime: e.target.value }))}
                />
              </label>
              <label>
                Closing time
                <input
                  type="time"
                  value={appointmentSettings.closeTime}
                  onChange={(e) => setAppointmentSettings((p) => ({ ...p, closeTime: e.target.value }))}
                />
              </label>
              <label>
                Appointment duration
                <select
                  value={appointmentSettings.duration}
                  onChange={(e) => setAppointmentSettings((p) => ({ ...p, duration: e.target.value }))}
                >
                  <option value="60 minutes">60 minutes</option>
                  <option value="30 minutes">30 minutes</option>
                </select>
              </label>
              <label>
                Capacity per slot
                <input
                  type="number"
                  value={appointmentSettings.capacity}
                  onChange={(e) => setAppointmentSettings((p) => ({ ...p, capacity: e.target.value }))}
                />
              </label>
              <div className="full setting-block">
                <b>Working days</b>
                <div>
                  {["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"].map((d) => (
                    <label className="check" key={d}>
                      <input type="checkbox" defaultChecked />
                      {d}
                    </label>
                  ))}
                </div>
              </div>
            </div>
          ) : section === "Service settings" ? (
            <div className="service-settings">
              <div>
                <span className="service-icon">
                  <Edit3 size={16} />
                </span>
                <p>
                  <b>Record Update</b>
                  <small>Estimated processing: 30 days</small>
                </p>
                <Status>Active</Status>
              </div>
              <div>
                <span className="service-icon">
                  <FileCheck2 size={16} />
                </span>
                <p>
                  <b>Card Replacement</b>
                  <small>Estimated processing: 7 days</small>
                </p>
                <Status>Active</Status>
              </div>
              <div>
                <span className="service-icon">
                  <UserPlus size={16} />
                </span>
                <p>
                  <b>New Ghana Card Registration</b>
                  <small>Official Assigned Day</small>
                </p>
                <Status>Active</Status>
              </div>
            </div>
          ) : (
            <div className="toggles">
              {[
                "Appointment confirmation notifications",
                "48-hour appointment reminders",
                "Cancellation notifications",
                "Enforce strong password policy",
                "Automatically end inactive sessions",
              ].map((x) => {
                const isOn = !!togglesState[x];
                return (
                  <div key={x}>
                    <span>
                      <b>{x}</b>
                      <small>Recommended for secure office operations</small>
                    </span>
                    <button
                      type="button"
                      className={isOn ? "on" : ""}
                      onClick={() => setTogglesState((prev) => ({ ...prev, [x]: !prev[x] }))}
                    >
                      <i />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function Pagination({ count }: { count: number }) {
  return (
    <div className="pagination">
      <span>
        Showing 1–{count} of {count} records
      </span>
      <div>
        <button disabled>
          <ChevronLeft />
        </button>
        <button className="active">1</button>
        <button>2</button>
        <button>3</button>
        <button>
          <ChevronRight />
        </button>
      </div>
    </div>
  );
}
function Empty({ title, text }: { title: string; text: string }) {
  return (
    <div className="empty">
      <ClipboardList />
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  );
}

const initialAuditLogs = [
  {
    timestamp: "25 Jun 2025, 09:42",
    staff: "Abena Darko",
    action: "Appointment booked (Assigned Day)",
    record: "NCB-2025-0105",
    category: "Booking",
  },
  {
    timestamp: "25 Jun 2025, 09:28",
    staff: "Abena Darko",
    action: "Marked as Present",
    record: "APT-250625-033",
    category: "Attendance",
  },
  {
    timestamp: "25 Jun 2025, 09:14",
    staff: "Abena Darko",
    action: "Marked as Present",
    record: "APT-250625-036",
    category: "Attendance",
  },
  {
    timestamp: "25 Jun 2025, 08:57",
    staff: "Daniel Owusu",
    action: "Appointment rescheduled (Estimated Day)",
    record: "BKG-2025-0204",
    category: "Booking",
  },
  {
    timestamp: "25 Jun 2025, 08:32",
    staff: "Abena Darko",
    action: "Staff login",
    record: "STF-0042",
    category: "Security",
  },
];

export default function App() {
  const [loggedIn, setLoggedIn] = useState(true);
  const [backendLive, setBackendLive] = useState(false);
  const [offices, setOffices] = useState<BackendOffice[]>([]);
  const [categories, setCategories] = useState<BackendCategory[]>([]);
  const [page, setPage] = useState<Page>("Dashboard");
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [showIntro, setShowIntro] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [userProfile, setUserProfile] = useState(() => {
    const stored = getStoredUser();
    if (stored) {
      const role = stored.roles?.[0] ? formatRoleLabel(stored.roles[0]) : "Staff Member";
      const initials =
        stored.fullName
          .split(" ")
          .filter(Boolean)
          .slice(0, 2)
          .map((p) => p[0].toUpperCase())
          .join("") || "ST";
      return { name: stored.fullName, role, initials };
    }
    return {
      name: "Abena Darko",
      role: "Office Administrator",
      initials: "AD",
    };
  });
  const [appointments, setAppointments] = useState(initialAppointments);
  const [bookings, setBookings] = useState<Booking[]>(initialBookings);
  const [auditLogs, setAuditLogs] = useState(initialAuditLogs);
  const [toast, setToast] = useState("");
  const notify = (message: string) => {
    setToast(message);
    setTimeout(() => setToast(""), 3500);
  };

  const syncFromBackend = useCallback(async () => {
    if (!getStoredToken()) return false;
    try {
      const [loadedOffices, loadedCategories, loadedAppointments, me] = await Promise.all([
        api.getOffices(),
        api.getCategories(),
        api.listAppointments({ limit: 100 }),
        api.getMe(),
      ]);
      setOffices(loadedOffices);
      setCategories(loadedCategories);

      const mapped = loadedAppointments.map(mapBackendAppointmentToRecords);
      setBookings(mapped.map((m) => m.booking));
      setAppointments(mapped.map((m) => m.appointment));

      const primaryRole = me.roles?.[0] ? formatRoleLabel(me.roles[0]) : "Staff Member";
      const initials =
        me.fullName
          .split(" ")
          .filter(Boolean)
          .slice(0, 2)
          .map((p) => p[0].toUpperCase())
          .join("") || "ST";
      setUserProfile({ name: me.fullName, role: primaryRole, initials });

      try {
        const logs = await api.getAuditLogs();
        setAuditLogs(
          logs.map((l) => ({
            timestamp: formatDisplayDateTime(l.createdAt),
            staff: l.actor?.fullName || "System",
            action: l.action,
            record: l.entityId,
            category: l.category,
          })),
        );
      } catch {
        // Non-admin staff may not have audit-log access
      }

      setBackendLive(true);
      return true;
    } catch {
      setBackendLive(false);
      return false;
    }
  }, []);

  useEffect(() => {
    if (getStoredToken()) {
      syncFromBackend();
    }
  }, [syncFromBackend]);

  const handleLogout = async () => {
    await api.logout().catch(() => {});
    setBackendLive(false);
    setLoggedIn(false);
  };

  const updateBookingAttendance = (ref: string, status: BookingStatus) => {
    setBookings((prev) => prev.map((b) => (b.id === ref ? { ...b, status } : b)));
    setAuditLogs((prev) => [
      {
        timestamp:
          formatDisplayDate(new Date().toISOString()) +
          ", " +
          new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        staff: userProfile.name,
        action: `Marked as ${status}`,
        record: ref,
        category: "Attendance",
      },
      ...prev,
    ]);
  };
  const [globalSearch, setGlobalSearch] = useState("");

  const content = useMemo(() => {
    if (page === "Dashboard")
      return <Dashboard setPage={setPage} bookings={bookings} appointments={appointments} />;
    if (page === "New Card Registration")
      return (
        <AppointmentBookingsPage
          bookings={bookings}
          setBookings={setBookings}
          appointments={appointments}
          setAppointments={setAppointments}
          onToast={notify}
          fixedService="New Ghana Card Registration"
          currentUser={userProfile}
          externalSearch={globalSearch}
          backendLive={backendLive}
          offices={offices}
          categories={categories}
          onRefreshBackend={async () => {
            await syncFromBackend();
          }}
        />
      );
    if (page === "Appointment Bookings")
      return (
        <AppointmentBookingsPage
          bookings={bookings}
          setBookings={setBookings}
          appointments={appointments}
          setAppointments={setAppointments}
          onToast={notify}
          currentUser={userProfile}
          externalSearch={globalSearch}
          backendLive={backendLive}
          offices={offices}
          categories={categories}
          onRefreshBackend={async () => {
            await syncFromBackend();
          }}
        />
      );
    if (page === "Appointment Calendar")
      return <CalendarPage appointments={appointments} onToast={notify} />;
    if (page === "Daily Register")
      return (
        <DailyRegister
          appointments={appointments}
          setAppointments={setAppointments}
          onToast={notify}
          onUpdateBookingStatus={updateBookingAttendance}
          currentUser={userProfile}
          backendLive={backendLive}
          onRefreshBackend={async () => {
            await syncFromBackend();
          }}
        />
      );
    if (page === "Reports & Analytics")
      return (
        <ReportsPage
          bookings={bookings}
          appointments={appointments}
          onToast={notify}
          backendLive={backendLive}
        />
      );
    if (page === "Staff Management")
      return <StaffPage onToast={notify} backendLive={backendLive} />;
    if (page === "Audit Logs") return <AuditPage auditLogs={auditLogs} onToast={notify} />;
    return (
      <SettingsPage
        onToast={notify}
        userProfile={userProfile}
        setUserProfile={setUserProfile}
        backendLive={backendLive}
        offices={offices}
      />
    );
  }, [
    page,
    appointments,
    bookings,
    userProfile,
    auditLogs,
    globalSearch,
    backendLive,
    offices,
    categories,
    syncFromBackend,
  ]);

  if (!loggedIn) {
    return (
      <Login
        onLogin={async (mode, user) => {
          if (user) setUserProfile(user);
          setLoggedIn(true);
          if (mode === "live") {
            const ok = await syncFromBackend();
            if (ok) notify("Signed in and connected to NIA backend API");
          } else {
            setBackendLive(false);
            notify("Backend server unavailable — running in offline preview mode");
          }
        }}
      />
    );
  }

  const todayCount = appointments.filter((a) => a.date.includes("25 Jun")).length;

  return (
    <div className={`app-shell${darkMode ? " dark" : ""}`}>
      {showIntro && <IntroSplash onFinish={() => setShowIntro(false)} />}
      <Sidebar
        page={page}
        setPage={setPage}
        collapsed={collapsed}
        setCollapsed={setCollapsed}
        open={mobileOpen}
        setOpen={setMobileOpen}
        onLogout={handleLogout}
        userProfile={userProfile}
      />
      <div className={`main-shell ${collapsed ? "wide" : ""}`}>
        <Topbar
          page={page}
          setOpen={setMobileOpen}
          onLogout={handleLogout}
          userProfile={userProfile}
          setUserProfile={setUserProfile}
          darkMode={darkMode}
          setDarkMode={setDarkMode}
          globalSearch={globalSearch}
          setGlobalSearch={setGlobalSearch}
          setPage={setPage}
          notificationsCount={todayCount}
        />
        <main>{content}</main>
      </div>
      {toast && (
        <div className="toast">
          <CheckCircle2 size={18} />
          <span>
            <b>Success</b>
            {toast}
          </span>
          <button type="button" onClick={() => setToast("")} aria-label="Close notification">
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
