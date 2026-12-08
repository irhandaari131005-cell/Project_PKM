import { useState } from "react";
import { CalendarDays, Clock3, History, LogIn, Trophy } from "lucide-react";
import { getDashboardInsights } from "./dashboardData.js";

/**
 * Panel informasi tambahan Dashboard dari /api/dashboard/ringkasan:
 * kehadiran hari ini, tren 7 hari & absensi terbaru (guru), kehadiran saya (siswa),
 * jadwal hari ini, dan ekstrakurikuler hari ini.
 */
export default function DashboardInsights({ summary, isTeacher }) {
  const insights = getDashboardInsights(summary?.data);
  if (!insights) return null;

  return (
    <div className="mt-4 grid gap-4 lg:grid-cols-2">
      {isTeacher ? <TodayAttendance data={insights.attendance} /> : <MyAttendance data={insights.mine} />}
      {isTeacher && <AttendanceTrend trend={insights.trend} />}
      <ListPanel
        title={isTeacher ? "Jadwal mengajar hari ini" : "Jadwal kelas hari ini"}
        Icon={CalendarDays}
        empty={isTeacher ? "Tidak ada jadwal mengajar hari ini." : "Tidak ada jadwal pelajaran hari ini."}
        items={insights.schedule.map((item) => ({
          key: `${item.start}-${item.title}-${item.className}`,
          title: item.title,
          detail: [isTeacher ? item.className : item.teacher, item.room].filter(Boolean).join(" · "),
          time: item.start,
          timeEnd: item.end,
        }))}
      />
      <ListPanel
        title="Ekstrakurikuler hari ini"
        Icon={Trophy}
        empty="Tidak ada kegiatan ekstrakurikuler hari ini."
        items={insights.extracurriculars.map((item) => ({
          key: `${item.start}-${item.title}`,
          title: item.title,
          detail: item.location,
          time: item.start,
          timeEnd: item.end,
        }))}
      />
      {isTeacher && (
        <div className="lg:col-span-2">
          <LatestPanel items={insights.latest} />
        </div>
      )}
    </div>
  );
}

function Panel({ title, Icon, aside, children }) {
  return (
    <section aria-label={title} className="panel p-4 md:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="section-title flex items-center gap-2">
          <Icon size={16} aria-hidden="true" className="text-school-600" />
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

function TodayAttendance({ data }) {
  const percent = data.total > 0 ? Math.round((data.present / data.total) * 100) : 0;
  return (
    <Panel title="Kehadiran hari ini" Icon={LogIn}>
      <div className="flex items-end justify-between gap-3">
        <p className="text-[40px] font-bold leading-none tracking-[-0.03em] tabular-nums text-ink">
          {percent}<span className="text-2xl text-stone-400">%</span>
        </p>
        <p className="pb-1 text-right text-[13px] text-stone-500">
          <span className="font-semibold text-ink">{data.present.toLocaleString("id-ID")}</span> dari{" "}
          {data.total.toLocaleString("id-ID")} siswa sudah absen masuk
        </p>
      </div>
      <div role="progressbar" aria-label="Persentase siswa hadir hari ini" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}
        className="mt-3 h-2 overflow-hidden rounded-full bg-stone-100">
        <div className="h-full rounded-full bg-school-700" style={{ width: `${percent}%` }} />
      </div>
      <dl className="mt-4 grid grid-cols-3 divide-x divide-stone-200 border-t border-stone-100 pt-3">
        <Figure label="Hadir" value={data.present} tone="bg-school-600" />
        <Figure label="Sudah pulang" value={data.left} tone="bg-marigold-400" />
        <Figure label="Belum hadir" value={data.absent} tone="bg-stone-300" />
      </dl>
    </Panel>
  );
}

function Figure({ label, value, tone }) {
  return (
    <div className="px-3 first:pl-0">
      <dt className="flex items-center gap-1.5 text-xs text-stone-500">
        <span aria-hidden="true" className={`h-2 w-2 rounded-full ${tone}`} />
        {label}
      </dt>
      <dd className="mt-0.5 text-lg font-bold tabular-nums">{value.toLocaleString("id-ID")}</dd>
    </div>
  );
}

function MyAttendance({ data }) {
  const status = !data.today
    ? { text: "Belum absen hari ini", tone: "alert-warning" }
    : data.today.checkOut
      ? { text: `Masuk ${data.today.checkIn} · Pulang ${data.today.checkOut}`, tone: "alert-success" }
      : { text: `Sudah absen masuk pukul ${data.today.checkIn}`, tone: "alert-success" };
  return (
    <Panel title="Kehadiran saya" Icon={Clock3}>
      <p role="status" className={`alert ${status.tone} font-semibold`}>{status.text}</p>
      <dl className="mt-4 grid grid-cols-2 divide-x divide-stone-200">
        <div className="pr-3">
          <dt className="text-xs text-stone-500">Hadir minggu ini</dt>
          <dd className="mt-0.5 text-lg font-bold tabular-nums">{data.week} <span className="text-sm font-medium text-stone-500">hari</span></dd>
        </div>
        <div className="pl-3">
          <dt className="text-xs text-stone-500">Hadir bulan ini</dt>
          <dd className="mt-0.5 text-lg font-bold tabular-nums">{data.month} <span className="text-sm font-medium text-stone-500">hari</span></dd>
        </div>
      </dl>
    </Panel>
  );
}

const dayShort = { senin: "Sen", selasa: "Sel", rabu: "Rab", kamis: "Kam", jumat: "Jum", sabtu: "Sab", minggu: "Min" };
const dateLong = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", weekday: "long", day: "numeric", month: "long" });

/** Satu seri: jumlah siswa hadir per hari. Batang ramping, tooltip teks saat hover/fokus. */
function AttendanceTrend({ trend }) {
  const [active, setActive] = useState(null);
  const max = Math.max(1, ...trend.map((day) => day.present));
  const last = trend.length - 1;
  const focused = active ?? last;
  return (
    <Panel title="Tren kehadiran 7 hari" Icon={CalendarDays}>
      <p className="mb-3 text-[13px] text-stone-500" aria-live="polite">
        {trend[focused] ? (
          <>
            {dateLong.format(new Date(`${trend[focused].date}T12:00:00+07:00`))}:{" "}
            <span className="font-semibold text-ink">{trend[focused].present.toLocaleString("id-ID")} siswa hadir</span>
          </>
        ) : ""}
      </p>
      <div className="relative flex h-28 items-end gap-2 border-b border-stone-200" aria-hidden="true">
        <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-stone-100" />
        {trend.map((day, index) => (
          <button
            key={day.date}
            type="button"
            tabIndex={-1}
            onMouseEnter={() => setActive(index)}
            onMouseLeave={() => setActive(null)}
            onFocus={() => setActive(index)}
            onClick={() => setActive(index)}
            title={`${day.present} siswa hadir`}
            className="relative flex h-full flex-1 items-end justify-center"
          >
            {index === focused && day.present > 0 && (
              <span className="absolute text-[11px] font-bold leading-none tabular-nums text-ink" style={{ bottom: `calc(${(day.present / max) * 100}% + 4px)` }}>{day.present}</span>
            )}
            <span
              className={`block w-full max-w-[22px] rounded-t-[3px] transition-colors ${focused === index ? "bg-school-800" : "bg-school-200"}`}
              style={{ height: day.present ? `${Math.max(4, (day.present / max) * 88)}%` : "2px" }}
            />
          </button>
        ))}
      </div>
      <div className="mt-1.5 flex gap-2 text-center text-[11px] text-stone-500" aria-hidden="true">
        {trend.map((day, index) => (
          <span key={day.date} className={`flex-1 ${index === last ? "font-semibold text-ink" : ""}`}>
            {index === last ? "Hari ini" : dayShort[day.day] ?? ""}
          </span>
        ))}
      </div>
      <table className="sr-only">
        <caption>Jumlah siswa hadir 7 hari terakhir</caption>
        <thead><tr><th scope="col">Tanggal</th><th scope="col">Hadir</th></tr></thead>
        <tbody>
          {trend.map((day) => <tr key={day.date}><td>{day.date}</td><td>{day.present}</td></tr>)}
        </tbody>
      </table>
    </Panel>
  );
}

/** Daftar dengan kolom jam di kiri — dibaca seperti agenda harian. */
function ListPanel({ title, Icon, items, empty }) {
  return (
    <Panel title={title} Icon={Icon} aside={items.length > 0 && <span className="tag">{items.length}</span>}>
      {items.length === 0 ? (
        <p className="py-2 text-[13px] text-stone-500">{empty}</p>
      ) : (
        <ul className="-my-1 divide-y divide-stone-100">
          {items.map((item) => (
            <li key={item.key} className="flex items-start gap-3 py-2.5">
              <p className="w-[52px] shrink-0 pt-px text-[13px] font-semibold tabular-nums text-ink">
                {item.time || "—"}
                {item.timeEnd && <span className="block text-[11px] font-medium text-stone-400">{item.timeEnd}</span>}
              </p>
              <div className="min-w-0 border-l-2 border-school-200 pl-3">
                <p className="break-words text-sm font-semibold leading-snug">{item.title}</p>
                {item.detail && <p className="break-words text-[13px] text-stone-500">{item.detail}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function LatestPanel({ items }) {
  return (
    <Panel title="Absensi terbaru hari ini" Icon={History} aside={items.length > 0 && <span className="tag">{items.length}</span>}>
      {items.length === 0 ? (
        <p className="py-2 text-[13px] text-stone-500">Belum ada siswa yang absen hari ini.</p>
      ) : (
        <ul className="-my-1 grid divide-y divide-stone-100 md:grid-cols-2 md:gap-x-8 md:divide-y-0">
          {items.map((item, index) => (
            <li key={`${item.name}-${index}`} className="flex items-center justify-between gap-3 py-2.5 md:border-b md:border-stone-100">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{item.name}</p>
                <p className="truncate text-[13px] text-stone-500">{item.className}</p>
              </div>
              <span className={`status-dot shrink-0 tabular-nums ${item.checkOut ? "text-marigold-700" : "text-school-700"}`}>
                {item.checkOut ? `Pulang ${item.checkOut}` : `Masuk ${item.checkIn || "—"}`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
