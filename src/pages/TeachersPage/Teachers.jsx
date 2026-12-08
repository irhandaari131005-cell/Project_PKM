import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  LoaderCircle,
  Pencil,
  Plus,
  Search,
  Trash2,
  UsersRound,
} from "lucide-react";
import { teachersApi, getTeacherError, TEACHER_STATUSES } from "../../services/teachers.js";
import { getTeacherCard, normalizeTeachersList } from "./teacherData.js";
import {
  Avatar,
  DialogHeader,
  EmptyState,
  LoadingState,
  PageHeader,
  Pagination,
  RequestError,
  SearchInput,
} from "../../components/ui.jsx";

const initialList = {
  items: [],
  loading: true,
  error: null,
  currentPage: 1,
  lastPage: 1,
  key: "",
};

export default function Teachers({ onTeacherCreated, canManage = false, currentUserId = null }) {
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({ search: "", page: 1 });
  const [list, setList] = useState(initialList);
  const [revision, setRevision] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  // Record guru yang sedang diedit (null = tidak ada form edit terbuka).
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
    teachersApi
      .list(query, { signal: controller.signal })
      .then((payload) => {
        if (controller.signal.aborted) return;
        const collection = normalizeTeachersList(payload, query.page);
        setList({ ...collection, key: queryKey, loading: false, error: null });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setList({
            ...initialList,
            key: queryKey,
            loading: false,
            error: getTeacherError(error),
          });
      });
    return () => controller.abort();
  }, [queryKey, revision]);

  const visible =
    list.key === queryKey && search.trim() === filters.search
      ? list
      : initialList;

  function submitSearch(event) {
    event.preventDefault();
    const value = search.trim();
    if (value === filters.search && filters.page === 1)
      setRevision((previous) => previous + 1);
    else setFilters({ search: value, page: 1 });
  }

  function teacherCreated(result) {
    setCreateOpen(false);
    setSuccess(result.message);
    setSearch("");
    setFilters({ search: "", page: 1 });
    setRevision((previous) => previous + 1);
    onTeacherCreated?.();
  }

  // Ubah/hapus: tetap di pencarian yang sama; setelah hapus kembali ke halaman 1.
  function teacherChanged(result, { deleted = false } = {}) {
    setEditing(null);
    setSuccess(result.message);
    if (deleted) setFilters((previous) => ({ ...previous, page: 1 }));
    setRevision((previous) => previous + 1);
    // Jumlah guru di Dashboard ikut diperbarui.
    onTeacherCreated?.();
  }

  return (
    <section aria-labelledby="teachers-title">
      <PageHeader
        id="teachers-title"
        eyebrow="Data Sekolah"
        title="Data Guru"
        description="Informasi tenaga pendidik untuk mendukung pengelolaan kegiatan belajar mengajar."
        actions={canManage && (
          <button
            type="button"
            aria-label="Tambah data guru"
            onClick={() => {
              setSuccess("");
              setCreateOpen(true);
            }}
            className="btn btn-primary"
          >
            <Plus size={17} aria-hidden="true" />
            Tambah Guru
          </button>
        )}
      />

      <form role="search" onSubmit={submitSearch} className="mb-4 md:max-w-md">
        <label htmlFor="teacher-search" className="sr-only">
          Cari nama atau NIP guru
        </label>
        <SearchInput
          icon={Search}
          id="teacher-search"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          autoComplete="off"
          placeholder="Cari nama atau NIP guru…"
          aria-invalid={Boolean(visible.error?.fields.search)}
          aria-describedby={
            visible.error?.fields.search ? "teacher-search-error" : undefined
          }
        />
        {visible.error?.fields.search && (
          <p id="teacher-search-error" className="field-error">
            {visible.error.fields.search}
          </p>
        )}
      </form>

      {success && (
        <p role="status" className="alert alert-success mb-4">
          {success}
        </p>
      )}

      <div className="panel overflow-hidden" aria-busy={visible.loading}>
        <div className="flex items-center justify-between border-b border-stone-100 px-4 py-3">
          <h2 className="section-title">Daftar Guru</h2>
          {!visible.loading && !visible.error && visible.lastPage > 1 && (
            <span className="text-xs tabular-nums text-stone-500">
              Halaman {visible.currentPage} / {visible.lastPage}
            </span>
          )}
        </div>
        {visible.loading ? (
          <LoadingState label="Memuat data guru..." />
        ) : visible.error ? (
          <div className="p-4">
            <RequestError
              message={visible.error.message}
              onRetry={() => setRevision((previous) => previous + 1)}
            />
          </div>
        ) : visible.items.length === 0 ? (
          <EmptyState icon={UsersRound} title={filters.search ? "Tidak ada guru yang cocok dengan pencarian." : "Belum ada data guru."}>
            {filters.search ? "Coba kata kunci lain, misalnya sebagian nama atau NIP." : canManage ? "Tambahkan guru pertama melalui tombol Tambah Guru." : null}
          </EmptyState>
        ) : (
          <>
            <div aria-hidden="true" className="hidden grid-cols-[minmax(0,2fr)_minmax(0,1fr)_110px_80px] gap-4 border-b border-stone-100 bg-stone-50/70 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-stone-500 md:grid">
              <span>Nama</span>
              <span>Mata Pelajaran</span>
              <span>Status</span>
              <span />
            </div>
            <ul aria-label="Daftar guru" className="divide-y divide-stone-100">
              {visible.items.map((record, index) => (
                <TeacherRow
                  key={`${record.id_guru ?? record.id ?? visible.currentPage}-${index}`}
                  record={record}
                  onEdit={canManage && (record.id_guru ?? record.id_user) != null ? () => {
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
          label="Halaman data guru"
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
        <TeacherModal
          onClose={() => setCreateOpen(false)}
          onSaved={teacherCreated}
        />
      )}
      {canManage && editing && (
        <TeacherModal
          record={editing}
          isSelf={currentUserId != null && String(editing.id_guru ?? editing.id_user) === String(currentUserId)}
          onClose={() => setEditing(null)}
          onSaved={(result) => teacherChanged(result)}
          onDeleted={(result) => teacherChanged(result, { deleted: true })}
        />
      )}
    </section>
  );
}

/** Satu baris guru: HP bertumpuk, desktop berbentuk kolom tabel. */
function TeacherRow({ record, onEdit }) {
  const teacher = getTeacherCard(record);
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-3 transition-colors hover:bg-stone-50/70 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_110px_80px] md:gap-4">
      <div className="flex min-w-0 items-center gap-3">
        <Avatar name={teacher.name} tone={teacher.active ? "green" : "gray"} />
        <div className="min-w-0">
          <h3 className="break-words text-sm font-semibold leading-snug text-ink">
            {teacher.name}
          </h3>
          <p className="text-[13px] text-stone-500">
            <span className="break-all tabular-nums">{teacher.identifierLabel}: {teacher.identifier}</span>
            <span className="block break-words md:hidden">{teacher.subject}</span>
          </p>
        </div>
      </div>
      <p className="hidden min-w-0 break-words text-sm text-stone-700 md:block">{teacher.subject}</p>
      <div className="flex flex-col items-end gap-1 md:contents">
        <span className={`status-dot md:justify-self-start ${teacher.active ? "text-school-700" : "text-stone-400"}`}>
          {teacher.status}
        </span>
        {onEdit ? (
          <button
            type="button"
            aria-label={`Edit guru ${teacher.name}`}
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

/** Form tambah guru, atau ubah + hapus bila `record` diberikan (khusus guru). */
function TeacherModal({ record = null, isSelf = false, onClose, onSaved, onDeleted }) {
  const editing = record !== null;
  // Backend mengirim has_account; data guru tanpa akun memakai UUID sementara sebagai id_guru.
  const hasAccount = editing && (isSelf || record.has_account === true);
  const prefix = editing ? "edit-teacher" : "create-teacher";
  const [values, setValues] = useState(() => editing ? {
    nama: fieldText(record.nama),
    nip: fieldText(record.nip),
    mata_pelajaran: fieldText(record.mata_pelajaran),
    sn: fieldText(record.sn),
    status: fieldText(record.status).toUpperCase() === "INACTIVE" ? "INACTIVE" : "ACTIVE",
  } : { nama: "", nip: "", mata_pelajaran: "", sn: "" });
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
      if (event.key === "Escape") {
        event.preventDefault();
        if (!pending.current) close.current();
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
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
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
        setError(getTeacherError(requestError, action));
      }
    }
  }

  const teacherId = editing ? record.id_guru ?? record.id_user : null;
  function submit(event) {
    event.preventDefault();
    run(
      (signal) => editing
        ? teachersApi.update(teacherId, values, { signal })
        : teachersApi.create(values, { signal }),
      onSaved,
      editing ? "update" : "save",
    );
  }

  function remove() {
    run((signal) => teachersApi.remove(teacherId, { signal }), onDeleted, "delete");
  }

  const formFields = [
    { name: "nama", label: "Nama guru", autoComplete: "name", required: true },
    { name: "nip", label: "NIP", autoComplete: "off", required: true },
    { name: "mata_pelajaran", label: "Mata pelajaran", autoComplete: "off", required: true },
    {
      name: "sn",
      label: hasAccount ? "Nomor kartu (SN)" : "Nomor kartu (SN, opsional)",
      autoComplete: "off",
      required: hasAccount,
    },
  ];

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
          title={editing ? "Edit Data Guru" : "Tambah Data Guru"}
          description={editing
            ? isSelf
              ? "Ini data guru milik akun Anda. Nama dan nomor kartu di akun ikut diperbarui."
              : hasAccount
                ? "Guru ini sudah punya akun login. Nama dan nomor kartu di akun ikut diperbarui."
                : "Guru ini belum punya akun login."
            : undefined}
          onClose={onClose}
          closeLabel={editing ? "Tutup form edit guru" : "Tutup form tambah guru"}
          closeDisabled={submitting}
        />
        <form onSubmit={submit} aria-busy={submitting}>
          <fieldset disabled={submitting} className="space-y-4">
            {formFields.map(({ name, label, autoComplete, required }) => (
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
                      : undefined
                  }
                  className="field-input"
                />
                {error?.fields[name] && (
                  <p id={`${prefix}-${name}-error`} className="field-error">
                    {error.fields[name]}
                  </p>
                )}
              </div>
            ))}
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
                  className="field-input"
                >
                  {TEACHER_STATUSES.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                </select>
                {error?.fields.status && <p className="field-error">{error.fields.status}</p>}
              </div>
            )}
          </fieldset>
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
                Hapus guru "{fieldText(record?.nama)}"?
              </p>
              <p className="mt-1 text-[13px] leading-relaxed">
                Akun login guru ini (jika ada) ikut dihapus. Kelas, jadwal, dan ekstrakurikuler yang
                memakai guru ini tetap ada, tetapi wali kelas/guru/pembinanya menjadi kosong.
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
              {editing && !isSelf && (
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
                disabled={submitting}
                className="btn btn-primary"
              >
                {submitting && (
                  <LoaderCircle size={15} className="animate-spin" aria-hidden="true" />
                )}
                {submitting ? "Menyimpan..." : editing ? "Simpan perubahan" : "Simpan guru"}
              </button>
            </div>
          )}
        </form>
      </section>
    </div>,
    document.body,
  );
}
