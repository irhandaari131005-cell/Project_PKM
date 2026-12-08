import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ContactRound,
  LoaderCircle,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { studentsApi, getStudentError, STUDENT_STATUSES } from "../../services/students.js";
import { formatCount } from "../DashboardPage/dashboardData.js";
import { getStudentCard, normalizeStudentsList } from "./studentData.js";
import {
  Avatar,
  DialogHeader,
  EmptyState,
  LoadingState,
  PageHeader,
  Pagination,
  RequestError,
  SearchInput,
  StatStrip,
} from "../../components/ui.jsx";

const initialList = {
  items: [],
  total: null,
  loading: true,
  error: null,
  currentPage: 1,
  lastPage: 1,
  key: "",
};

export default function Students({ initialTotal = null, onStudentCreated, canManage = false }) {
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({ search: "", page: 1 });
  const [list, setList] = useState(initialList);
  const [classes, setClasses] = useState({
    items: [],
    loading: true,
    error: null,
  });
  const [totals, setTotals] = useState({ students: null, classes: null });
  const [revision, setRevision] = useState(0);
  const [classesRevision, setClassesRevision] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  // Record siswa yang sedang diedit (null = tidak ada form edit terbuka).
  const [editing, setEditing] = useState(null);
  const [success, setSuccess] = useState("");
  const queryKey = JSON.stringify(filters);

  useEffect(() => {
    const value = search.trim();
    if (value === filters.search) return;
    const timer = window.setTimeout(
      () => setFilters({ search: value, page: 1 }),
      300,
    );
    return () => window.clearTimeout(timer);
  }, [search, filters.search]);

  useEffect(() => {
    const controller = new AbortController();
    const query = JSON.parse(queryKey);
    setList({ ...initialList, key: queryKey });
    studentsApi
      .list(query, { signal: controller.signal })
      .then((payload) => {
        if (controller.signal.aborted) return;
        const collection = normalizeStudentsList(payload, query.page);
        setList({ ...collection, key: queryKey, loading: false, error: null });
        setTotals((previous) => ({
          students:
            collection.summary.students ??
            (!query.search ? collection.total : null) ??
            previous.students,
          classes: collection.summary.classes ?? previous.classes,
        }));
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setList({
            ...initialList,
            key: queryKey,
            loading: false,
            error: getStudentError(error),
          });
      });
    return () => controller.abort();
  }, [queryKey, revision]);

  useEffect(() => {
    const controller = new AbortController();
    setClasses((previous) => ({ ...previous, loading: true, error: null }));
    studentsApi
      .getClasses({ signal: controller.signal })
      .then((items) => {
        if (!controller.signal.aborted)
          setClasses({ items, loading: false, error: null });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setClasses({
            items: [],
            loading: false,
            error: getStudentError(error),
          });
      });
    return () => controller.abort();
  }, [classesRevision]);

  const searchPending = search.trim() !== filters.search;
  const visible = list.key === queryKey && !searchPending ? list : initialList;
  const totalStudents = totals.students ?? initialTotal;
  const totalClasses =
    totals.classes ??
    (!classes.loading && !classes.error ? classes.items.length : null);

  function submitSearch(event) {
    event.preventDefault();
    const value = search.trim();
    if (value === filters.search && filters.page === 1)
      setRevision((previous) => previous + 1);
    else setFilters({ search: value, page: 1 });
  }

  function studentCreated(result) {
    setCreateOpen(false);
    setSuccess(result.message);
    setSearch("");
    setFilters({ search: "", page: 1 });
    setRevision((previous) => previous + 1);
    onStudentCreated?.();
  }

  // Ubah/hapus: tetap di pencarian yang sama; setelah hapus kembali ke halaman 1
  // agar tidak tertinggal di halaman yang sudah kosong.
  function studentChanged(result, { deleted = false } = {}) {
    setEditing(null);
    setSuccess(result.message);
    if (deleted) setFilters((previous) => ({ ...previous, page: 1 }));
    setRevision((previous) => previous + 1);
    // Jumlah siswa di Dashboard ikut diperbarui.
    onStudentCreated?.();
  }

  return (
    <section aria-labelledby="students-title">
      <PageHeader
        id="students-title"
        eyebrow="Data Sekolah"
        title="Data Siswa"
        description="Informasi lengkap siswa sebagai bagian dari administrasi sekolah."
        actions={canManage && (
          <button
            type="button"
            aria-label="Tambah data siswa"
            onClick={() => {
              setSuccess("");
              setCreateOpen(true);
            }}
            className="btn btn-primary"
          >
            <Plus size={17} aria-hidden="true" />
            Tambah Siswa
          </button>
        )}
      />

      <div className="mb-4 grid gap-3 md:grid-cols-[minmax(0,1fr)_320px] md:items-stretch">
        <form role="search" onSubmit={submitSearch} className="self-center">
          <label htmlFor="student-search" className="sr-only">
            Cari nama atau NIS siswa
          </label>
          <SearchInput
            icon={Search}
            id="student-search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            autoComplete="off"
            placeholder="Cari nama atau NIS siswa…"
            aria-invalid={Boolean(visible.error?.fields.search)}
            aria-describedby={
              visible.error?.fields.search ? "student-search-error" : undefined
            }
          />
          {visible.error?.fields.search && (
            <p id="student-search-error" className="field-error">
              {visible.error.fields.search}
            </p>
          )}
        </form>
        <StatStrip
          items={[
            { label: "Total Siswa", value: formatCount(totalStudents) },
            { label: "Total Kelas", value: formatCount(totalClasses) },
          ]}
        />
      </div>

      {success && (
        <p role="status" className="alert alert-success mb-4">
          {success}
        </p>
      )}
      {classes.error && (
        <RequestError
          className="mb-4"
          message="Daftar kelas belum dapat dimuat."
          onRetry={() => setClassesRevision((previous) => previous + 1)}
        />
      )}

      <div className="panel overflow-hidden" aria-busy={visible.loading}>
        <div className="flex items-center justify-between border-b border-stone-100 px-4 py-3">
          <h2 className="section-title">Daftar Siswa</h2>
          {!visible.loading && !visible.error && visible.lastPage > 1 && (
            <span className="text-xs tabular-nums text-stone-500">
              Halaman {visible.currentPage} / {visible.lastPage}
            </span>
          )}
        </div>
        {visible.loading ? (
          <LoadingState label="Memuat data siswa..." />
        ) : visible.error ? (
          <div className="p-4">
            <RequestError
              message={visible.error.message}
              onRetry={() => setRevision((previous) => previous + 1)}
            />
          </div>
        ) : visible.items.length === 0 ? (
          <EmptyState icon={ContactRound} title={filters.search ? "Tidak ada siswa yang cocok dengan pencarian." : "Belum ada data siswa."}>
            {filters.search ? "Coba kata kunci lain, misalnya sebagian nama atau NIS." : canManage ? "Tambahkan siswa pertama melalui tombol Tambah Siswa." : null}
          </EmptyState>
        ) : (
          <>
            <div aria-hidden="true" className="hidden grid-cols-[minmax(0,2fr)_minmax(0,1fr)_110px_80px] gap-4 border-b border-stone-100 bg-stone-50/70 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-stone-500 md:grid">
              <span>Nama</span>
              <span>Kelas</span>
              <span>Status</span>
              <span />
            </div>
            <ul className="divide-y divide-stone-100">
              {visible.items.map((record, index) => (
                <StudentRow
                  key={`${record.id_siswa ?? record.id ?? visible.currentPage}-${index}`}
                  record={record}
                  classes={classes.items}
                  onEdit={canManage && record.id_siswa != null ? () => {
                    setSuccess("");
                    setEditing(record);
                  } : undefined}
                />
              ))}
            </ul>
          </>
        )}
      </div>
      {!visible.loading && !visible.error && visible.lastPage > 1 && (
        <Pagination
          label="Halaman data siswa"
          page={visible.currentPage}
          lastPage={visible.lastPage}
          onPrevious={() =>
            setFilters((previous) => ({
              ...previous,
              page: visible.currentPage - 1,
            }))
          }
          onNext={() =>
            setFilters((previous) => ({
              ...previous,
              page: visible.currentPage + 1,
            }))
          }
        />
      )}
      {canManage && createOpen && (
        <StudentModal
          classes={classes}
          onRetryClasses={() => setClassesRevision((previous) => previous + 1)}
          onClose={() => setCreateOpen(false)}
          onSaved={studentCreated}
        />
      )}
      {canManage && editing && (
        <StudentModal
          record={editing}
          classes={classes}
          onRetryClasses={() => setClassesRevision((previous) => previous + 1)}
          onClose={() => setEditing(null)}
          onSaved={(result) => studentChanged(result)}
          onDeleted={(result) => studentChanged(result, { deleted: true })}
        />
      )}
    </section>
  );
}

/** Satu baris siswa: HP bertumpuk, desktop berbentuk kolom tabel. */
function StudentRow({ record, classes, onEdit }) {
  const student = getStudentCard(record, classes);
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-3 transition-colors hover:bg-stone-50/70 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_110px_80px] md:gap-4">
      <div className="flex min-w-0 items-center gap-3">
        <Avatar name={student.name} tone={student.active ? "green" : "gray"} />
        <div className="min-w-0">
          <h3 className="break-words text-sm font-semibold leading-snug text-ink">
            {student.name}
          </h3>
          <p className="text-[13px] text-stone-500">
            <span className="break-all tabular-nums">{student.identifierLabel}: {student.identifier}</span>
            <span className="block break-words md:hidden">{student.className}</span>
          </p>
        </div>
      </div>
      <p className="hidden min-w-0 break-words text-sm text-stone-700 md:block">{student.className}</p>
      <div className="flex flex-col items-end gap-1 md:contents">
        <span className={`status-dot md:justify-self-start ${student.active ? "text-school-700" : "text-stone-400"}`}>
          {student.status}
        </span>
        {onEdit ? (
          <button
            type="button"
            aria-label={`Edit siswa ${student.name}`}
            onClick={onEdit}
            className="btn btn-ghost btn-sm -mr-2 md:justify-self-end"
          >
            <Pencil size={14} aria-hidden="true" />
            Edit
          </button>
        ) : (
          <span className="hidden md:block" />
        )}
      </div>
    </li>
  );
}

function fieldText(value) {
  return typeof value === "string" ? value : typeof value === "number" ? String(value) : "";
}

/** Form tambah siswa, atau ubah + hapus bila `record` diberikan (khusus guru). */
function StudentModal({ record = null, classes, onRetryClasses, onClose, onSaved, onDeleted }) {
  const editing = record !== null;
  // Backend mengirim has_account; data lama tanpa penanda dianggap berakun bila id_user terisi.
  const hasAccount = editing && (typeof record.has_account === "boolean"
    ? record.has_account
    : fieldText(record.id_user).trim() !== "");
  const prefix = editing ? "edit-student" : "create-student";
  const [values, setValues] = useState(() => editing ? {
    nama_siswa: fieldText(record.nama_siswa),
    nis: fieldText(record.nis),
    id_kelas: fieldText(record.id_kelas),
    sn: fieldText(record.sn),
    status: fieldText(record.status).toUpperCase() === "INACTIVE" ? "INACTIVE" : "ACTIVE",
  } : { nama_siswa: "", nis: "", id_kelas: "", sn: "" });
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const pending = useRef(null);
  const dialog = useRef(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.current?.querySelector("input")?.focus();
    function handleKey(event) {
      if (event.key === "Escape" && !pending.current) {
        event.preventDefault();
        close.current();
      }
      if (event.key === "Tab") {
        const focusable = [
          ...dialog.current.querySelectorAll(
            "button:not(:disabled), input:not(:disabled), select:not(:disabled)",
          ),
        ];
        const first = focusable[0];
        const last = focusable.at(-1);
        if (!first) {
          event.preventDefault();
          dialog.current.focus();
          return;
        }
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    }
    document.addEventListener("keydown", handleKey);
    return () => {
      pending.current?.abort();
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = previousOverflow;
      if (previousFocus?.isConnected)
        previousFocus.focus({ preventScroll: true });
    };
  }, []);

  async function run(task, onDone, action) {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setSubmitting(true);
    setError(null);
    try {
      const result = await task(controller.signal);
      if (controller.signal.aborted) return;
      pending.current = null;
      setSubmitting(false);
      onDone(result);
    } catch (requestError) {
      if (!controller.signal.aborted) {
        pending.current = null;
        setSubmitting(false);
        setConfirmDelete(false);
        setError(getStudentError(requestError, action));
      }
    }
  }

  function submit(event) {
    event.preventDefault();
    run(
      (signal) => editing
        ? studentsApi.update(record.id_siswa, values, { signal })
        : studentsApi.create(values, { signal }),
      onSaved,
      editing ? "update" : "save",
    );
  }

  function remove() {
    run((signal) => studentsApi.remove(record.id_siswa, { signal }), onDeleted, "delete");
  }

  const textFields = [
    { name: "nama_siswa", label: "Nama siswa", autoComplete: "name", required: true },
    { name: "nis", label: "NIS", autoComplete: "off", required: true },
    {
      name: "sn",
      label: hasAccount ? "Nomor kartu (SN)" : "Nomor kartu (SN, opsional)",
      autoComplete: "off",
      required: hasAccount,
      hint: hasAccount ? "Dipakai untuk absensi dan Lupa password akun siswa ini." : undefined,
    },
  ];
  const title = editing ? "Edit Data Siswa" : "Tambah Data Siswa";

  return createPortal(
    <div
      className="dialog-backdrop animate-school-fade-in"
      onClick={(event) => {
        if (event.target === event.currentTarget && !pending.current) onClose();
      }}
    >
      <section
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${prefix}-title`}
        tabIndex={-1}
        className="dialog-panel"
      >
        <DialogHeader
          id={`${prefix}-title`}
          title={title}
          description={editing
            ? hasAccount ? "Siswa ini sudah punya akun login. Nama dan nomor kartu di akun ikut diperbarui." : "Siswa ini belum punya akun login."
            : undefined}
          onClose={onClose}
          closeLabel={editing ? "Tutup form edit siswa" : "Tutup form tambah siswa"}
          closeDisabled={submitting}
        />
        <form onSubmit={submit} aria-busy={submitting}>
          <fieldset disabled={submitting} className="space-y-4">
            {textFields.map(({ name, label, autoComplete, required, hint }) => (
              <div key={name}>
                <label htmlFor={`${prefix}-${name}`} className="field-label">
                  {label}
                </label>
                <input
                  id={`${prefix}-${name}`}
                  name={name}
                  type="text"
                  required={required}
                  autoComplete={autoComplete}
                  value={values[name]}
                  onChange={(event) =>
                    setValues((previous) => ({
                      ...previous,
                      [name]: event.target.value,
                    }))
                  }
                  aria-invalid={Boolean(error?.fields[name])}
                  aria-describedby={
                    error?.fields[name]
                      ? `${prefix}-${name}-error`
                      : hint ? `${prefix}-${name}-hint` : undefined
                  }
                  className="field-input"
                />
                {error?.fields[name] ? (
                  <p id={`${prefix}-${name}-error`} className="field-error">
                    {error.fields[name]}
                  </p>
                ) : hint ? (
                  <p id={`${prefix}-${name}-hint`} className="field-hint">{hint}</p>
                ) : null}
              </div>
            ))}
            <div>
              <label htmlFor={`${prefix}-id_kelas`} className="field-label">
                Kelas
              </label>
              <select
                id={`${prefix}-id_kelas`}
                name="id_kelas"
                required
                disabled={classes.loading || classes.items.length === 0}
                value={values.id_kelas}
                onChange={(event) =>
                  setValues((previous) => ({
                    ...previous,
                    id_kelas: event.target.value,
                  }))
                }
                aria-invalid={Boolean(error?.fields.id_kelas)}
                aria-describedby={
                  error?.fields.id_kelas
                    ? `${prefix}-id_kelas-error`
                    : undefined
                }
                className="field-input"
              >
                <option value="">
                  {classes.loading ? "Memuat kelas..." : "Pilih kelas"}
                </option>
                {classes.items.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
              {error?.fields.id_kelas && (
                <p id={`${prefix}-id_kelas-error`} className="field-error">
                  {error.fields.id_kelas}
                </p>
              )}
            </div>
            {editing && (
              <div>
                <label htmlFor={`${prefix}-status`} className="field-label">
                  Status
                </label>
                <select
                  id={`${prefix}-status`}
                  name="status"
                  value={values.status}
                  onChange={(event) => setValues((previous) => ({ ...previous, status: event.target.value }))}
                  aria-invalid={Boolean(error?.fields.status)}
                  aria-describedby={`${prefix}-status-hint`}
                  className="field-input"
                >
                  {STUDENT_STATUSES.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                </select>
                <p id={`${prefix}-status-hint`} className={error?.fields.status ? "field-error" : "field-hint"}>
                  {error?.fields.status || "Siswa nonaktif (lulus/pindah) tidak bisa melakukan absensi."}
                </p>
              </div>
            )}
          </fieldset>
          {classes.error && (
            <RequestError
              className="mt-4"
              message="Daftar kelas belum dapat dimuat."
              onRetry={onRetryClasses}
            />
          )}
          {!classes.loading && !classes.error && !classes.items.length && (
            <p className="alert alert-warning mt-4">
              Belum ada kelas yang dapat dipilih. Hubungi pengelola sekolah.
            </p>
          )}
          {error && (
            <p role="alert" className="alert alert-error mt-4">
              {error.message}
            </p>
          )}
          {confirmDelete ? (
            <div
              role="alertdialog"
              aria-labelledby={`${prefix}-delete-title`}
              className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-red-900"
            >
              <p id={`${prefix}-delete-title`} className="text-sm font-semibold">
                Hapus siswa "{fieldText(record?.nama_siswa)}"?
              </p>
              <p className="mt-1 text-[13px] leading-relaxed">
                {hasAccount
                  ? "Akun login siswa ini juga akan dihapus. Siswa yang sudah punya riwayat absensi tidak dapat dihapus; ubah statusnya menjadi Nonaktif."
                  : "Data yang dihapus tidak dapat dikembalikan."}
              </p>
              <div className="mt-3 flex justify-end gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setConfirmDelete(false)}
                  className="btn btn-secondary btn-sm"
                >
                  Tidak
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={remove}
                  className="btn btn-danger btn-sm"
                >
                  {submitting && <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />}
                  {submitting ? "Menghapus..." : "Ya, hapus"}
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-6 flex items-center justify-end gap-2 border-t border-stone-100 pt-4">
              {editing && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    setError(null);
                    setConfirmDelete(true);
                  }}
                  className="btn btn-danger-outline mr-auto px-3"
                >
                  <Trash2 size={15} aria-hidden="true" />
                  Hapus
                </button>
              )}
              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                className="btn btn-secondary"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting || classes.loading || !classes.items.length}
                className="btn btn-primary"
              >
                {submitting && (
                  <LoaderCircle size={15} className="animate-spin" aria-hidden="true" />
                )}
                {submitting ? "Menyimpan..." : editing ? "Simpan perubahan" : "Simpan siswa"}
              </button>
            </div>
          )}
        </form>
      </section>
    </div>,
    document.body,
  );
}
