import { CalendarDays, Clock3, MapPin, UserRound, UsersRound } from "lucide-react";
import { dayLabel } from "../services/activityApi.js";
import { LoadingState, RequestError } from "./ui.jsx";

/** Rincian kegiatan (dipakai di dialog detail): ikon kecil + label + nilai. */
export function ActivityFacts({ item, withClass }) {
  const rows = [
    withClass && { Icon: UsersRound, label: "Kelas", value: item.className || "—" },
    { Icon: UserRound, label: withClass ? "Guru" : "Pembina", value: item.teacherName || "—" },
    { Icon: CalendarDays, label: "Hari", value: dayLabel(item.hari) },
    { Icon: Clock3, label: "Waktu", value: `${item.start || "—"} – ${item.end || "—"} WIB`, numeric: true },
    { Icon: MapPin, label: withClass ? "Ruangan" : "Lokasi", value: item.location || "Lokasi belum ditentukan" },
    !withClass && { Icon: UsersRound, label: "Anggota", value: `${item.members == null ? "—" : item.members.toLocaleString("id-ID")} anggota`, numeric: true },
  ].filter(Boolean);
  return (
    <dl className="divide-y divide-stone-100 rounded-lg border border-stone-200">
      {rows.map(({ Icon, label, value, numeric }) => (
        <div key={label} className="flex items-start gap-3 px-3 py-2.5">
          <dt className="flex w-24 shrink-0 items-center gap-2 text-[13px] text-stone-500">
            <Icon size={15} aria-hidden="true" className="shrink-0 text-stone-400" />
            {label}
          </dt>
          <dd className={`min-w-0 break-words text-sm font-medium text-ink ${numeric ? "tabular-nums" : ""}`}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ActivityLoading() {
  return <LoadingState label="Memuat data..." />;
}

export function ActivityError({ message, onRetry }) {
  return <RequestError message={message} onRetry={onRetry} />;
}
