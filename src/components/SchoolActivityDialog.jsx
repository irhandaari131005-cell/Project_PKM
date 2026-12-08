import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LoaderCircle, Pencil, Trash2 } from "lucide-react";
import { classesApi } from "../services/classes.js";
import { attendanceHistoryApi } from "../services/attendanceHistory.js";
import { getActivityError } from "../services/activityApi.js";
import { ActivityError, ActivityFacts, ActivityLoading } from "./SchoolActivityContent.jsx";
import ActivityPhotosInput from "./ActivityPhotosInput.jsx";
import { DialogHeader } from "./ui.jsx";

export default function ActivityDialog({ config, initialMode, id, onClose, onSaved, onDeleted, canManage = false }) {
  const [mode, setMode] = useState(initialMode);
  const [record, setRecord] = useState(null);
  const [values, setValues] = useState(config.initialValues);
  const [detail, setDetail] = useState({ loading: Boolean(id), error: null });
  const [options, setOptions] = useState({ loading: true, error: null, teachers: [], classes: [] });
  const [detailRevision, setDetailRevision] = useState(0);
  const [optionsRevision, setOptionsRevision] = useState(0);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const pending = useRef(null), dialog = useRef(null), close = useRef(onClose);
  close.current = onClose;
  // Akun siswa selalu mode lihat saja, apa pun mode yang diminta.
  const editing = canManage && mode !== "detail";

  useEffect(() => {
    const previousFocus = document.activeElement, previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.current.focus();
    function handleKey(event) {
      if (event.key === "Escape") { event.preventDefault(); if (!pending.current) close.current(); }
      if (event.key === "Tab") {
        const controls = [...dialog.current.querySelectorAll("button, input, select, textarea")].filter((element) => !element.matches(":disabled"));
        const first = controls[0], last = controls.at(-1);
        if (!first) { event.preventDefault(); dialog.current.focus(); }
        else if (event.shiftKey && [first, dialog.current].includes(document.activeElement)) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && [last, dialog.current].includes(document.activeElement)) { event.preventDefault(); first.focus(); }
      }
    }
    document.addEventListener("keydown", handleKey);
    return () => {
      pending.current?.abort();
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = previousOverflow;
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    setDetail({ loading: true, error: null });
    config.api.detail(id, { signal: controller.signal }).then((result) => {
      if (controller.signal.aborted) return;
      setRecord(result.record);
      setValues(config.toValues(config.view(result.record)));
      setDetail({ loading: false, error: null });
    }).catch((requestError) => {
      if (!controller.signal.aborted) setDetail({ loading: false, error: getActivityError(requestError) });
    });
    return () => controller.abort();
  }, [config, id, detailRevision]);

  useEffect(() => {
    if (!editing) return;
    const controller = new AbortController();
    setOptions({ loading: true, error: null, teachers: [], classes: [] });
    async function load() {
      const results = await Promise.allSettled([
        classesApi.getTeachers({ signal: controller.signal }),
        config.withClass ? attendanceHistoryApi.getClasses({ signal: controller.signal }) : Promise.resolve([]),
      ]);
      if (controller.signal.aborted) return;
      const failure = results.find((result) => result.status === "rejected");
      setOptions({ loading: false, error: failure ? getActivityError(failure.reason) : null,
        teachers: results[0].status === "fulfilled" ? results[0].value : [],
        classes: results[1].status === "fulfilled" ? results[1].value : [],
      });
    }
    load();
    return () => controller.abort();
  }, [config.withClass, editing, optionsRevision]);

  useEffect(() => {
    if (editing && !detail.loading && !detail.error) dialog.current?.querySelector("input, select")?.focus();
  }, [editing, detail.loading, detail.error]);

  const item = record ? config.view(record) : null;
  async function submit(event) {
    event.preventDefault();
    if (pending.current || detail.loading || detail.error || options.loading || options.error) return;
    if (!event.currentTarget.reportValidity()) return;
    const controller = new AbortController();
    pending.current = controller;
    setSubmitting(true);
    setError(null);
    try {
      if (mode === "create") await config.api.create(values, { signal: controller.signal });
      else await config.api.update(id, values, { signal: controller.signal });
      if (controller.signal.aborted) return;
      pending.current = null;
      setSubmitting(false);
      onSaved(mode === "create");
    } catch (requestError) {
      if (!controller.signal.aborted) { pending.current = null; setSubmitting(false); setError(getActivityError(requestError, "save")); }
    }
  }

  async function remove() {
    if (pending.current || !id || !canManage) return;
    const controller = new AbortController();
    pending.current = controller;
    setSubmitting(true);
    setError(null);
    try {
      await config.api.remove(id, { signal: controller.signal });
      if (controller.signal.aborted) return;
      pending.current = null;
      setSubmitting(false);
      onDeleted?.();
    } catch (requestError) {
      if (!controller.signal.aborted) {
        pending.current = null;
        setSubmitting(false);
        setConfirmDelete(false);
        setError(getActivityError(requestError, "delete"));
      }
    }
  }

  const statusLabel = item?.status === "ACTIVE" ? "Aktif" : item?.status === "INACTIVE" ? "Nonaktif" : item?.status;
  return createPortal(
    <div className="dialog-backdrop animate-school-fade-in" onClick={(event) => { if (event.target === event.currentTarget && !pending.current) onClose(); }}>
      <section ref={dialog} role="dialog" aria-modal="true" aria-labelledby={`${config.key}-dialog-title`} tabIndex={-1} className="dialog-panel sm:max-w-[480px]">
        <DialogHeader
          id={`${config.key}-dialog-title`}
          title={`${mode === "create" ? "Tambah" : mode === "edit" ? "Edit" : "Detail"} ${config.title}`}
          onClose={onClose}
          closeLabel={`Tutup ${config.title}`}
          closeDisabled={submitting}
        />
        {detail.loading ? <ActivityLoading /> : detail.error ? <ActivityError message={detail.error.message} onRetry={() => setDetailRevision((value) => value + 1)} /> : !editing && item ? <>
          <div className="mb-4 flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-school-50 text-school-700"><config.Icon size={20} aria-hidden="true" /></span>
            <div className="min-w-0">
              <h3 className="break-words text-lg font-bold leading-snug">{item.title}</h3>
              {item.status && <p className={`status-dot mt-0.5 ${item.status === "ACTIVE" ? "text-school-700" : "text-stone-400"}`}>Status: {statusLabel}</p>}
            </div>
          </div>
          {item.photos?.length > 0 && <div aria-label="Foto kegiatan tersimpan" className="mb-4 grid grid-cols-2 gap-2">{item.photos.map((photo, position) => <img key={`${photo.id}-${position}`} src={photo.url} alt={photo.caption || `Foto kegiatan ${position + 1}`} className="aspect-[2/1] w-full rounded-lg object-cover" />)}</div>}
          <ActivityFacts item={item} withClass={config.withClass} />
          {item.description && <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-relaxed text-stone-700">{item.description}</p>}
          {canManage && <div className="mt-6 flex justify-end border-t border-stone-100 pt-4"><button type="button" onClick={() => setMode("edit")} className="btn btn-primary"><Pencil size={15} aria-hidden="true" />Edit {config.title}</button></div>}
        </> : !editing ? null : <form onSubmit={submit} aria-busy={submitting}>
          <fieldset disabled={submitting} className="space-y-4">
            {config.fields.map((field) => {
              const inputId = `${config.key}-${field.name}`;
              const choices = field.source ? [...options[field.source]] : [...(field.options || [])];
              const currentName = item && field.currentName?.(item);
              if (field.type === "select" && values[field.name] && !choices.some((choice) => choice.id === values[field.name])) choices.push({ id: values[field.name], name: currentName || "Pilihan saat ini" });
              const props = { id: inputId, name: field.name, required: field.required || Boolean(field.source && currentName && item && !config.toValues(item)[field.name]), value: values[field.name], onChange: (event) => setValues((previous) => ({ ...previous, [field.name]: event.target.value })), "aria-invalid": Boolean(error?.fields[field.name]), "aria-describedby": error?.fields[field.name] ? `${inputId}-error` : undefined, className: "field-input" };
              return <div key={field.name}>
                <label htmlFor={inputId} className="field-label">{field.label}{field.required ? "" : <span className="font-normal text-stone-400"> (opsional)</span>}</label>
                {field.type === "photos" ? <ActivityPhotosInput id={inputId} files={values.foto} existingPhotos={item?.photos || []} removedIds={values.hapus_foto} disabled={submitting}
                  error={error?.fields.foto} onChange={({ files, removedIds }) => setValues((previous) => ({ ...previous, foto: files, hapus_foto: removedIds }))} /> : field.type === "select" ? <select {...props} disabled={Boolean(field.source && (options.loading || options.error))}>
                  <option value="">{field.source && options.loading ? "Memuat pilihan..." : field.required ? `Pilih ${field.label.toLowerCase()}` : "Belum ditentukan"}</option>
                  {choices.map((choice) => <option key={choice.id} value={choice.id}>{choice.name}</option>)}
                </select> : field.type === "textarea" ? <textarea {...props} rows={3} /> : <input {...props} type={field.type || "text"} step={field.type === "time" ? 60 : undefined} autoComplete="off" />}
                {field.type !== "photos" && error?.fields[field.name] && <p id={`${inputId}-error`} className="field-error">{error.fields[field.name]}</p>}
              </div>;
            })}
          </fieldset>
          {options.loading && <p role="status" className="mt-4 text-[13px] text-stone-500">Memuat pilihan guru{config.withClass ? " dan kelas" : ""}...</p>}
          {options.error && <div className="mt-4"><ActivityError message={`Pilihan form: ${options.error.message}`} onRetry={() => setOptionsRevision((value) => value + 1)} /></div>}
          {error && <p role="alert" className="alert alert-error mt-4">{Object.entries(error.fields).some(([field]) => !config.fields.some((item) => item.name === field)) ? Object.values(error.fields).join(" ") : error.message}</p>}
          {confirmDelete ? <div role="alertdialog" aria-labelledby={`${config.key}-delete-title`} className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-red-900">
            <p id={`${config.key}-delete-title`} className="text-sm font-semibold">Hapus {config.title.toLowerCase()} "{item?.title}"?</p>
            <p className="mt-1 text-[13px]">Data yang dihapus tidak dapat dikembalikan.</p>
            <div className="mt-3 flex justify-end gap-2">
              <button type="button" disabled={submitting} onClick={() => setConfirmDelete(false)} className="btn btn-secondary btn-sm">Tidak</button>
              <button type="button" disabled={submitting} onClick={remove} className="btn btn-danger btn-sm">{submitting && <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />}{submitting ? "Menghapus..." : "Ya, hapus"}</button>
            </div>
          </div> : <div className="mt-6 flex items-center justify-end gap-2 border-t border-stone-100 pt-4">
            {mode === "edit" && id && <button type="button" disabled={submitting} onClick={() => { setError(null); setConfirmDelete(true); }} className="btn btn-danger-outline mr-auto px-3"><Trash2 size={15} aria-hidden="true" />Hapus</button>}
            <button type="button" disabled={submitting} onClick={onClose} className="btn btn-secondary">Batal</button>
            <button type="submit" disabled={submitting || options.loading || Boolean(options.error)} className="btn btn-primary">{submitting && <LoaderCircle size={15} className="animate-spin" aria-hidden="true" />}{submitting ? "Menyimpan..." : "Simpan"}</button>
          </div>}
        </form>}
      </section>
    </div>, document.body,
  );
}
