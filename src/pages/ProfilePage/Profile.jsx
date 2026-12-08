import { useEffect, useRef, useState } from "react";
import { Camera, LoaderCircle, Pencil, Trash2 } from "lucide-react";
import { getProfileView } from "../DashboardPage/dashboardData.js";
import {
  PROFILE_PHOTO_HINT,
  getProfileError,
  getProfileFormValues,
  profileApi,
  validateProfilePhoto,
} from "../../services/profile.js";
import { LoadingState, PageHeader, RequestError, initialsOf } from "../../components/ui.jsx";

/**
 * Halaman "Profil Saya": lihat dan ubah profil sendiri (guru & siswa).
 * Data diambil dari /api/profile; SN, tipe, dan status hanya ditampilkan.
 */
export default function Profile({ profile: sessionProfile = {}, onProfileUpdated }) {
  const [state, setState] = useState({ loading: true, error: null, data: null });
  const [revision, setRevision] = useState(0);
  const [editing, setEditing] = useState(false);
  const [success, setSuccess] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setState((previous) => ({ ...previous, loading: true, error: null }));
    profileApi.get({ signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) setState({ loading: false, error: null, data }); })
      .catch((error) => { if (!controller.signal.aborted) setState({ loading: false, error: getProfileError(error), data: null }); });
    return () => controller.abort();
  }, [revision]);

  // Selama memuat, tampilkan data sesi (nama/tipe) agar halaman tidak kosong.
  const user = getProfileView(state.data ?? sessionProfile);

  function handleSaved(data) {
    setState({ loading: false, error: null, data });
    setEditing(false);
    setSuccess("Profil berhasil diperbarui.");
    onProfileUpdated?.(data);
  }

  return (
    <section aria-labelledby="profile-title">
      <PageHeader
        id="profile-title"
        eyebrow="Akun"
        title={editing ? "Edit Profil" : "Profil Saya"}
        description="Kelola informasi data diri Anda"
        actions={!editing && state.data && (
          <button
            type="button"
            onClick={() => { setSuccess(""); setEditing(true); }}
            className="btn btn-primary"
          >
            <Pencil size={15} aria-hidden="true" />
            Edit Profil
          </button>
        )}
      />

      {state.loading && !state.data && (
        <div className="panel mb-4"><LoadingState label="Memuat profil..." /></div>
      )}
      {state.error && (
        <RequestError className="mb-4" message={state.error.message} onRetry={() => setRevision((value) => value + 1)} />
      )}
      {success && !editing && <p role="status" className="alert alert-success mb-4">{success}</p>}

      {editing && state.data ? (
        <ProfileForm profile={state.data} onCancel={() => setEditing(false)} onSaved={handleSaved} />
      ) : (
        <ProfileDetails user={user} />
      )}
    </section>
  );
}

function ProfilePhoto({ src, name, size = 96 }) {
  const [failed, setFailed] = useState(null);
  const style = { width: size, height: size };
  return src && failed !== src ? (
    <img src={src} alt="Foto profil" onError={() => setFailed(src)} style={style} className="shrink-0 rounded-full border border-stone-200 object-cover" />
  ) : (
    <span
      role="img"
      aria-label="Foto profil belum tersedia"
      style={{ ...style, fontSize: Math.round(size / 2.8) }}
      className="flex shrink-0 items-center justify-center rounded-full bg-marigold-100 font-bold text-marigold-700"
    >
      {initialsOf(name)}
    </span>
  );
}

function ProfileDetails({ user }) {
  return (
    <div className="grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)] lg:items-start">
      <section aria-label="Identitas" className="panel flex items-center gap-4 p-5 lg:flex-col lg:py-8 lg:text-center">
        <ProfilePhoto src={user.photo} name={user.name} />
        <div className="min-w-0">
          <p className="break-words text-lg font-bold leading-snug tracking-[-0.01em]">{user.name || "-"}</p>
          <p className="mt-0.5 break-all text-[13px] tabular-nums text-stone-500">{user.identifier || "-"}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2 lg:justify-center">
            {user.typeLabel && <span className="tag">{user.typeLabel}</span>}
            {user.status && (
              <span className={`status-dot ${user.status === "Aktif" ? "text-school-700" : "text-stone-500"}`}>{user.status}</span>
            )}
          </div>
        </div>
      </section>
      <div className="grid gap-4">
        <DetailPanel title="Informasi Pribadi">
          <ProfileRow label="Nomor Identitas" value={user.identifier} />
          <ProfileRow label="Nama" value={user.name} />
          <ProfileRow label="Tempat tanggal lahir" value={user.birthDate} />
          <ProfileRow label="Tipe" value={user.typeLabel} />
          {user.type === "siswa" && <ProfileRow label="Kelas" value={user.className} />}
          <ProfileRow label="Status" value={user.status} />
        </DetailPanel>
        <DetailPanel title="Informasi Kontak">
          <ProfileRow label="Alamat" value={user.address} />
          <ProfileRow label="No Telp" value={user.phone} />
        </DetailPanel>
      </div>
    </div>
  );
}

function DetailPanel({ title, children }) {
  return (
    <section className="panel overflow-hidden">
      <h2 className="section-title border-b border-stone-100 px-5 py-3">{title}</h2>
      <dl className="divide-y divide-stone-100">{children}</dl>
    </section>
  );
}

function ProfileRow({ label, value }) {
  return (
    <div className="grid gap-0.5 px-5 py-3 sm:grid-cols-[180px_minmax(0,1fr)] sm:gap-4">
      {/* ":" tersembunyi menjaga teks "Label:Nilai" yang dipakai tes E2E. */}
      <dt className="text-[13px] text-stone-500">{label}<span className="sr-only">:</span></dt>
      <dd className={`whitespace-pre-line break-words text-sm ${value ? "font-medium text-ink" : "text-stone-400"}`}>{value || "-"}</dd>
    </div>
  );
}

function ProfileForm({ profile, onCancel, onSaved }) {
  const [values, setValues] = useState(() => getProfileFormValues(profile));
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [preview, setPreview] = useState("");
  const request = useRef(null);
  const fileInput = useRef(null);

  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    if (!values.foto) { setPreview(""); return undefined; }
    const url = URL.createObjectURL(values.foto);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [values.foto]);

  const currentPhoto = preview || (values.hapus_foto ? "" : profile.foto_url);
  const fieldError = (name) => error?.fields?.[name];

  function set(name, value) {
    setValues((previous) => ({ ...previous, [name]: value }));
  }

  function choosePhoto(event) {
    const file = event.target.files?.[0] ?? null;
    event.target.value = "";
    if (!file) return;
    const message = validateProfilePhoto(file);
    if (message) {
      setError({ message: "Periksa kembali foto yang dipilih.", fields: { foto: message } });
      return;
    }
    setError(null);
    setValues((previous) => ({ ...previous, foto: file, hapus_foto: false }));
  }

  function removePhoto() {
    setValues((previous) => ({ ...previous, foto: null, hapus_foto: Boolean(profile.foto_url) }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;
    const controller = new AbortController();
    request.current = controller;
    setSubmitting(true);
    setError(null);
    try {
      const saved = await profileApi.update(values, { signal: controller.signal });
      if (!controller.signal.aborted) onSaved(saved);
    } catch (caught) {
      if (!controller.signal.aborted) setError(getProfileError(caught, "save"));
    } finally {
      if (!controller.signal.aborted) setSubmitting(false);
      request.current = null;
    }
  }

  const fields = [
    { name: "nama", label: "Nama", required: true, autoComplete: "name", maxLength: 100 },
    { name: "tempat_lahir", label: "Tempat lahir", maxLength: 100 },
    { name: "tanggal_lahir", label: "Tanggal lahir", type: "date", max: new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date()), min: "1900-01-01" },
    { name: "no_telp", label: "No telp", type: "tel", autoComplete: "tel", inputMode: "tel", placeholder: "08xxxxxxxxxx", maxLength: 20 },
  ];

  return (
    <form onSubmit={handleSubmit} noValidate className="panel overflow-hidden" aria-busy={submitting}>
      <div className="grid gap-6 p-5 md:grid-cols-[220px_minmax(0,1fr)] md:p-6">
        <div className="flex flex-col items-center gap-3 md:border-r md:border-stone-100 md:pr-6">
          <ProfilePhoto src={currentPhoto} name={values.nama} size={112} />
          <div className="flex flex-wrap justify-center gap-2">
            <button type="button" disabled={submitting} onClick={() => fileInput.current?.click()} className="btn btn-secondary btn-sm">
              <Camera size={14} aria-hidden="true" /> {currentPhoto ? "Ganti foto" : "Pilih foto"}
            </button>
            {currentPhoto && (
              <button type="button" disabled={submitting} onClick={removePhoto} className="btn btn-danger-outline btn-sm">
                <Trash2 size={14} aria-hidden="true" /> Hapus foto
              </button>
            )}
          </div>
          <input ref={fileInput} id="profile-photo" type="file" accept="image/jpeg,image/webp,.jpg,.jpeg,.webp" onChange={choosePhoto} className="sr-only" aria-label="Pilih foto profil" aria-describedby="profile-photo-hint" />
          <p id="profile-photo-hint" className="field-hint mt-0 text-center">{PROFILE_PHOTO_HINT}</p>
          {fieldError("foto") && <p className="field-error mt-0 text-center">{fieldError("foto")}</p>}
        </div>

        <div className="min-w-0 space-y-4">
          {error && <p role="alert" className="alert alert-error">{error.message}</p>}

          <ReadOnlyRow label="Nomor Identitas" value={profile.sn} note="Hubungi admin sekolah untuk mengubah." />

          <div className="grid gap-4 sm:grid-cols-2">
            {fields.map(({ name, label, required, ...props }) => (
              <div key={name} className={name === "nama" ? "sm:col-span-2" : ""}>
                <label htmlFor={`profile-${name}`} className="field-label">{label}{required && <span className="text-red-600"> *</span>}</label>
                <input
                  id={`profile-${name}`}
                  type={props.type || "text"}
                  {...props}
                  required={required}
                  disabled={submitting}
                  value={values[name]}
                  onChange={(event) => set(name, event.target.value)}
                  aria-invalid={Boolean(fieldError(name))}
                  aria-describedby={fieldError(name) ? `profile-${name}-error` : undefined}
                  className="field-input [color-scheme:light]"
                />
                {fieldError(name) && <p id={`profile-${name}-error`} className="field-error">{fieldError(name)}</p>}
              </div>
            ))}
          </div>

          <div>
            <label htmlFor="profile-alamat" className="field-label">Alamat</label>
            <textarea
              id="profile-alamat"
              rows={3}
              maxLength={255}
              disabled={submitting}
              value={values.alamat}
              onChange={(event) => set("alamat", event.target.value)}
              aria-invalid={Boolean(fieldError("alamat"))}
              aria-describedby={fieldError("alamat") ? "profile-alamat-error" : undefined}
              className="field-input"
            />
            {fieldError("alamat") && <p id="profile-alamat-error" className="field-error">{fieldError("alamat")}</p>}
          </div>
        </div>
      </div>

      <div className="flex justify-end gap-2 border-t border-stone-100 bg-stone-50/60 px-5 py-4 md:px-6">
        <button type="button" onClick={onCancel} disabled={submitting} className="btn btn-secondary">Batal</button>
        <button type="submit" disabled={submitting} className="btn btn-primary">
          {submitting && <LoaderCircle size={15} className="animate-spin" aria-hidden="true" />}
          {submitting ? "Menyimpan..." : "Simpan"}
        </button>
      </div>
    </form>
  );
}

function ReadOnlyRow({ label, value, note }) {
  return (
    <div>
      <p className="field-label">{label}</p>
      <p className="flex h-11 items-center rounded-lg border border-stone-200 bg-stone-100 px-3 text-[15px] tabular-nums text-stone-600">{value || "-"}</p>
      <p className="field-hint">{note}</p>
    </div>
  );
}
