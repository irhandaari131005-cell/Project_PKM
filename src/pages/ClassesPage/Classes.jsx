import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Eye,
  LoaderCircle,
  Pencil,
  Plus,
  School,
  Search,
  Trash2,
  UsersRound,
} from "lucide-react";
import {
  classesApi,
  getClassError,
  getClassView,
} from "../../services/classes.js";
import {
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
const countLabel = (count) =>
  count == null ? "— Siswa" : `${count.toLocaleString("id-ID")} Siswa`;

export default function Classes({ canManage = false }) {
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({ search: "", page: 1 });
  const [list, setList] = useState(initialList);
  const [revision, setRevision] = useState(0);
  const [dialog, setDialog] = useState(null);
  const [success, setSuccess] = useState("");
  const queryKey = JSON.stringify(filters);

  useEffect(() => {
    if (search.trim() === filters.search) return;
    const timer = window.setTimeout(
      () => setFilters({ search: search.trim(), page: 1 }),
      300,
    );
    return () => window.clearTimeout(timer);
  }, [search, filters.search]);

  useEffect(() => {
    const controller = new AbortController();
    setList({ ...initialList, key: queryKey });
    classesApi
      .list(JSON.parse(queryKey), { signal: controller.signal })
      .then((collection) => {
        if (!controller.signal.aborted)
          setList({
            ...collection,
            loading: false,
            error: null,
            key: queryKey,
          });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setList({
            ...initialList,
            loading: false,
            error: getClassError(error),
            key: queryKey,
          });
      });
    return () => controller.abort();
  }, [queryKey, revision]);

  const visible =
    list.key === queryKey && search.trim() === filters.search
      ? list
      : initialList;
  function open(mode, id) {
    if (mode !== "detail" && !canManage) return;
    setSuccess("");
    setDialog({ mode, id });
  }
  function saved(result, created) {
    setDialog(null);
    setSuccess(result.message);
    if (created) {
      setSearch("");
      setFilters({ search: "", page: 1 });
    }
    setRevision((value) => value + 1);
  }
  function deleted(result) {
    setDialog(null);
    setSuccess(result.message);
    // Halaman terakhir bisa jadi kosong setelah data dihapus: kembali ke halaman 1.
    setFilters((value) => ({ ...value, page: 1 }));
    setRevision((value) => value + 1);
  }
  function submitSearch(event) {
    event.preventDefault();
    if (search.trim() === filters.search && filters.page === 1)
      setRevision((value) => value + 1);
    else setFilters({ search: search.trim(), page: 1 });
  }

  return (
    <section aria-labelledby="classes-title">
      <PageHeader
        id="classes-title"
        eyebrow="Data Sekolah"
        title="Data Kelas"
        description="Daftar kelas, jumlah siswa, dan wali kelas masing-masing."
        actions={canManage && (
          <button
            type="button"
            aria-label="Tambah data kelas"
            onClick={() => open("create")}
            className="btn btn-primary"
          >
            <Plus size={17} aria-hidden="true" />
            Tambah Kelas
          </button>
        )}
      />

      <form role="search" onSubmit={submitSearch} className="mb-4 md:max-w-md">
        <label htmlFor="class-search" className="sr-only">
          Cari nama kelas
        </label>
        <SearchInput
          icon={Search}
          id="class-search"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          autoComplete="off"
          placeholder="Cari nama kelas…"
          aria-invalid={Boolean(visible.error?.fields.search)}
          aria-describedby={
            visible.error?.fields.search ? "class-search-error" : undefined
          }
        />
        {visible.error?.fields.search && (
          <p id="class-search-error" className="field-error">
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
          <h2 className="section-title">Daftar Kelas</h2>
          {!visible.loading && !visible.error && visible.lastPage > 1 && (
            <span className="text-xs tabular-nums text-stone-500">
              Halaman {visible.currentPage} / {visible.lastPage}
            </span>
          )}
        </div>
        {visible.loading ? (
          <LoadingState label="Memuat data kelas..." />
        ) : visible.error ? (
          <div className="p-4">
            <RequestError
              message={visible.error.message}
              onRetry={() => setRevision((value) => value + 1)}
            />
          </div>
        ) : !visible.items.length ? (
          <EmptyState icon={School} title={filters.search ? "Tidak ada kelas yang cocok dengan pencarian." : "Belum ada data kelas."}>
            {filters.search ? "Coba kata kunci lain, misalnya sebagian nama kelas." : canManage ? "Tambahkan kelas pertama melalui tombol Tambah Kelas." : null}
          </EmptyState>
        ) : (
          <>
            <div aria-hidden="true" className="hidden grid-cols-[minmax(0,1.4fr)_110px_minmax(0,1.4fr)_170px] gap-4 border-b border-stone-100 bg-stone-50/70 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-stone-500 md:grid">
              <span>Kelas</span>
              <span>Siswa</span>
              <span>Wali Kelas</span>
              <span />
            </div>
            <ul aria-label="Daftar kelas" className="divide-y divide-stone-100">
              {visible.items.map((record) => {
                const item = getClassView(record);
                return (
                  <ClassRow
                    key={item.id}
                    item={item}
                    onDetail={() => open("detail", item.id)}
                    onEdit={canManage ? () => open("edit", item.id) : undefined}
                  />
                );
              })}
            </ul>
          </>
        )}
      </div>
      {!visible.loading && !visible.error && visible.lastPage > 1 && (
        <Pagination
          label="Halaman data kelas"
          page={visible.currentPage}
          lastPage={visible.lastPage}
          onPrevious={() =>
            setFilters((value) => ({
              ...value,
              page: visible.currentPage - 1,
            }))
          }
          onNext={() =>
            setFilters((value) => ({
              ...value,
              page: visible.currentPage + 1,
            }))
          }
        />
      )}
      {dialog && (canManage || dialog.mode === "detail") && (
        <ClassModal
          canManage={canManage}
          initialMode={dialog.mode}
          id={dialog.id}
          onClose={() => setDialog(null)}
          onSaved={saved}
          onDeleted={deleted}
        />
      )}
    </section>
  );
}

function ClassBadge({ size = "md" }) {
  const sizes = { md: "h-10 w-10", lg: "h-12 w-12" };
  return (
    <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-lg bg-school-50 text-school-700 ring-1 ring-inset ring-school-100 ${sizes[size]}`}>
      <School size={size === "lg" ? 22 : 18} strokeWidth={1.9} />
    </span>
  );
}

/** Satu baris kelas: HP bertumpuk, desktop berbentuk kolom tabel. */
function ClassRow({ item, onDetail, onEdit }) {
  return (
    <li className="grid grid-cols-1 gap-2 px-4 py-3 transition-colors hover:bg-stone-50/70 md:grid-cols-[minmax(0,1.4fr)_110px_minmax(0,1.4fr)_170px] md:items-center md:gap-4">
      <div className="flex min-w-0 items-center gap-3">
        <ClassBadge />
        <div className="min-w-0">
          <h2 className="break-words text-sm font-semibold leading-snug text-ink">
            {item.name}
          </h2>
          <p className="text-[13px] text-stone-500 md:hidden">
            <span className="tabular-nums">{countLabel(item.studentCount)}</span>
            <span className="break-words"> · Wali Kelas : {item.teacherName}</span>
          </p>
        </div>
      </div>
      <p className="hidden items-center gap-1.5 text-sm tabular-nums text-stone-700 md:flex">
        <UsersRound size={14} aria-hidden="true" className="text-stone-400" />
        {countLabel(item.studentCount)}
      </p>
      <p className="hidden min-w-0 break-words text-sm text-stone-700 md:block">
        <span className="sr-only">Wali Kelas : </span>
        {item.teacherName}
      </p>
      <div className="-mr-2 flex justify-end gap-1">
        <button
          type="button"
          aria-label={`Detail kelas ${item.name}`}
          onClick={onDetail}
          className="btn btn-ghost btn-sm"
        >
          <Eye size={14} aria-hidden="true" />
          Detail
        </button>
        {onEdit && <button
          type="button"
          aria-label={`Edit kelas ${item.name}`}
          onClick={onEdit}
          className="btn btn-ghost btn-sm"
        >
          <Pencil size={14} aria-hidden="true" />
          Edit
        </button>}
      </div>
    </li>
  );
}

function ClassModal({ initialMode, id, onClose, onSaved, onDeleted, canManage = false }) {
  const [mode, setMode] = useState(initialMode);
  const [record, setRecord] = useState(null);
  const [values, setValues] = useState({ nama_kelas: "", id_wali_kelas: "" });
  const [detail, setDetail] = useState({ loading: Boolean(id), error: null });
  const [teachers, setTeachers] = useState({
    items: [],
    loading: true,
    error: null,
  });
  const [detailRevision, setDetailRevision] = useState(0);
  const [teacherRevision, setTeacherRevision] = useState(0);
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
    dialog.current.focus();
    function handleKey(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        if (!pending.current) close.current();
      }
      if (event.key === "Tab") {
        const elements = [
          ...dialog.current.querySelectorAll(
            "button:not(:disabled), input:not(:disabled), select:not(:disabled)",
          ),
        ].filter((element) => !element.matches(":disabled"));
        const first = elements[0],
          last = elements.at(-1);
        if (!first) {
          event.preventDefault();
          dialog.current.focus();
        } else if (
          event.shiftKey &&
          (document.activeElement === first ||
            document.activeElement === dialog.current)
        ) {
          event.preventDefault();
          last.focus();
        } else if (
          !event.shiftKey &&
          (document.activeElement === last ||
            document.activeElement === dialog.current)
        ) {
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

  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    setDetail({ loading: true, error: null });
    classesApi
      .detail(id, { signal: controller.signal })
      .then((result) => {
        if (controller.signal.aborted) return;
        const item = getClassView(result.record);
        setRecord(result.record);
        setValues({ nama_kelas: item.name, id_wali_kelas: item.teacherId });
        setDetail({ loading: false, error: null });
      })
      .catch((requestError) => {
        if (!controller.signal.aborted)
          setDetail({ loading: false, error: getClassError(requestError) });
      });
    return () => controller.abort();
  }, [id, detailRevision]);

  const editing = mode !== "detail";
  useEffect(() => {
    if (!editing) return;
    const controller = new AbortController();
    setTeachers({ items: [], loading: true, error: null });
    classesApi
      .getTeachers({ signal: controller.signal })
      .then((items) => {
        if (!controller.signal.aborted)
          setTeachers({ items, loading: false, error: null });
      })
      .catch((requestError) => {
        if (!controller.signal.aborted)
          setTeachers({
            items: [],
            loading: false,
            error: getClassError(requestError),
          });
      });
    return () => controller.abort();
  }, [editing, teacherRevision]);

  useEffect(() => {
    if (editing && !detail.loading && !detail.error)
      dialog.current?.querySelector("input")?.focus();
  }, [editing, detail.loading, detail.error]);

  const current = record ? getClassView(record) : null;
  const missingTeacherId =
    current?.teacherName !== "—" && current?.teacherName && !current.teacherId;
  const teacherItems = [...teachers.items];
  if (
    current?.teacherId &&
    !teacherItems.some((item) => item.id === current.teacherId)
  ) {
    teacherItems.push({
      id: current.teacherId,
      name:
        current.teacherName === "—"
          ? "Wali kelas saat ini"
          : current.teacherName,
    });
  }

  async function submit(event) {
    event.preventDefault();
    if (!canManage) return;
    if (
      pending.current ||
      detail.loading ||
      detail.error ||
      teachers.loading ||
      teachers.error
    )
      return;
    if (missingTeacherId && !values.id_wali_kelas) {
      setError({
        message:
          "Pilih kembali wali kelas agar data penugasan tetap tersimpan.",
        fields: { id_wali_kelas: "Pilih wali kelas." },
      });
      return;
    }
    const controller = new AbortController();
    pending.current = controller;
    setSubmitting(true);
    setError(null);
    try {
      const result =
        mode === "create"
          ? await classesApi.create(values, { signal: controller.signal })
          : await classesApi.update(id, values, { signal: controller.signal });
      if (controller.signal.aborted) return;
      pending.current = null;
      setSubmitting(false);
      onSaved(result, mode === "create");
    } catch (requestError) {
      if (!controller.signal.aborted) {
        pending.current = null;
        setSubmitting(false);
        setError(getClassError(requestError, "save"));
      }
    }
  }

  async function remove() {
    if (!canManage || !id || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setSubmitting(true);
    setError(null);
    try {
      const result = await classesApi.remove(id, { signal: controller.signal });
      if (controller.signal.aborted) return;
      pending.current = null;
      setSubmitting(false);
      onDeleted?.(result);
    } catch (requestError) {
      if (!controller.signal.aborted) {
        pending.current = null;
        setSubmitting(false);
        setConfirmDelete(false);
        setError(getClassError(requestError, "delete"));
      }
    }
  }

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
        aria-labelledby="class-dialog-title"
        tabIndex={-1}
        className="dialog-panel"
      >
        <DialogHeader
          id="class-dialog-title"
          title={mode === "create"
            ? "Tambah Data Kelas"
            : mode === "edit"
              ? "Edit Data Kelas"
              : "Detail Kelas"}
          onClose={onClose}
          closeLabel="Tutup data kelas"
          closeDisabled={submitting}
        />
        {detail.loading ? (
          <LoadingState label="Memuat detail kelas..." />
        ) : detail.error ? (
          <RequestError
            message={detail.error.message}
            onRetry={() => setDetailRevision((value) => value + 1)}
          />
        ) : !editing && current ? (
          <>
            <div className="mb-4 flex items-center gap-3">
              <ClassBadge size="lg" />
              <h3 className="min-w-0 break-words text-xl font-bold tracking-[-0.01em]">
                {current.name}
              </h3>
            </div>
            <dl className="divide-y divide-stone-100 border-y border-stone-100 text-sm">
              <div className="grid gap-0.5 py-3 sm:grid-cols-[120px_1fr] sm:gap-4">
                <dt className="text-stone-500">Jumlah siswa</dt>
                <dd className="font-semibold tabular-nums">
                  {countLabel(current.studentCount)}
                </dd>
              </div>
              <div className="grid gap-0.5 py-3 sm:grid-cols-[120px_1fr] sm:gap-4">
                <dt className="text-stone-500">Wali kelas</dt>
                <dd className="break-words font-semibold">
                  {current.teacherName}
                </dd>
              </div>
            </dl>
            {canManage && <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setMode("edit")}
                className="btn btn-primary w-full sm:w-auto"
              >
                <Pencil size={15} aria-hidden="true" />
                Edit kelas
              </button>
            </div>}
          </>
        ) : (
          <form onSubmit={submit} aria-busy={submitting}>
            <fieldset disabled={submitting} className="space-y-4">
              <div>
                <label htmlFor="class-nama_kelas" className="field-label">
                  Nama kelas
                </label>
                <input
                  id="class-nama_kelas"
                  name="nama_kelas"
                  type="text"
                  required
                  autoComplete="off"
                  placeholder="Contoh: X AKL"
                  value={values.nama_kelas}
                  onChange={(event) =>
                    setValues((value) => ({
                      ...value,
                      nama_kelas: event.target.value,
                    }))
                  }
                  aria-invalid={Boolean(error?.fields.nama_kelas)}
                  aria-describedby={
                    error?.fields.nama_kelas
                      ? "class-nama_kelas-error"
                      : undefined
                  }
                  className="field-input"
                />
                <FieldError name="nama_kelas" error={error} />
              </div>
              <div>
                <label htmlFor="class-id_wali_kelas" className="field-label">
                  Wali kelas (opsional)
                </label>
                <select
                  id="class-id_wali_kelas"
                  name="id_wali_kelas"
                  disabled={teachers.loading || Boolean(teachers.error)}
                  value={values.id_wali_kelas}
                  onChange={(event) =>
                    setValues((value) => ({
                      ...value,
                      id_wali_kelas: event.target.value,
                    }))
                  }
                  aria-invalid={Boolean(error?.fields.id_wali_kelas)}
                  aria-describedby={
                    error?.fields.id_wali_kelas
                      ? "class-id_wali_kelas-error"
                      : undefined
                  }
                  className="field-input"
                >
                  <option value="">
                    {teachers.loading ? "Memuat guru..." : "Belum ditentukan"}
                  </option>
                  {teacherItems.map((teacher) => (
                    <option key={teacher.id} value={teacher.id}>
                      {teacher.name}
                    </option>
                  ))}
                </select>
                <FieldError name="id_wali_kelas" error={error} />
                {teachers.error && (
                  <RequestError
                    className="mt-2"
                    message={teachers.error.message}
                    onRetry={() => setTeacherRevision((value) => value + 1)}
                  />
                )}
                {!teachers.loading &&
                  !teachers.error &&
                  !teachers.items.length && (
                    <p className="field-hint">
                      Belum ada guru. Wali kelas dapat ditentukan setelah data
                      guru ditambahkan.
                    </p>
                  )}
              </div>
            </fieldset>
            {error && (
              <p role="alert" className="alert alert-error mt-4">
                {error.message}
              </p>
            )}
            {confirmDelete ? (
              <div
                role="alertdialog"
                aria-labelledby="class-delete-title"
                className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-red-900"
              >
                <p id="class-delete-title" className="text-sm font-semibold">
                  Hapus kelas "{current?.name}"?
                </p>
                <p className="mt-1 text-[13px] leading-relaxed">
                  Jadwal pelajaran kelas ini ikut terhapus. Kelas yang masih
                  memiliki siswa tidak dapat dihapus.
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
                    {submitting && (
                      <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
                    )}
                    {submitting ? "Menghapus..." : "Ya, hapus"}
                  </button>
                </div>
              </div>
            ) : (
            <div className="mt-6 flex items-center justify-end gap-2 border-t border-stone-100 pt-4">
              {mode === "edit" && id && (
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
                disabled={
                  submitting || teachers.loading || Boolean(teachers.error)
                }
                className="btn btn-primary"
              >
                {submitting && (
                  <LoaderCircle
                    size={15}
                    className="animate-spin"
                    aria-hidden="true"
                  />
                )}
                {submitting ? "Menyimpan..." : "Simpan kelas"}
              </button>
            </div>
            )}
          </form>
        )}
      </section>
    </div>,
    document.body,
  );
}

function FieldError({ name, error }) {
  return error?.fields[name] ? (
    <p id={`class-${name}-error`} className="field-error">
      {error.fields[name]}
    </p>
  ) : null;
}
