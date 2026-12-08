import { useEffect, useRef, useState } from "react";
import { Check, Clock3, LoaderCircle, X } from "lucide-react";
import {
  attendanceApi,
  ATTENDANCE_TYPES,
  getAttendanceError,
} from "../../services/attendance.js";
import { createCardReader, CARD_READER_DEFAULTS } from "../../services/cardReader.js";
import { PageHeader, StatStrip } from "../../components/ui.jsx";

const clockFormat = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  hour: "2-digit",
  minute: "2-digit",
});
const timeFormat = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});
const dateFormat = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});
const MAX_LOG = 6;

function isTypingTarget(target) {
  if (!target || typeof target !== "object") return false;
  const tag = typeof target.tagName === "string" ? target.tagName.toUpperCase() : "";
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable === true;
}

export default function Attendance() {
  const [now, setNow] = useState(() => new Date());
  const [kind, setKind] = useState("masuk");
  const [processing, setProcessing] = useState(false);
  const [log, setLog] = useState([]);
  // Jumlah tap berhasil/gagal sejak halaman dibuka (petugas tahu sudah berapa siswa terproses).
  const [tally, setTally] = useState({ ok: 0, failed: 0 });
  const kindRef = useRef(kind);
  const queue = useRef([]);
  const busy = useRef(false);
  const mounted = useRef(true);
  const controllers = useRef(new Set());
  const sequence = useRef(0);

  useEffect(() => {
    kindRef.current = kind;
  }, [kind]);

  useEffect(() => {
    mounted.current = true;
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => {
      mounted.current = false;
      window.clearInterval(timer);
      queue.current = [];
      for (const controller of controllers.current) controller.abort();
    };
  }, []);

  // Tap diproses satu per satu sesuai urutan; tap berikutnya (siswa B, C, ...) langsung
  // masuk antrean tanpa perlu menekan tombol apa pun.
  async function processQueue() {
    if (busy.current) return;
    busy.current = true;
    setProcessing(true);
    while (queue.current.length && mounted.current) {
      const item = queue.current.shift();
      const controller = new AbortController();
      controllers.current.add(controller);
      let entry;
      try {
        const response = await attendanceApi.submit(
          { sn: item.sn, jenis_absensi: item.kind },
          { signal: controller.signal },
        );
        const record = response.record ?? {};
        entry = {
          ok: true,
          message: response.message,
          name: record.nama_siswa ?? record.nama ?? record.user?.nama,
          action: response.payload?.action === "check_out" || item.kind === "pulang" ? "Absen pulang" : "Absen masuk",
        };
      } catch (requestError) {
        if (controller.signal.aborted) break;
        entry = { ok: false, message: getAttendanceError(requestError).message };
      } finally {
        controllers.current.delete(controller);
      }
      if (!mounted.current) break;
      const row = { ...entry, id: item.id, at: new Date() };
      setLog((current) => [row, ...current].slice(0, MAX_LOG));
      setTally((current) => (entry.ok ? { ...current, ok: current.ok + 1 } : { ...current, failed: current.failed + 1 }));
    }
    busy.current = false;
    if (mounted.current) setProcessing(false);
  }

  useEffect(() => {
    let idleTimer = null;
    const reader = createCardReader((sn) => {
      sequence.current += 1;
      queue.current.push({ id: sequence.current, sn, kind: kindRef.current });
      processQueue();
    });

    function onKeyDown(event) {
      // Jangan ganggu kolom input lain (mis. modal ganti password di dashboard).
      if (event.defaultPrevented || event.isComposing || isTypingTarget(event.target)) return;
      if (reader.handleKey(event, Date.now())) {
        event.preventDefault();
        window.clearTimeout(idleTimer);
        idleTimer = window.setTimeout(
          () => reader.flushIfIdle(Date.now()),
          CARD_READER_DEFAULTS.idleSubmitMs + 20,
        );
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.clearTimeout(idleTimer);
    };
    // processQueue hanya memakai ref, jadi listener cukup dipasang sekali.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const latest = log[0];
  const status = processing
    ? "Memproses kartu..."
    : latest
      ? latest.ok
        ? "Absensi berhasil!"
        : "Absensi belum berhasil"
      : "Tempelkan kartu Anda";
  const kindLabel = ATTENDANCE_TYPES.find(({ value }) => value === kind)?.label ?? "";

  const failed = Boolean(latest && !latest.ok && !processing);

  // Stasiun absensi: jam + mode masuk/pulang, panel tap kartu, lalu daftar hasil tap.
  return (
    <section aria-labelledby="attendance-title">
      <PageHeader
        id="attendance-title"
        eyebrow="Harian"
        title="Absensi"
        description={dateFormat.format(now)}
        actions={(
          <p className="flex items-center gap-2 text-[32px] font-bold leading-none tracking-[-0.03em] tabular-nums text-ink md:text-[40px]">
            <Clock3 size={22} aria-hidden="true" className="text-stone-400" />
            <time dateTime={now.toISOString()}>{clockFormat.format(now)}</time>
          </p>
        )}
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
          <div role="group" aria-label="Jenis absensi" className="grid grid-cols-2 gap-1 rounded-xl border border-stone-200 bg-white p-1">
            {ATTENDANCE_TYPES.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                aria-pressed={kind === value}
                onClick={() => setKind(value)}
                className={`flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-school-500 focus-visible:ring-offset-1 ${kind === value ? "bg-school-900 text-white" : "text-stone-600 hover:bg-stone-50 hover:text-ink"}`}
              >
                <span aria-hidden="true" className={`h-2 w-2 rounded-full ${value === "pulang" ? "bg-marigold-400" : kind === value ? "bg-school-300" : "bg-school-600"}`} />
                {label}
              </button>
            ))}
          </div>

          <div
            aria-busy={processing}
            className={`panel mt-4 flex flex-col items-center px-6 py-10 text-center md:py-14 ${failed ? "border-red-200 bg-red-50/60" : latest?.ok && !processing ? "border-school-200" : ""}`}
          >
            <div
              aria-hidden="true"
              className={`flex h-20 w-20 items-center justify-center rounded-2xl ${failed ? "bg-red-100 text-red-700" : latest?.ok && !processing ? "bg-school-100 text-school-800" : "bg-stone-100 text-stone-500"}`}
            >
              {processing ? (
                <LoaderCircle size={34} className="animate-spin" />
              ) : !latest ? (
                <div className="h-11 w-11"><ScannerIllustration /></div>
              ) : latest.ok ? (
                <Check size={36} strokeWidth={2} />
              ) : (
                <X size={34} strokeWidth={2} />
              )}
            </div>
            <p aria-live="polite" className={`mt-5 text-xl font-bold tracking-[-0.01em] md:text-2xl ${failed ? "text-red-800" : "text-ink"}`}>{status}</p>
            <p className={`mt-1.5 text-[13px] ${failed ? "text-red-800" : "text-stone-500"}`}>
              Mode <strong className={kind === "pulang" ? "text-marigold-700" : "text-school-800"}>{kindLabel}</strong> · siswa berikutnya bisa langsung tap
            </p>
          </div>
        </div>

        <aside className="min-w-0">
          <StatStrip
            items={[
              { label: "Berhasil sesi ini", value: tally.ok },
              { label: "Gagal sesi ini", value: tally.failed },
            ]}
          />

          <div className="panel mt-4 overflow-hidden">
            <h2 className="section-title border-b border-stone-100 px-4 py-3">Hasil tap terakhir</h2>
            {log.length > 0 ? (
              <ol aria-label="Hasil tap terakhir" className="divide-y divide-stone-100 text-left">
                {log.map((entry, index) => (
                  <li
                    key={entry.id}
                    role={index === 0 ? (entry.ok ? "status" : "alert") : undefined}
                    className={`px-4 py-3 ${index === 0 ? "" : "opacity-75"}`}
                  >
                    <p className="flex items-center justify-between gap-2">
                      <span className={`min-w-0 break-words text-sm font-semibold ${entry.ok ? "text-ink" : "text-red-800"}`}>
                        {entry.ok ? (typeof entry.name === "string" ? entry.name : entry.action) : "Gagal"}
                      </span>
                      <time dateTime={entry.at.toISOString()} className="shrink-0 text-xs tabular-nums text-stone-500">
                        {timeFormat.format(entry.at)}
                      </time>
                    </p>
                    <p className={`mt-0.5 text-[13px] leading-snug ${entry.ok ? "text-stone-500" : "text-red-700"}`}>
                      {entry.ok ? (
                        <>
                          <span className={`status-dot mr-1 align-middle ${entry.action === "Absen pulang" ? "text-marigold-700" : "text-school-700"}`}>{entry.action}</span>
                          — {entry.message}
                        </>
                      ) : entry.message}
                    </p>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="px-4 py-6 text-center text-[13px] text-stone-500">Belum ada kartu yang ditempelkan.</p>
            )}
          </div>
        </aside>
      </div>
    </section>
  );
}

function ScannerIllustration() {
  return (
    <svg
      viewBox="0 0 240 240"
      fill="none"
      className="h-full w-full"
      aria-hidden="true"
    >
      <path
        d="M35 80V42a7 7 0 0 1 7-7h38M160 35h38a7 7 0 0 1 7 7v38M205 160v38a7 7 0 0 1-7 7h-38M80 205H42a7 7 0 0 1-7-7v-38"
        stroke="currentColor"
        strokeWidth="13"
        strokeLinecap="round"
      />
      <path
        d="M65 95V65h110v30M65 145v30h110v-30"
        stroke="currentColor"
        strokeWidth="11"
      />
      <path d="M22 120h196" stroke="currentColor" strokeWidth="13" strokeLinecap="round" />
    </svg>
  );
}
