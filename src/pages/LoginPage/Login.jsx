import { useEffect, useRef, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { APP_ROUTES } from "../../routes.js";
import {
  authApi,
  getLoginError,
  getRegisterError,
  LOGIN_ROLES,
  REGISTER_ROLES,
  normalizeLoginResponse,
} from "../../services/auth.js";
import ForgotPasswordDialog from "./ForgotPasswordDialog.jsx";

// EDIT DI SINI: teks dan lokasi gambar pada halaman login.
const LOGIN_CONTENT = {
  title: "Selamat datang",
  schoolName: "SMK Dharma Karya",
  logo: `${import.meta.env.BASE_URL}logodhakar.png`,
  background: `${import.meta.env.BASE_URL}bglogin.png`,
};

export default function Login({ isRegister = false, onNavigate, onSuccess }) {
  const [nama, setNama] = useState("");
  const [type, setType] = useState("guru");
  const [username, setUsername] = useState("");
  const [sn, setSn] = useState("");
  const [idKelas, setIdKelas] = useState("");
  const [classes, setClasses] = useState([]);
  const [loadingClasses, setLoadingClasses] = useState(false);
  const [classLoadError, setClassLoadError] = useState("");
  const [classRetryCount, setClassRetryCount] = useState(0);
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState({ message: "", fields: {} });
  const [success, setSuccess] = useState("");
  const [forgotOpen, setForgotOpen] = useState(false);
  const pendingRequest = useRef(null);
  const registrationCompleted = useRef(false);
  const roles = isRegister ? REGISTER_ROLES : LOGIN_ROLES;
  const requiresClass = isRegister && type === "siswa";
  const classSelectionUnavailable = requiresClass && (loadingClasses || Boolean(classLoadError) || classes.length === 0);

  useEffect(() => () => pendingRequest.current?.abort(), []);

  useEffect(() => {
    pendingRequest.current?.abort();
    pendingRequest.current = null;
    setSubmitting(false);
    setPassword("");
    setPasswordConfirmation("");
    setIdKelas("");
    setError({ message: "", fields: {} });
    setType((current) => isRegister && !REGISTER_ROLES.some((role) => role.value === current)
      ? REGISTER_ROLES[0].value
      : current);
    setSuccess(!isRegister && registrationCompleted.current
      ? "Registrasi berhasil. Silakan login menggunakan akun baru Anda."
      : "");
    registrationCompleted.current = false;
  }, [isRegister]);

  useEffect(() => {
    if (!requiresClass) return;
    const controller = new AbortController();
    setLoadingClasses(true);
    setClassLoadError("");
    authApi.getClasses({ signal: controller.signal })
      .then((options) => {
        if (controller.signal.aborted) return;
        setClasses(options);
        setIdKelas((current) => options.some((option) => option.id === current) ? current : "");
      })
      .catch(() => {
        if (!controller.signal.aborted) setClassLoadError("Daftar kelas belum dapat dimuat. Silakan coba lagi.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingClasses(false);
      });
    return () => controller.abort();
  }, [requiresClass, classRetryCount]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (pendingRequest.current) return;

    const controller = new AbortController();
    pendingRequest.current = controller;
    setSubmitting(true);
    setError({ message: "", fields: {} });
    setSuccess("");

    try {
      if (isRegister) {
        // authApi.register() sudah memakai Axios dari services/api.js.
        await authApi.register(
          {
            nama,
            username,
            sn,
            type,
            id_kelas: idKelas,
            password,
            password_confirmation: passwordConfirmation,
          },
          { signal: controller.signal },
        );

        if (controller.signal.aborted) return;
        setNama("");
        setSn("");
        setIdKelas("");
        setPasswordConfirmation("");
        registrationCompleted.current = true;

        onNavigate(APP_ROUTES.login, { replace: true });
      } else {
        const payload = await authApi.login(
          { username, password, type },
          { signal: controller.signal },
        );

        if (controller.signal.aborted) return;

        const session = normalizeLoginResponse(payload);
        await onSuccess(session);
      }

      if (!controller.signal.aborted) setPassword("");
    } catch (requestError) {
      if (!controller.signal.aborted) {
        setError(isRegister ? getRegisterError(requestError) : getLoginError(requestError));
      }
    } finally {
      if (pendingRequest.current === controller) pendingRequest.current = null;
      if (!controller.signal.aborted) setSubmitting(false);
    }
  }

  return (
    // HP: foto sekolah ringkas di atas + form. Desktop (lg): dua kolom, foto kiri setinggi layar, form kanan.
    <main className="flex min-h-dvh w-full flex-col bg-white text-ink lg:flex-row">
      {/* EDIT BANNER: foto, warna overlay, logo, dan judul sistem. */}
      <header
        aria-label="Sistem Absensi Digital"
        className="relative h-[220px] w-full shrink-0 overflow-hidden bg-school-950 sm:h-[260px] lg:sticky lg:top-0 lg:h-dvh lg:w-[46%] xl:w-1/2"
      >
        <img
          src={LOGIN_CONTENT.background}
          alt="Ilustrasi lingkungan sekolah"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-school-950/75" />

        <div className="relative flex h-full flex-col justify-between p-5 text-white sm:p-8 lg:p-12">
          <div className="flex items-center gap-3">
            <img
              src={LOGIN_CONTENT.logo}
              alt={`Logo ${LOGIN_CONTENT.schoolName}`}
              className="h-11 w-11 shrink-0 object-contain lg:h-14 lg:w-14"
            />
            <div className="leading-tight">
              <p className="text-[15px] font-bold lg:text-lg">{LOGIN_CONTENT.schoolName}</p>
              <p className="text-xs text-school-200 lg:text-sm">Sistem Absensi Digital</p>
            </div>
          </div>

          <div>
            <span aria-hidden="true" className="mb-4 block h-1 w-10 rounded-full bg-marigold-400" />
            <p className="max-w-md text-[22px] font-bold leading-tight tracking-[-0.02em] sm:text-[28px] lg:text-[40px]">
              Absensi siswa dengan tap kartu, tercatat rapi setiap hari.
            </p>
          </div>
        </div>
      </header>

      {/* EDIT PANEL: judul dan form. */}
      <section
        aria-labelledby="login-title"
        className="relative z-10 -mt-4 flex flex-1 flex-col rounded-t-2xl bg-white px-5 pb-10 pt-7 sm:px-8 lg:mt-0 lg:items-center lg:justify-center lg:rounded-none lg:px-12 lg:py-12"
      >
        <div className="mx-auto w-full max-w-[400px]">
          <h1
            id="login-title"
            className="text-[26px] font-bold leading-tight tracking-[-0.02em] lg:text-[30px]"
          >
            {LOGIN_CONTENT.title}
          </h1>
          <p className="mt-1 text-sm text-stone-500">
            {isRegister
              ? "Isi data di bawah ini sesuai identitas sekolah Anda."
              : "Masuk untuk mencatat dan memantau absensi."}
          </p>

          {/* EDIT FORM: pilihan akun, input, dan tombol. */}
          <form
            onSubmit={handleSubmit}
            aria-busy={submitting}
            className="mt-7"
          >
            <fieldset disabled={submitting} className="min-w-0 space-y-5">
              <div>
                <p id="login-role-label" className="field-label">
                  {isRegister ? "Daftar sebagai :" : "Log In sebagai :"}
                </p>
                <div
                  role="group"
                  aria-labelledby="login-role-label"
                  aria-describedby={
                    error.fields.type ? "login-type-error" : undefined
                  }
                  className="grid grid-cols-2 gap-1 rounded-lg border border-stone-200 bg-stone-100 p-1"
                >
                  {roles.map((role) => (
                    <button
                      key={role.value}
                      type="button"
                      aria-pressed={type === role.value}
                      onClick={() => {
                        setType(role.value);
                        setError({ message: "", fields: {} });
                      }}
                      className={`h-9 rounded-md text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-school-500 ${
                        type === role.value
                          ? "bg-white text-school-900 shadow-card ring-1 ring-stone-200"
                          : "text-stone-500 hover:text-ink"
                      }`}
                    >
                      {role.label}
                    </button>
                  ))}
                </div>
                {error.fields.type && (
                  <p id="login-type-error" className="field-error">
                    {error.fields.type}
                  </p>
                )}
              </div>

              {isRegister && (
                <RegistrationField
                  name="nama"
                  label="Nama lengkap :"
                  autoComplete="name"
                  value={nama}
                  onChange={setNama}
                  error={error.fields.nama}
                />
              )}

              <div>
                <label htmlFor="login-username" className="field-label">
                  Username :
                </label>
                <input
                  id="login-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  required
                  autoCapitalize="none"
                  spellCheck={false}
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  aria-invalid={Boolean(error.fields.username)}
                  aria-describedby={
                    error.fields.username ? "login-username-error" : undefined
                  }
                  className="field-input"
                />
                {error.fields.username && (
                  <p id="login-username-error" className="field-error">
                    {error.fields.username}
                  </p>
                )}
              </div>

              {isRegister && (
                <RegistrationField
                  name="sn"
                  label="Nomor kartu (SN) :"
                  autoComplete="off"
                  value={sn}
                  onChange={setSn}
                  error={error.fields.sn}
                />
              )}

              {requiresClass && (
                <div>
                  <label htmlFor="register-id_kelas" className="field-label">
                    Kelas :
                  </label>
                  <select
                    id="register-id_kelas"
                    name="id_kelas"
                    required
                    value={idKelas}
                    disabled={classSelectionUnavailable}
                    onChange={(event) => setIdKelas(event.target.value)}
                    aria-invalid={Boolean(error.fields.id_kelas)}
                    aria-describedby={error.fields.id_kelas ? "register-id_kelas-error" : undefined}
                    className="field-input"
                  >
                    <option value="">{loadingClasses ? "Memuat kelas..." : "Pilih kelas"}</option>
                    {classes.map((kelas) => <option key={kelas.id} value={kelas.id}>{kelas.name}</option>)}
                  </select>
                  {error.fields.id_kelas && (
                    <p id="register-id_kelas-error" className="field-error">{error.fields.id_kelas}</p>
                  )}
                  {classLoadError && (
                    <div className="alert alert-error mt-2 items-center">
                      <p role="alert" className="flex-1">{classLoadError}</p>
                      <button type="button" onClick={() => setClassRetryCount((count) => count + 1)} className="btn btn-sm btn-secondary">Coba lagi</button>
                    </div>
                  )}
                  {!loadingClasses && !classLoadError && classes.length === 0 && (
                    <p role="status" className="field-hint">Belum ada kelas yang tersedia. Hubungi admin sekolah.</p>
                  )}
                </div>
              )}

              <div>
                <div className="mb-1.5 flex items-baseline justify-between gap-2">
                  <label htmlFor="login-password" className="field-label mb-0">
                    Password :
                  </label>
                  {!isRegister && (
                    <button
                      type="button"
                      onClick={() => {
                        setError({ message: "", fields: {} });
                        setSuccess("");
                        setForgotOpen(true);
                      }}
                      className="rounded-sm text-[13px] font-semibold text-school-700 hover:text-school-900 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-school-500"
                    >
                      Lupa password?
                    </button>
                  )}
                </div>
                <input
                  id="login-password"
                  name="password"
                  type="password"
                  autoComplete={isRegister ? "new-password" : "current-password"}
                  minLength={isRegister ? 8 : undefined}
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  aria-invalid={Boolean(error.fields.password)}
                  aria-describedby={
                    error.fields.password ? "login-password-error" : undefined
                  }
                  className="field-input"
                />
                {error.fields.password ? (
                  <p id="login-password-error" className="field-error">
                    {error.fields.password}
                  </p>
                ) : isRegister ? (
                  <p className="field-hint">Minimal 8 karakter.</p>
                ) : null}
              </div>

              {isRegister && (
                <RegistrationField
                  name="password_confirmation"
                  label="Konfirmasi password :"
                  type="password"
                  autoComplete="new-password"
                  value={passwordConfirmation}
                  onChange={setPasswordConfirmation}
                  error={error.fields.password_confirmation}
                />
              )}
            </fieldset>

            {success && (
              <p role="status" className="alert alert-success mt-5">
                {success}
              </p>
            )}

            {error.message && (
              <p role="alert" className="alert alert-error mt-5">
                {error.message}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting || classSelectionUnavailable}
              className="btn btn-primary btn-lg mt-7 w-full disabled:cursor-wait"
            >
              {submitting && (
                <LoaderCircle
                  size={17}
                  className="animate-spin"
                  aria-hidden="true"
                />
              )}
              {submitting ? "Memproses..." : isRegister ? "Register" : "Login"}
            </button>

            <p className="mt-5 text-center text-sm text-stone-500">
              {isRegister ? "Sudah punya akun? " : "Belum punya akun? "}
              <a
                href={isRegister ? APP_ROUTES.login : APP_ROUTES.register}
                aria-disabled={submitting || undefined}
                onClick={(event) => {
                  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                  event.preventDefault();
                  if (submitting) return;
                  setError({ message: "", fields: {} });
                  setSuccess("");
                  onNavigate(isRegister ? APP_ROUTES.login : APP_ROUTES.register);
                }}
                className="rounded-sm font-semibold text-school-700 hover:text-school-900 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-school-500 focus-visible:ring-offset-2"
              >
                {isRegister ? "Login" : "Register"}
              </a>
            </p>
          </form>
        </div>
      </section>
      {forgotOpen && !isRegister && (
        <ForgotPasswordDialog
          initialUsername={username.trim()}
          onClose={() => setForgotOpen(false)}
          onReset={(resetUsername) => {
            setForgotOpen(false);
            setUsername(resetUsername);
            setPassword("");
            setError({ message: "", fields: {} });
            setSuccess("Password berhasil direset. Silakan login dengan password baru.");
          }}
        />
      )}
    </main>
  );
}

function RegistrationField({
  name,
  label,
  type = "text",
  autoComplete,
  value,
  onChange,
  error,
}) {
  const id = `register-${name}`;
  return (
    <div>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <input
        id={id}
        name={name}
        type={type}
        autoComplete={autoComplete}
        required
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        className="field-input"
      />
      {error && (
        <p id={`${id}-error`} className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}
