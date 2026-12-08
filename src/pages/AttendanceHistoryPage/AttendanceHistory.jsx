import { useEffect, useState } from "react";
import { CalendarX2, Search } from "lucide-react";
import {
  attendanceHistoryApi,
  getHistoryError,
  getHistoryRow,
  getHistoryTimes,
  getJakartaDate,
  historyDayCount,
  isValidHistoryDate,
  shiftHistoryDate,
  startOfHistoryWeek,
} from "../../services/attendanceHistory.js";
import {
  Avatar,
  EmptyState,
  LoadingState,
  PageHeader,
  Pagination,
  RequestError,
  SearchInput,
  StatStrip,
} from "../../components/ui.jsx";

const longDate = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta", weekday: "long", day: "numeric", month: "long", year: "numeric",
});
const shortDate = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta", weekday: "short", day: "numeric", month: "short",
});
const shortDateYear = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta", day: "numeric", month: "short", year: "numeric",
});
const toDate = (value) => new Date(`${value}T12:00:00+07:00`);
const initialHistory = {
  items: [], recap: null, loading: true, error: null, currentPage: 1, lastPage: 1, offset: 0, total: null, key: "",
};

function presets(today) {
  return [
    { key: "today", label: "Hari ini", dari: today, sampai: today },
    { key: "week", label: "Minggu ini", dari: startOfHistoryWeek(today), sampai: today },
    { key: "7days", label: "7 hari", dari: shiftHistoryDate(today, -6), sampai: today },
    { key: "month", label: "Bulan ini", dari: `${today.slice(0, 8)}01`, sampai: today },
  ];
}

export default function AttendanceHistory() {
  const today = getJakartaDate();
  const [filters, setFilters] = useState(() => ({ id_kelas: "", search: "", dari: today, sampai: today, page: 1 }));
  const [searchInput, setSearchInput] = useState("");
  const [classes, setClasses] = useState({ items: [], loading: true, error: null });
  const [history, setHistory] = useState(initialHistory);
  const [classesRevision, setClassesRevision] = useState(0);
  const [historyRevision, setHistoryRevision] = useState(0);
  const queryKey = JSON.stringify(filters);

  // Ketik nama/NIS: kirim setelah berhenti mengetik sebentar.
  useEffect(() => {
    const value = searchInput.trim();
    if (value === filters.search) return undefined;
    const timer = window.setTimeout(() => setFilters((previous) => ({ ...previous, search: value, page: 1 })), 300);
    return () => window.clearTimeout(timer);
  }, [searchInput, filters.search]);

  useEffect(() => {
    const controller = new AbortController();
    setClasses((previous) => ({ ...previous, loading: true, error: null }));
    attendanceHistoryApi
      .getClasses({ signal: controller.signal })
      .then((items) => {
        if (!controller.signal.aborted) setClasses({ items, loading: false, error: null });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setClasses({ items: [], loading: false, error: getHistoryError(error, "Daftar kelas") });
      });
    return () => controller.abort();
  }, [classesRevision]);

  useEffect(() => {
    const controller = new AbortController();
    setHistory({ ...initialHistory, key: queryKey });
    attendanceHistoryApi
      .getHistory(JSON.parse(queryKey), { signal: controller.signal })
      .then((collection) => {
        if (controller.signal.aborted) return;
        const total = Number(collection.payload?.meta?.total);
        setHistory({ ...collection, total: Number.isSafeInteger(total) ? total : null, key: queryKey, loading: false, error: null });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setHistory({ ...initialHistory, key: queryKey, loading: false, error: getHistoryError(error) });
      });
    return () => controller.abort();
  }, [queryKey, historyRevision]);

  const visible = history.key === queryKey ? history : initialHistory;
  const fieldError = (name) => visible.error?.fields?.[name];
  const singleDay = filters.dari === filters.sampai;
  const rangeValid = isValidHistoryDate(filters.dari) && isValidHistoryDate(filters.sampai) && filters.sampai >= filters.dari;
  const dateLabel = !rangeValid
    ? "Rentang tanggal belum valid"
    : singleDay
      ? longDate.format(toDate(filters.dari))
      : `${shortDateYear.format(toDate(filters.dari))} – ${shortDateYear.format(toDate(filters.sampai))}`;
  const activePreset = presets(today).find((item) => item.dari === filters.dari && item.sampai === filters.sampai)?.key;
  const recap = visible.recap;
  // Rekap paling berguna untuk rentang beberapa hari atau saat mencari murid tertentu.
  const showRecap = Boolean(recap) && (!singleDay || filters.search !== "");

  function changeFilter(field, value) {
    setFilters((previous) => ({ ...previous, [field]: value, page: 1 }));
  }

  function changeDate(field, value) {
    // Input tanggal yang dikosongkan diabaikan agar filter tetap valid.
    if (isValidHistoryDate(value)) changeFilter(field, value);
  }

  return (
    <section aria-labelledby="attendance-history-title">
      <PageHeader
        id="attendance-history-title"
        eyebrow={<time dateTime={`${filters.dari}/${filters.sampai}`}>{dateLabel}</time>}
        title="Riwayat Absensi"
        description="Cari murid, pilih kelas dan rentang tanggal untuk melihat berapa kali hadir."
      />

      <div role="search" aria-label="Filter riwayat absensi" className="panel mb-4 p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,0.8fr)_minmax(0,0.8fr)]">
          <div className="sm:col-span-2 lg:col-span-1">
            <label htmlFor="history-search" className="field-label">Cari murid</label>
            <SearchInput
              icon={Search}
              id="history-search"
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Nama atau NIS murid…"
              autoComplete="off"
              maxLength={100}
              aria-invalid={Boolean(fieldError("search"))}
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-1">
            <label htmlFor="history-class" className="field-label">Kelas</label>
            <select
              id="history-class"
              value={filters.id_kelas}
              disabled={classes.loading || classes.items.length === 0}
              onChange={(event) => changeFilter("id_kelas", event.target.value)}
              aria-invalid={Boolean(fieldError("id_kelas"))}
              className="field-input"
            >
              <option value="">{classes.loading ? "Memuat kelas..." : "Semua kelas"}</option>
              {classes.items.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="history-from" className="field-label">Dari tanggal</label>
            <input
              id="history-from"
              type="date"
              required
              value={filters.dari}
              max={today}
              onChange={(event) => changeDate("dari", event.target.value)}
              aria-invalid={Boolean(fieldError("dari"))}
              className="field-input px-2.5 [color-scheme:light]"
            />
          </div>
          <div>
            <label htmlFor="history-to" className="field-label">Sampai tanggal</label>
            <input
              id="history-to"
              type="date"
              required
              value={filters.sampai}
              max={today}
              onChange={(event) => changeDate("sampai", event.target.value)}
              aria-invalid={Boolean(fieldError("sampai"))}
              className="field-input px-2.5 [color-scheme:light]"
            />
          </div>
        </div>
        <div role="group" aria-label="Pilih rentang cepat" className="mt-3 flex flex-wrap gap-1.5">
          {presets(today).map((item) => (
            <button
              key={item.key}
              type="button"
              aria-pressed={activePreset === item.key}
              onClick={() => setFilters((previous) => ({ ...previous, dari: item.dari, sampai: item.sampai, page: 1 }))}
              className="h-8 rounded-full border border-stone-300 bg-white px-3.5 text-[13px] font-semibold text-stone-600 transition hover:border-stone-400 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-school-500 aria-[pressed=true]:border-school-900 aria-[pressed=true]:bg-school-900 aria-[pressed=true]:text-white"
            >
              {item.label}
            </button>
          ))}
        </div>
        {(fieldError("dari") || fieldError("sampai") || fieldError("search")) && (
          <p role="alert" className="field-error">{fieldError("dari") || fieldError("sampai") || fieldError("search")}</p>
        )}
      </div>

      {classes.error && (
        <RequestError className="mb-4" message={classes.error.message} onRetry={() => setClassesRevision((value) => value + 1)} />
      )}
      {visible.loading ? (
        <div className="panel">
          <LoadingState label="Memuat riwayat absensi..." />
        </div>
      ) : visible.error && !visible.error.fields?.dari && !visible.error.fields?.sampai && !visible.error.fields?.search ? (
        <RequestError message={visible.error.message} onRetry={() => setHistoryRevision((value) => value + 1)} />
      ) : visible.error ? null : (
        <>
          {showRecap && <RecapSection recap={recap} />}
          <div className="panel overflow-hidden">
            <h2 className="section-title border-b border-stone-100 px-4 py-3">
              Catatan absensi{visible.total != null ? <span className="ml-1.5 font-medium tabular-nums text-stone-400">({visible.total.toLocaleString("id-ID")})</span> : ""}
            </h2>
            {visible.items.length === 0 ? (
              <EmptyState icon={CalendarX2} title={filters.search
                ? "Belum ada catatan absensi untuk murid ini pada rentang tanggal tersebut."
                : "Belum ada riwayat absensi untuk kelas dan tanggal ini."}
              />
            ) : (
              <table className="w-full table-fixed text-left text-sm text-ink">
                <caption className="sr-only">Catatan absensi, {dateLabel}</caption>
                <colgroup>
                  <col className="w-10 md:w-14" />
                  <col />
                  <col className="w-[34%] md:w-[28%]" />
                  <col className="w-[22%] md:w-[16%]" />
                </colgroup>
                <thead className="border-b border-stone-100 bg-stone-50/70 text-[11px] font-semibold uppercase tracking-[0.08em] text-stone-500">
                  <tr>
                    <th scope="col" aria-label="Nomor" className="py-2 pl-4 font-semibold">No.</th>
                    <th scope="col" className="py-2 pr-3 font-semibold">Nama siswa</th>
                    <th scope="col" className="py-2 pr-3 font-semibold">Tanggal</th>
                    <th scope="col" className="py-2 pr-4 text-right font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {visible.items.map((record, index) => {
                    const row = getHistoryRow(record);
                    const times = getHistoryTimes(record);
                    return (
                      <tr key={`${row.id || visible.currentPage}-${index}`} className="align-top transition-colors hover:bg-stone-50/70">
                        <td className="py-3 pl-4 text-[13px] tabular-nums text-stone-400">{visible.offset + index + 1}.</td>
                        <td className="break-words py-3 pr-3">
                          <span className="font-semibold">{row.name}</span>
                          <span className="block text-[13px] text-stone-500">{row.className}</span>
                        </td>
                        <td className="py-3 pr-3 text-[13px]">
                          {isValidHistoryDate(times.date) ? shortDate.format(toDate(times.date)) : "—"}
                          <span className="mt-0.5 flex flex-wrap gap-x-2 text-xs font-semibold tabular-nums">
                            <span className="text-school-700">{times.checkIn || "—"}</span>
                            {times.checkOut && <span className="text-marigold-700">{times.checkOut}</span>}
                          </span>
                        </td>
                        <td className="py-3 pr-4 text-right">
                          <span className={`status-dot justify-end break-words ${statusTone[row.status] ?? "text-stone-600"}`}>{row.status}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
          {visible.lastPage > 1 && (
            <Pagination
              label="Halaman riwayat absensi"
              page={visible.currentPage}
              lastPage={visible.lastPage}
              onPrevious={() => setFilters((previous) => ({ ...previous, page: visible.currentPage - 1 }))}
              onNext={() => setFilters((previous) => ({ ...previous, page: visible.currentPage + 1 }))}
            />
          )}
        </>
      )}
    </section>
  );
}

// Warna status kehadiran: hadir hijau sekolah, terlambat kuning, alpa merah.
const statusTone = {
  Hadir: "text-school-700",
  Terlambat: "text-marigold-700",
  Izin: "text-stone-600",
  Sakit: "text-stone-600",
  Alpa: "text-red-700",
};

function RecapSection({ recap }) {
  const base = recap.recordedDays || 0;
  const days = recap.days ?? (recap.dari && recap.sampai ? historyDayCount(recap.dari, recap.sampai) : null);
  return (
    <section aria-labelledby="history-recap-title" className="mb-4">
      <h2 id="history-recap-title" className="section-title mb-2">Rekap kehadiran</h2>
      <StatStrip
        className="mb-3"
        items={[
          { label: "Hari dipilih", value: days != null ? days : "—" },
          { label: "Hari ada absensi", value: base, hint: "Catatan absensi di sekolah" },
        ]}
      />
      <div className="panel overflow-hidden">
      {recap.students.length === 0 ? (
        <p className="px-4 py-4 text-[13px] text-stone-500">Tidak ada murid yang cocok dengan filter.</p>
      ) : (
        <ul aria-label="Jumlah hadir per murid" className="grid divide-y divide-stone-100 md:grid-cols-2 md:gap-x-8 md:divide-y-0 md:px-4">
          {recap.students.map((student) => {
            const percent = base > 0 ? Math.min(100, Math.round((student.present / base) * 100)) : 0;
            return (
              <li key={student.id || student.name} className="px-4 py-3 md:border-b md:border-stone-100 md:px-0">
                <div className="flex items-center gap-3">
                  <Avatar name={student.name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm font-semibold leading-tight">{student.name}</p>
                    <p className="text-[13px] text-stone-500">{student.className}</p>
                  </div>
                  <p className="shrink-0 text-right text-sm font-bold tabular-nums leading-tight">
                    {student.present}× hadir
                    {base > 0 && <span className="block text-xs font-medium text-stone-500">dari {base} hari</span>}
                  </p>
                </div>
                {base > 0 && (
                  <div
                    role="progressbar"
                    aria-label={`Kehadiran ${student.name}`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={percent}
                    className="mt-2 h-1.5 overflow-hidden rounded-full bg-stone-100"
                  >
                    <div className={`h-full rounded-full ${percent >= 75 ? "bg-school-600" : percent >= 50 ? "bg-marigold-400" : "bg-red-600"}`} style={{ width: `${percent}%` }} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {recap.total > recap.students.length && (
        <p className="border-t border-stone-100 px-4 py-2.5 text-xs text-stone-500">
          Menampilkan {recap.students.length} dari {recap.total} murid. Persempit dengan kelas atau nama.
        </p>
      )}
      </div>
    </section>
  );
}
