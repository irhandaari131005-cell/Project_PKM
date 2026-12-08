import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Eye, EyeOff, LoaderCircle, X } from "lucide-react";
import { forgotPassword, getForgotPasswordError } from "../../services/auth.js";

/**
 * Reset password tanpa login: cocokkan username + nomor kartu (SN) yang dipakai saat registrasi
 * (PATCH /api/forgot_password). Setelah berhasil, pengguna login dengan password baru.
 */
export default function ForgotPasswordDialog({ initialUsername = "", onClose, onReset }) {
  const [values, setValues] = useState({ username: initialUsername, sn: "", newPassword: "", confirmPassword: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const pending = useRef(null);
  const dialog = useRef(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.current?.querySelector(values.username ? "#forgot-sn" : "#forgot-username")?.focus();
    function handleKey(event) {
      if (event.key === "Escape" && !pending.current) {
        event.preventDefault();
        close.current();
      }
    }
    document.addEventListener("keydown", handleKey);
    return () => {
      pending.current?.abort();
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = previousOverflow;
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
    // Fokus awal cukup sekali saat dialog dibuka.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function set(name, value) {
    setValues((previous) => ({ ...previous, [name]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setSubmitting(true);
    setError(null);
    try {
      await forgotPassword(values, { signal: controller.signal });
      if (controller.signal.aborted) return;
      pending.current = null;
      onReset(values.username.trim());
    } catch (caught) {
      if (!controller.signal.aborted) {
        pending.current = null;
        setSubmitting(false);
        setError(getForgotPasswordError(caught));
      }
    }
  }

  const fieldError = (name) => (error?.field === name ? error.message : "");
  const fields = [
    { name: "username", label: "Username", autoComplete: "username", type: "text" },
    { name: "sn", label: "Nomor kartu (SN)", autoComplete: "off", type: "text", hint: "Nomor kartu yang dipakai saat mendaftar." },
    { name: "newPassword", label: "Password baru", autoComplete: "new-password", type: showPassword ? "text" : "password", hint: "Minimal 8 karakter." },
    { name: "confirmPassword", label: "Konfirmasi password baru", autoComplete: "new-password", type: showPassword ? "text" : "password" },
  ];

  return createPortal(
    <div
      className="dialog-backdrop z-[100] animate-school-fade-in"
      onClick={(event) => {
        if (event.target === event.currentTarget && !pending.current) onClose();
      }}
    >
      <section
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="forgot-password-title"
        aria-describedby="forgot-password-description"
        className="dialog-panel sm:max-w-[420px]"
      >
        <div className="mb-5 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="forgot-password-title" className="text-lg font-bold tracking-[-0.01em]">Lupa Password</h2>
            <p id="forgot-password-description" className="mt-1 text-[13px] leading-relaxed text-stone-500">
              Masukkan username dan nomor kartu (SN) yang dipakai saat mendaftar, lalu buat password baru.
            </p>
          </div>
          <button type="button" aria-label="Tutup lupa password" disabled={submitting} onClick={onClose} className="icon-btn -mr-1.5 -mt-1">
            <X size={20} />
          </button>
        </div>
        <form onSubmit={submit} noValidate aria-busy={submitting}>
          <fieldset disabled={submitting} className="space-y-4">
            {fields.map(({ name, label, hint, ...props }) => {
              const id = `forgot-${name}`;
              const message = fieldError(name);
              return (
                <div key={name}>
                  <label htmlFor={id} className="field-label">{label}</label>
                  <input
                    id={id}
                    name={name}
                    required
                    autoCapitalize="none"
                    spellCheck={false}
                    value={values[name]}
                    onChange={(event) => set(name, event.target.value)}
                    aria-invalid={Boolean(message)}
                    aria-describedby={message ? `${id}-error` : hint ? `${id}-hint` : undefined}
                    className="field-input"
                    {...props}
                  />
                  {message ? (
                    <p id={`${id}-error`} className="field-error">{message}</p>
                  ) : hint ? (
                    <p id={`${id}-hint`} className="field-hint">{hint}</p>
                  ) : null}
                </div>
              );
            })}
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="btn btn-ghost btn-sm -ml-3"
            >
              {showPassword ? <EyeOff size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />}
              {showPassword ? "Sembunyikan password" : "Tampilkan password"}
            </button>
          </fieldset>
          {error && !error.field && (
            <p role="alert" className="alert alert-error mt-4">{error.message}</p>
          )}
          {error?.field && <p role="alert" className="sr-only">{error.message}</p>}
          <div className="mt-6 flex justify-end gap-2 border-t border-stone-100 pt-4">
            <button type="button" disabled={submitting} onClick={onClose} className="btn btn-secondary">
              Batal
            </button>
            <button type="submit" disabled={submitting} className="btn btn-primary">
              {submitting && <LoaderCircle size={15} className="animate-spin" aria-hidden="true" />}
              {submitting ? "Memproses..." : "Reset password"}
            </button>
          </div>
        </form>
      </section>
    </div>,
    document.body,
  );
}
