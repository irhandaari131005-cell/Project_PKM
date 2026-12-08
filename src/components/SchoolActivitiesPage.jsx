import { useEffect, useState } from "react";
import { CalendarDays, Eye, MapPin, Pencil, Plus, Search, UserRound, UsersRound } from "lucide-react";
import { attendanceHistoryApi } from "../services/attendanceHistory.js";
import { dayLabel, getActivityError, SCHOOL_DAYS } from "../services/activityApi.js";
import ActivityDialog from "./SchoolActivityDialog.jsx";
import { ActivityError, ActivityLoading } from "./SchoolActivityContent.jsx";
import { EmptyState, PageHeader, Pagination, SearchInput } from "./ui.jsx";

const initialList = { items: [], loading: true, error: null, currentPage: 1, lastPage: 1, key: "" };

export default function SchoolActivitiesPage({ config, canManage = false }) {
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({ search: "", hari: "", ...(config.withClass ? { id_kelas: "" } : {}), page: 1 });
  const [list, setList] = useState(initialList);
  const [revision, setRevision] = useState(0);
  const [classRevision, setClassRevision] = useState(0);
  const [classes, setClasses] = useState({ items: [], loading: config.withClass, error: null });
  const [dialog, setDialog] = useState(null);
  const [success, setSuccess] = useState("");
  const queryKey = JSON.stringify(filters);

  useEffect(() => {
    if (search.trim() === filters.search) return;
    const timer = window.setTimeout(() => setFilters((value) => ({ ...value, search: search.trim(), page: 1 })), 300);
    return () => window.clearTimeout(timer);
  }, [search, filters.search]);

  useEffect(() => {
    const controller = new AbortController();
    setList({ ...initialList, key: queryKey });
    config.api.list(JSON.parse(queryKey), { signal: controller.signal }).then((collection) => {
      if (!controller.signal.aborted) setList({ ...collection, loading: false, error: null, key: queryKey });
    }).catch((error) => {
      if (!controller.signal.aborted) setList({ ...initialList, loading: false, error: getActivityError(error), key: queryKey });
    });
    return () => controller.abort();
  }, [config, queryKey, revision]);

  useEffect(() => {
    if (!config.withClass) return;
    const controller = new AbortController();
    setClasses({ items: [], loading: true, error: null });
    attendanceHistoryApi.getClasses({ signal: controller.signal }).then((items) => {
      if (!controller.signal.aborted) setClasses({ items, loading: false, error: null });
    }).catch((error) => {
      if (!controller.signal.aborted) setClasses({ items: [], loading: false, error: getActivityError(error) });
    });
    return () => controller.abort();
  }, [config.withClass, classRevision]);

  const visible = list.key === queryKey && search.trim() === filters.search ? list : initialList;
  function filter(name, value) {
    setFilters((previous) => ({ ...previous, [name]: value, search: search.trim(), page: 1 }));
  }
  // Siswa hanya melihat detail; tambah/ubah/hapus khusus guru (backend juga menolak dengan 403).
  function open(mode, id) {
    if (mode !== "detail" && !canManage) return;
    setSuccess("");
    setDialog({ mode, id });
  }
  function deleted() {
    setDialog(null);
    setSuccess(`${config.title} berhasil dihapus.`);
    // Halaman terakhir bisa jadi kosong setelah data dihapus: kembali ke halaman 1.
    setFilters((value) => ({ ...value, page: 1 }));
    setRevision((value) => value + 1);
  }
  function saved(created) {
    setDialog(null);
    setSuccess(`${config.title} berhasil ${created ? "ditambahkan" : "diperbarui"}.`);
    if (created) {
      setSearch("");
      setFilters({ search: "", hari: "", ...(config.withClass ? { id_kelas: "" } : {}), page: 1 });
    }
    setRevision((value) => value + 1);
  }
  function submitSearch(event) {
    event.preventDefault();
    if (filters.search === search.trim() && filters.page === 1) setRevision((value) => value + 1);
    else filter("search", search.trim());
  }

  return (
    <section aria-labelledby={`${config.key}-title`}>
      <PageHeader
        id={`${config.key}-title`}
        eyebrow="Kegiatan"
        title={config.title}
        description={config.subtitle}
        actions={canManage && (
          <button type="button" aria-label={`Tambah ${config.title}`} onClick={() => open("create")} className="btn btn-primary">
            <Plus size={17} aria-hidden="true" />
            Tambah {config.title}
          </button>
        )}
      />
      {config.Carousel && <div className="mb-5"><config.Carousel revision={revision} paused={Boolean(dialog)} /></div>}

      <div className="mb-4 space-y-3">
        <form role="search" onSubmit={submitSearch}>
          <label htmlFor={`${config.key}-search`} className="sr-only">{config.searchLabel}</label>
          <SearchInput icon={Search} id={`${config.key}-search`} type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={config.searchLabel} autoComplete="off" />
        </form>
        <div className={`grid gap-3 ${config.withClass ? "grid-cols-2 md:max-w-lg" : "max-w-[240px]"}`}>
          <div>
            <label htmlFor={`${config.key}-day`} className="field-label">Hari</label>
            <select id={`${config.key}-day`} value={filters.hari} onChange={(event) => filter("hari", event.target.value)} className="field-input">
              <option value="">Semua hari</option>
              {SCHOOL_DAYS.map((day) => <option key={day.value} value={day.value}>{day.label}</option>)}
            </select>
          </div>
          {config.withClass && <div>
            <label htmlFor={`${config.key}-class`} className="field-label">Kelas</label>
            <select id={`${config.key}-class`} value={filters.id_kelas} disabled={classes.loading || Boolean(classes.error)} onChange={(event) => filter("id_kelas", event.target.value)} className="field-input">
              <option value="">{classes.loading ? "Memuat kelas..." : "Semua kelas"}</option>
              {classes.items.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </div>}
        </div>
        {classes.error && <ActivityError message={`Pilihan kelas: ${classes.error.message}`} onRetry={() => setClassRevision((value) => value + 1)} />}
      </div>

      {success && <p role="status" className="alert alert-success mb-4">{success}</p>}
      <div aria-busy={visible.loading}>
        {visible.loading ? <div className="panel"><ActivityLoading /></div> : visible.error ? <ActivityError message={Object.values(visible.error.fields)[0] || visible.error.message} onRetry={() => setRevision((value) => value + 1)} /> : !visible.items.length ? (
          <div className="panel">
            <EmptyState icon={config.Icon} title={filters.search || filters.hari || filters.id_kelas ? "Tidak ada data yang cocok dengan filter." : `Belum ada data ${config.title.toLowerCase()}.`} />
          </div>
        ) : <ul aria-label={`Daftar ${config.title}`} className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {visible.items.map((record) => {
            const item = config.view(record);
            if (config.Card) return <config.Card key={item.id} item={item} onDetail={() => open("detail", item.id)} onEdit={canManage ? () => open("edit", item.id) : undefined} />;
            const statusLabel = item.status === "ACTIVE" ? "Aktif" : item.status === "INACTIVE" ? "Nonaktif" : item.status;
            return <li key={item.id} className="panel flex flex-col p-4">
              <div className="flex flex-1 gap-4">
                <p className="w-12 shrink-0 text-sm font-bold tabular-nums text-ink">
                  {item.start || "—"}
                  <span className="block text-xs font-medium text-stone-400">{item.end || "—"}</span>
                </p>
                <div className="min-w-0 flex-1 border-l border-stone-200 pl-4">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="min-w-0 break-words text-[15px] font-semibold leading-snug text-ink">{item.title}</h2>
                    {item.status && <span className={`status-dot mt-0.5 shrink-0 ${item.status === "ACTIVE" ? "text-school-700" : "text-stone-400"}`}>{statusLabel}</span>}
                  </div>
                  <ul className="mt-2 space-y-1 text-[13px] text-stone-500">
                    <li className="flex items-center gap-2"><CalendarDays size={14} aria-hidden="true" className="shrink-0 text-stone-400" />{dayLabel(item.hari)}</li>
                    <li className="flex items-start gap-2"><UserRound size={14} aria-hidden="true" className="mt-0.5 shrink-0 text-stone-400" /><span className="break-words">{config.withClass ? "Guru" : "Pembina"}: {item.teacherName || "—"}</span></li>
                    <li className="flex items-start gap-2"><MapPin size={14} aria-hidden="true" className="mt-0.5 shrink-0 text-stone-400" /><span className="break-words">{item.location || "Lokasi belum ditentukan"}</span></li>
                    {!config.withClass && <li className="flex items-center gap-2 tabular-nums"><UsersRound size={14} aria-hidden="true" className="shrink-0 text-stone-400" />{item.members == null ? "—" : item.members.toLocaleString("id-ID")} anggota</li>}
                  </ul>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-end gap-1 border-t border-stone-100 pt-3">
                {canManage && <button type="button" aria-label={`Edit ${item.title}`} onClick={() => open("edit", item.id)} className="btn btn-ghost btn-sm"><Pencil size={14} aria-hidden="true" />Edit</button>}
                <button type="button" aria-label={`Detail ${item.title}`} onClick={() => open("detail", item.id)} className="btn btn-secondary btn-sm"><Eye size={14} aria-hidden="true" />Detail</button>
              </div>
            </li>;
          })}
        </ul>}
      </div>
      {!visible.loading && !visible.error && visible.lastPage > 1 && (
        <Pagination
          label={`Halaman ${config.title}`}
          page={visible.currentPage}
          lastPage={visible.lastPage}
          onPrevious={() => setFilters((value) => ({ ...value, page: visible.currentPage - 1 }))}
          onNext={() => setFilters((value) => ({ ...value, page: visible.currentPage + 1 }))}
        />
      )}
      {dialog && <ActivityDialog config={config} canManage={canManage} initialMode={dialog.mode} id={dialog.id} onClose={() => setDialog(null)} onSaved={saved} onDeleted={deleted} />}
    </section>
  );
}
