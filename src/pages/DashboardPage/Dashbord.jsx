import { useEffect, useRef, useState } from "react";
import {
  CalendarDays,
  ChevronDown,
  CircleCheckBig,
  ContactRound,
  Eye,
  EyeOff,
  History,
  House,
  KeyRound,
  LoaderCircle,
  LogOut,
  Menu,
  ScanLine,
  School,
  Trophy,
  User,
  UserRound,
  UsersRound,
  X,
} from "lucide-react";
import useDashboardData from "./useDashboardData.js";
import Attendance from "../AttendancePage/Attendance.jsx";
import AttendanceHistory from "../AttendanceHistoryPage/AttendanceHistory.jsx";
import Students from "../StudentsPage/Students.jsx";
import Teachers from "../TeachersPage/Teachers.jsx";
import Classes from "../ClassesPage/Classes.jsx";
import Extracurricular from "../ExtracurricularPage/Extracurricular.jsx";
import Schedules from "../SchedulesPage/Schedules.jsx";
import Profile from "../ProfilePage/Profile.jsx";
import DashboardInsights from "./DashboardInsights.jsx";
import { createDashboardData, getProfileView } from "./dashboardData.js";
import { canManageSchoolData, canOpenDashboardView } from "../../services/access.js";
import { changePassword, getChangePasswordError } from "../../services/auth.js";
import PageLoader, { TopProgressBar } from "../../components/PageLoader.jsx";
import { Avatar, DialogHeader, RequestError } from "../../components/ui.jsx";

// Jeda singkat saat pindah menu agar perpindahan terasa, tanpa membuat pengguna menunggu.
const PAGE_TRANSITION_MS = 280;

function prefersReducedMotion() {
  return typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// Nama halaman untuk teks "Memuat …" dan judul di bar atas desktop.
const viewLabels = {
  dashboard: "Dashboard", attendance: "Absensi", "attendance-history": "Riwayat Absensi",
  data_siswa: "Data Siswa", data_guru: "Data Guru", classes: "Data Kelas",
  extracurricular: "Ekstrakurikuler", schedules: "Jadwal", account: "Profil",
};

const localViews = new Set([
  "dashboard",
  "account",
  "data_siswa",
  "data_guru",
  "classes",
  "extracurricular",
  "schedules",
  "attendance",
  "attendance-history",
]);

export default function Dashbord({
  profile,
  schoolName = "SMK Dharma Karya",
  onNavigate,
  onProfileUpdated,
  onLogout,
}) {
  const canManage = canManageSchoolData(profile);
  const { students, teachers, summary } = useDashboardData({ includeTeachers: canOpenDashboardView(profile, "data_guru") });
  const [active, setActive] = useState("dashboard");
  // Halaman tujuan selama animasi pindah menu berjalan (null = tidak sedang pindah).
  const [pendingView, setPendingView] = useState(null);
  const transitionTimer = useRef(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const dashboard = createDashboardData({
    students,
    teachers,
    profile,
    schoolName,
    summary,
  });

  useEffect(() => {
    if (!isSidebarOpen && !isChangePasswordOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setIsSidebarOpen(false);
        setIsChangePasswordOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isSidebarOpen, isChangePasswordOpen]);

  function dispatchNavigation(key) {
    if (onNavigate) onNavigate(key);
    else
      window.dispatchEvent(
        new CustomEvent("school:navigate", { detail: { key } }),
      );
  }

  useEffect(() => () => window.clearTimeout(transitionTimer.current), []);

  // Kembali ke Dashboard setelah absensi/tambah data: muat ulang angka agar tidak basi.
  const firstDashboardView = useRef(true);
  useEffect(() => {
    if (active !== "dashboard") return;
    if (firstDashboardView.current) {
      firstDashboardView.current = false;
      return;
    }
    summary.reload();
    students.reload();
    teachers.reload();
    // Hanya saat menu Dashboard dibuka; fungsi reload berubah tiap render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  function handleNavigate(key) {
    setIsSidebarOpen(false);
    const view = key === "scan" ? "attendance" : key;
    if (!canOpenDashboardView(profile, view)) return;
    if (!localViews.has(view)) {
      dispatchNavigation(key);
      return;
    }
    // Klik cepat berkali-kali: hanya tujuan terakhir yang dipakai.
    window.clearTimeout(transitionTimer.current);
    if (view === active) {
      setPendingView(null);
      return;
    }
    window.scrollTo({ top: 0 });
    if (prefersReducedMotion()) {
      setPendingView(null);
      setActive(view);
      return;
    }
    // Loader tampil sebentar, lalu halaman baru masuk dengan animasi (lihat PageLoader).
    setPendingView(view);
    transitionTimer.current = window.setTimeout(() => {
      setActive(view);
      setPendingView(null);
    }, PAGE_TRANSITION_MS);
  }

  function handleLogout() {
    if (onLogout) onLogout();
    else dispatchNavigation("logout");
  }

  const current = pendingView ?? active;

  // HP/tablet: bar atas + laci menu + navigasi bawah. Desktop (lg): sidebar tetap di kiri.
  return (
    <div className="min-h-dvh bg-paper text-ink lg:flex">
      <Sidebar
        open={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        active={current}
        schoolName={schoolName}
        profile={profile}
        onNavigate={handleNavigate}
        onLogout={handleLogout}
      />
      <main className="flex min-h-dvh min-w-0 flex-1 flex-col">
        <Header
          schoolName={schoolName}
          profile={profile}
          title={viewLabels[current] ?? "Dashboard"}
          onMenuClick={() => setIsSidebarOpen(true)}
          onProfileClick={() => handleNavigate("account")}
          onChangePassword={() => setIsChangePasswordOpen(true)}
          onLogout={handleLogout}
        />

        {isChangePasswordOpen && (
          <ChangePasswordModal
            open
            username={profile?.username}
            onClose={() => setIsChangePasswordOpen(false)}
          />
        )}

        <div className="relative flex-1 px-4 pb-28 pt-5 sm:px-6 md:pt-7 lg:px-10 lg:pb-12 lg:pt-8">
          {pendingView && (
            <>
              <TopProgressBar />
              <PageLoader label={`Memuat ${viewLabels[pendingView] ?? "halaman"}`} />
            </>
          )}
          {/* key={active}: setiap pindah menu, halaman baru masuk dengan animasi halus. */}
          <div key={active} className="animate-school-page-in mx-auto w-full max-w-6xl">
            {active === "attendance" && canManage && <Attendance />}
            {active === "attendance-history" && <AttendanceHistory />}
            {active === "dashboard" && (
              <>
                <Greeting data={dashboard} />
                <StatisticsGrid stats={dashboard.stats} />
                <DashboardInsights summary={summary} isTeacher={canManage} />
                {(students.loading || teachers.loading) && (
                  <p
                    role="status"
                    className="mt-4 flex items-center justify-center gap-2 text-[13px] text-stone-500"
                  >
                    <LoaderCircle size={14} className="animate-spin" aria-hidden="true" /> Memuat data
                    dashboard...
                  </p>
                )}
                <CollectionError collection={students} />
                <CollectionError collection={teachers} />
              </>
            )}
            {active === "account" && (
              <Profile profile={profile} onProfileUpdated={onProfileUpdated} />
            )}
            {active === "data_siswa" && (
              <Students
                canManage={canManage}
                initialTotal={students.total}
                onStudentCreated={students.reload}
              />
            )}
            {active === "data_guru" && (
              <Teachers canManage={canManage} currentUserId={profile?.id_user} onTeacherCreated={teachers.reload} />
            )}
            {active === "classes" && <Classes canManage={canManage} />}
            {active === "extracurricular" && <Extracurricular canManage={canManage} />}
            {active === "schedules" && <Schedules canManage={canManage} />}
          </div>
        </div>

        <BottomNavigation profile={profile} active={current} onNavigate={handleNavigate} />
      </main>
    </div>
  );
}

function roleLabel(profile) {
  return profile?.type === "guru" ? "Guru" : "Siswa";
}

function Header({
  schoolName,
  profile,
  title,
  onMenuClick,
  onProfileClick,
  onChangePassword,
  onLogout,
}) {
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const menuRef = useRef(null);
  const name = getProfileView(profile).name || "Pengguna";

  // Tutup menu profil saat klik di luar atau menekan Escape.
  useEffect(() => {
    if (!isProfileOpen) return;
    function handlePointer(event) {
      if (!menuRef.current?.contains(event.target)) setIsProfileOpen(false);
    }
    function handleKey(event) {
      if (event.key === "Escape") setIsProfileOpen(false);
    }
    document.addEventListener("mousedown", handlePointer);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [isProfileOpen]);

  function choose(action) {
    setIsProfileOpen(false);
    action?.();
  }

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-2 bg-school-950 px-2 text-white sm:px-4 lg:h-16 lg:border-b lg:border-stone-200 lg:bg-paper/95 lg:px-10 lg:text-ink lg:backdrop-blur">
      {/* Tombol menu (desktop: sidebar selalu tampil) */}
      <button
        type="button"
        aria-label="Buka menu"
        onClick={onMenuClick}
        className="inline-flex h-10 w-10 items-center justify-center rounded-lg transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 lg:hidden"
      >
        <Menu size={22} />
      </button>

      {/* Identitas sekolah (HP/tablet) */}
      <div className="flex min-w-0 items-center gap-2.5 lg:hidden">
        <img
          src={`${import.meta.env.BASE_URL}logodhakar.png`}
          alt={`Logo ${schoolName}`}
          className="h-8 w-8 shrink-0 object-contain"
        />
        <div className="min-w-0 leading-tight">
          <p className="truncate text-[14px] font-bold">{schoolName}</p>
          <p className="truncate text-[11px] text-school-200">{title}</p>
        </div>
      </div>

      {/* Judul halaman (desktop) */}
      <p className="hidden text-[15px] font-semibold text-stone-500 lg:block">
        <span className="text-stone-400">{schoolName}</span>
        <span className="mx-2 text-stone-300">/</span>
        <span className="text-ink">{title}</span>
      </p>

      <div ref={menuRef} className="relative ml-auto">
        <button
          type="button"
          onClick={() => setIsProfileOpen((prev) => !prev)}
          aria-expanded={isProfileOpen}
          aria-haspopup="menu"
          aria-label="Menu profil"
          className="flex items-center gap-2 rounded-full p-1 pr-2 transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-school-400 lg:hover:bg-stone-200/60"
        >
          <Avatar name={name} size="sm" tone="gold" />
          <span className="hidden max-w-[180px] text-left leading-tight lg:block">
            <span className="block truncate text-[13px] font-semibold">{name}</span>
            <span className="block text-[11px] text-stone-500">{roleLabel(profile)}</span>
          </span>
          <ChevronDown
            size={16}
            aria-hidden="true"
            className={`transition-transform ${isProfileOpen ? "rotate-180" : ""}`}
          />
        </button>

        {isProfileOpen && (
          <div
            className="absolute right-0 top-full z-50 mt-2 w-60 overflow-hidden rounded-xl border border-stone-200 bg-white text-ink shadow-pop"
          >
            <div className="border-b border-stone-100 px-4 py-3">
              <p className="truncate text-sm font-semibold">{name}</p>
              <p className="text-xs text-stone-500">{roleLabel(profile)} · {schoolName}</p>
            </div>
            <div className="p-1.5">
              <MenuItem Icon={User} onClick={() => choose(onProfileClick)}>Profil Saya</MenuItem>
              <MenuItem Icon={KeyRound} onClick={() => choose(onChangePassword)}>Ganti Password</MenuItem>
            </div>
            <div className="border-t border-stone-100 p-1.5">
              <MenuItem Icon={LogOut} danger onClick={() => choose(onLogout)}>Keluar</MenuItem>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}

function MenuItem({ Icon, danger = false, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-school-500 ${
        danger ? "text-red-700 hover:bg-red-50" : "text-stone-700 hover:bg-stone-100"
      }`}
    >
      <Icon size={17} aria-hidden="true" />
      {children}
    </button>
  );
}

// Menu dikelompokkan sesuai pekerjaan: absensi harian, data induk, lalu kegiatan.
const menuGroups = [
  {
    label: "Harian",
    items: [
      { key: "dashboard", label: "Dashboard", Icon: House },
      { key: "attendance", label: "Absensi", Icon: CircleCheckBig },
      { key: "attendance-history", label: "Riwayat Absensi", Icon: History },
    ],
  },
  {
    label: "Data Sekolah",
    items: [
      { key: "data_siswa", label: "Data Siswa", Icon: ContactRound },
      { key: "data_guru", label: "Data Guru", Icon: UsersRound },
      { key: "classes", label: "Data Kelas", Icon: School },
    ],
  },
  {
    label: "Kegiatan",
    items: [
      { key: "extracurricular", label: "Ekstrakurikuler", Icon: Trophy },
      { key: "schedules", label: "Jadwal", Icon: CalendarDays },
    ],
  },
];

function Sidebar({
  open,
  onClose,
  onNavigate,
  onLogout,
  active,
  schoolName,
  profile,
}) {
  const name = getProfileView(profile).name || "Pengguna";
  // HP/tablet: laci yang dibuka tombol menu. Desktop (lg): selalu tampil di kiri, tanpa overlay.
  return (
    <>
      {open && (
        <button
          type="button"
          aria-label="Tutup menu"
          onClick={onClose}
          className="animate-school-fade-in fixed inset-0 z-40 bg-ink/50 lg:hidden"
        />
      )}

      <aside
        role={open ? "dialog" : undefined}
        aria-modal={open ? "true" : undefined}
        aria-label="Menu dashboard"
        className={`fixed left-0 top-0 z-50 h-dvh w-[272px] max-w-[85vw] flex-col bg-school-950 text-white shadow-pop
          lg:sticky lg:z-auto lg:flex lg:w-64 lg:shrink-0 lg:shadow-none
          ${open ? "flex" : "hidden"}`}
      >
        <div className="flex h-16 shrink-0 items-center gap-3 border-b border-white/10 px-4">
          <img
            src={`${import.meta.env.BASE_URL}logodhakar.png`}
            alt="Logo sekolah"
            className="h-9 w-9 shrink-0 object-contain"
          />
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-[14px] font-bold">{schoolName}</p>
            <p className="text-[11px] text-school-300">Sistem Absensi Digital</p>
          </div>
          <button
            type="button"
            aria-label="Tutup menu"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-school-200 hover:bg-white/10 lg:hidden"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4">
          {menuGroups.map((group) => {
            const items = group.items.filter(({ key }) => canOpenDashboardView(profile, key));
            if (!items.length) return null;
            return (
              <div key={group.label} className="mb-5 last:mb-0">
                <p className="mb-1.5 px-3 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-school-400">
                  {group.label}
                </p>
                <ul className="space-y-0.5">
                  {items.map(({ key, label, Icon }) => (
                    <li key={key}>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onNavigate(key);
                        }}
                        aria-current={active === key ? "page" : undefined}
                        className="group relative flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[14px] font-medium text-school-100/80 transition-colors
                          hover:bg-white/5 hover:text-white
                          focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-school-400
                          aria-[current=page]:bg-white/10 aria-[current=page]:font-semibold aria-[current=page]:text-white"
                      >
                        <span
                          aria-hidden="true"
                          className="absolute -left-3 top-2 bottom-2 w-[3px] rounded-r-full bg-marigold-400 opacity-0 group-aria-[current=page]:opacity-100"
                        />
                        <Icon size={18} strokeWidth={1.9} aria-hidden="true" />
                        <span>{label}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </nav>

        <div className="shrink-0 border-t border-white/10 p-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigate("account");
              }}
              className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg p-1.5 text-left transition hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-school-400"
            >
              <Avatar name={name} size="sm" tone="gold" />
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-[13px] font-semibold">{name}</span>
                <span className="block text-[11px] text-school-300">{roleLabel(profile)}</span>
              </span>
            </button>
            <button
              type="button"
              aria-label="Keluar"
              title="Keluar"
              onClick={() => {
                onClose();
                onLogout?.();
              }}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-school-200 transition hover:bg-red-500/15 hover:text-red-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300"
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}

function PasswordField({ id, label, value, onChange, visible, onToggle, toggleLabel, ...props }) {
  return (
    <div>
      <label htmlFor={id} className="field-label">
        {label} <span className="text-red-600" aria-hidden="true">*</span>
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? "text" : "password"}
          required
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="field-input pr-11"
          {...props}
        />
        <button
          type="button"
          onClick={onToggle}
          aria-label={toggleLabel}
          className="icon-btn absolute right-1 top-1/2 -translate-y-1/2"
        >
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
    </div>
  );
}

function ChangePasswordModal({ open, onClose, username }) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const request = useRef(null);

  // Modal ditutup saat request berjalan: batalkan agar state tidak diubah setelah unmount.
  useEffect(() => () => request.current?.abort(), []);

  if (!open) return null;

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;
    setError("");
    setSuccess("");

    const controller = new AbortController();
    request.current = controller;
    setSubmitting(true);
    try {
      // Username diambil dari sesi login; pengguna tidak perlu mengetiknya.
      await changePassword({ username, currentPassword, newPassword, confirmPassword }, { signal: controller.signal });
      if (controller.signal.aborted) return;
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSuccess("Password berhasil diubah. Gunakan password baru saat login berikutnya.");
    } catch (caught) {
      if (!controller.signal.aborted) setError(getChangePasswordError(caught).message);
    } finally {
      if (!controller.signal.aborted) setSubmitting(false);
      request.current = null;
    }
  }

  return (
    <div
      className="dialog-backdrop z-[100] animate-school-fade-in"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="change-password-title"
        className="dialog-panel sm:max-w-[400px]"
      >
        <DialogHeader
          id="change-password-title"
          title="Ganti Password"
          description="Password baru minimal 8 karakter."
          onClose={onClose}
          closeLabel="Tutup ganti password"
        />

        <form onSubmit={handleSubmit} className="space-y-4">
          <PasswordField
            id="current-password"
            label="Password saat ini"
            autoComplete="current-password"
            autoFocus
            value={currentPassword}
            onChange={setCurrentPassword}
            visible={showCurrentPassword}
            onToggle={() => setShowCurrentPassword((prev) => !prev)}
            toggleLabel={showCurrentPassword ? "Sembunyikan password saat ini" : "Tampilkan password saat ini"}
          />
          <PasswordField
            id="new-password"
            label="Password baru"
            autoComplete="new-password"
            minLength={8}
            value={newPassword}
            onChange={setNewPassword}
            visible={showNewPassword}
            onToggle={() => setShowNewPassword((prev) => !prev)}
            toggleLabel={showNewPassword ? "Sembunyikan password baru" : "Tampilkan password baru"}
          />
          <PasswordField
            id="confirm-password"
            label="Konfirmasi password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={setConfirmPassword}
            visible={showConfirmPassword}
            onToggle={() => setShowConfirmPassword((prev) => !prev)}
            toggleLabel={showConfirmPassword ? "Sembunyikan konfirmasi password" : "Tampilkan konfirmasi password"}
          />

          {error && (
            <p role="alert" className="alert alert-error">
              {error}
            </p>
          )}

          {success && (
            <p role="status" className="alert alert-success">
              {success}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className="btn btn-secondary">
              {success ? "Tutup" : "Batal"}
            </button>
            <button type="submit" disabled={submitting} className="btn btn-primary">
              {submitting && <LoaderCircle size={15} className="animate-spin" aria-hidden="true" />}
              {submitting ? "Menyimpan..." : "Ganti Password"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function Greeting({ data }) {
  return (
    <header className="mb-5 md:mb-6">
      <p className="eyebrow mb-1">{data.dateLabel}</p>
      <h1 className="page-title">
        {data.welcomeTitle}
        <span className="block text-school-700">{data.welcomeSubtitle}</span>
      </h1>
      <p className="mt-1.5 text-sm text-stone-500">{data.welcomeDescription}</p>
    </header>
  );
}

const statOrder = ["students", "teachers", "attendance", "extracurriculars"];

/** Empat angka utama dalam satu panel bergaris pemisah — bukan empat kartu berwarna. */
function StatisticsGrid({ stats }) {
  return (
    <section aria-label="Ringkasan statistik" className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-stone-200/90 bg-stone-200/90 sm:grid-cols-4">
      {statOrder.map((key) => (
        <article key={key} className="min-w-0 bg-white px-4 py-4 md:px-5">
          <p className="truncate text-[13px] font-medium text-stone-500">{stats[key].label}</p>
          <p className="mt-1 truncate text-[26px] font-bold leading-none tracking-[-0.03em] tabular-nums text-ink">
            {stats[key].value}
          </p>
          <p className="mt-1.5 truncate text-xs text-stone-400">{stats[key].detail}</p>
        </article>
      ))}
    </section>
  );
}

function CollectionError({ collection }) {
  if (!collection.error) return null;
  return (
    <RequestError
      className="mt-3"
      message={collection.error}
      onRetry={collection.loading ? undefined : collection.reload}
    />
  );
}

// Menu "Pelanggaran" dan "Notifikasi" disembunyikan sampai halaman + API-nya dibuat.
const navItems = [
  { key: "dashboard", label: "Dashboard", Icon: House },
  { key: "scan", label: "Scan Presensi", Icon: ScanLine, featured: true },
  { key: "account", label: "Akun", Icon: UserRound },
];

// Kelas statis agar Tailwind tetap menghasilkan CSS-nya.
const navColumns = { 1: "grid-cols-1", 2: "grid-cols-2", 3: "grid-cols-3", 4: "grid-cols-4", 5: "grid-cols-5" };

function BottomNavigation({ active = "dashboard", onNavigate, profile }) {
  const items = navItems.filter(({ key }) => canOpenDashboardView(profile, key === "scan" ? "attendance" : key));
  return (
    <nav
      aria-label="Navigasi utama"
      className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-stone-200 bg-white/95 backdrop-blur lg:hidden"
    >
      <div className={`mx-auto grid h-16 max-w-lg items-stretch px-2 ${navColumns[items.length] || "grid-cols-5"}`}>
        {items.map(({ key, label, Icon, featured }) => {
          if (featured) {
            const selected = active === "attendance";
            return (
              <button
                key={key}
                type="button"
                onClick={() => onNavigate(key)}
                className="group relative flex flex-col items-center justify-end pb-2 focus-visible:outline-none"
                aria-label={label}
                aria-current={selected ? "page" : undefined}
              >
                <span className="absolute -top-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-school-900 text-white shadow-pop ring-4 ring-paper transition group-hover:bg-school-800 group-focus-visible:ring-school-400">
                  <Icon size={24} strokeWidth={2} />
                  <span aria-hidden="true" className={`absolute -bottom-1 h-1 w-5 rounded-full bg-marigold-400 transition-opacity ${selected ? "opacity-100" : "opacity-0"}`} />
                </span>
                <span className={`text-[11px] font-semibold ${selected ? "text-school-900" : "text-stone-500"}`}>
                  {label}
                </span>
              </button>
            );
          }

          const selected = active === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onNavigate(key)}
              aria-current={selected ? "page" : undefined}
              className={`flex flex-col items-center justify-center gap-1 rounded-lg transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-school-500 ${
                selected ? "text-school-900" : "text-stone-500 hover:text-ink"
              }`}
            >
              <Icon size={21} strokeWidth={selected ? 2.2 : 1.8} aria-hidden="true" />
              <span className={`text-[11px] leading-tight ${selected ? "font-semibold" : "font-medium"}`}>{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
