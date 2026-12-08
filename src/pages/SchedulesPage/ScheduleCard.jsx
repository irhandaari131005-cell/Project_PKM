import { DoorOpen, Eye, Pencil, UserRound, UsersRound } from "lucide-react";
import { dayLabel } from "../../services/activityApi.js";

/** Satu jadwal pelajaran dibaca seperti agenda: jam di kiri, pelajaran + guru/kelas/ruangan di kanan. */
export default function ScheduleCard({ item, onDetail, onEdit }) {
  return (
    <li>
      <article aria-label={`Jadwal ${item.title}`} className="panel flex h-full flex-col p-4">
        <div className="flex flex-1 gap-4">
          <p className="w-12 shrink-0 text-sm font-bold tabular-nums text-ink">
            {item.start || "—"}
            <span className="block text-xs font-medium text-stone-400">{item.end || "—"}</span>
          </p>
          <div className="min-w-0 flex-1 border-l border-stone-200 pl-4">
            <h2 className="break-words text-[15px] font-semibold leading-snug text-ink">{item.title}</h2>
            <p className="mt-0.5 text-xs font-medium text-school-600">{dayLabel(item.hari)}</p>
            <dl className="mt-2 space-y-1 text-[13px] text-stone-500">
              <div>
                <dt className="sr-only">Guru</dt>
                <dd className="flex items-start gap-2"><UserRound size={14} aria-hidden="true" className="mt-0.5 shrink-0 text-stone-400" /><span className="break-words">{item.teacherName || "—"}</span></dd>
              </div>
              <div>
                <dt className="sr-only">Kelas</dt>
                <dd className="flex items-start gap-2"><UsersRound size={14} aria-hidden="true" className="mt-0.5 shrink-0 text-stone-400" /><span className="break-words">{item.className || "—"}</span></dd>
              </div>
              {item.location && (
                <div>
                  <dt className="sr-only">Ruangan</dt>
                  <dd className="flex items-start gap-2"><DoorOpen size={14} aria-hidden="true" className="mt-0.5 shrink-0 text-stone-400" /><span className="break-words">{item.location}</span></dd>
                </div>
              )}
            </dl>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-end gap-1 border-t border-stone-100 pt-3">
          {/* Tanpa onEdit (akun siswa) tombol edit tidak ditampilkan. */}
          {onEdit && (
            <button type="button" aria-label={`Edit ${item.title}`} onClick={onEdit} className="btn btn-ghost btn-sm">
              <Pencil size={14} aria-hidden="true" />
              Edit
            </button>
          )}
          <button type="button" aria-label={`Detail ${item.title}`} onClick={onDetail} className="btn btn-secondary btn-sm">
            <Eye size={14} aria-hidden="true" />
            Detail
          </button>
        </div>
      </article>
    </li>
  );
}
