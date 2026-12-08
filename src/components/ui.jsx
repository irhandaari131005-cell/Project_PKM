import { ChevronLeft, ChevronRight, LoaderCircle, RefreshCw, X } from "lucide-react";

/**
 * Komponen tampilan bersama untuk semua halaman dashboard.
 * Hanya presentasi: tidak memanggil API dan tidak menyimpan state.
 */

/** Judul halaman: label kecil, judul, deskripsi, dan aksi di kanan (desktop) / bawah (HP). */
export function PageHeader({ id, eyebrow, title, description, actions }) {
  return (
    <header className="mb-5 flex flex-col gap-4 md:mb-6 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}
        <h1 id={id} className="page-title">{title}</h1>
        {description && <p className="mt-1 max-w-xl text-sm leading-relaxed text-stone-500">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

/** Deretan angka ringkas (bukan kartu bertumpuk): label kecil di atas, angka besar di bawah. */
export function StatStrip({ items, className = "" }) {
  return (
    <dl className={`grid gap-px overflow-hidden rounded-xl border border-stone-200/90 bg-stone-200/90 ${items.length > 2 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-2"} ${className}`}>
      {items.map(({ label, value, hint }) => (
        <div key={label} className="min-w-0 bg-white px-4 py-3">
          <dt className="truncate text-xs font-medium text-stone-500">{label}</dt>
          <dd className="mt-0.5 truncate text-xl font-bold tabular-nums tracking-[-0.02em] text-ink">{value}</dd>
          {hint && <dd className="truncate text-[11px] text-stone-400">{hint}</dd>}
        </div>
      ))}
    </dl>
  );
}

/** Kotak pencarian dengan ikon. Teruskan props input (id, value, onChange, dll). */
export function SearchInput({ icon: Icon, className = "", ...props }) {
  return (
    <div className={`relative ${className}`}>
      {Icon && <Icon size={17} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />}
      <input {...props} className={`field-input ${Icon ? "pl-10" : ""}`} />
    </div>
  );
}

export function LoadingState({ label }) {
  return (
    <p role="status" className="flex items-center justify-center gap-2 py-12 text-sm text-stone-500">
      <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
      {label}
    </p>
  );
}

export function EmptyState({ icon: Icon, title, children }) {
  return (
    <div role="status" className="flex flex-col items-center px-6 py-12 text-center">
      {Icon && (
        <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-stone-100 text-stone-400">
          <Icon size={20} aria-hidden="true" />
        </span>
      )}
      <p className="text-sm font-semibold text-ink">{title}</p>
      {children && <p className="mt-1 max-w-xs text-[13px] text-stone-500">{children}</p>}
    </div>
  );
}

export function RequestError({ message, onRetry, className = "" }) {
  return (
    <div role="alert" className={`alert alert-warning items-center ${className}`}>
      <p className="flex-1">{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn btn-sm shrink-0 border border-marigold-200 bg-white text-marigold-700 hover:bg-marigold-100">
          <RefreshCw size={13} aria-hidden="true" />
          Coba lagi
        </button>
      )}
    </div>
  );
}

/** Navigasi halaman sebelumnya/berikutnya. */
export function Pagination({ label, page, lastPage, onPrevious, onNext }) {
  return (
    <nav aria-label={label} className="mt-4 flex items-center justify-between gap-2">
      <button type="button" disabled={page <= 1} onClick={onPrevious} className="btn btn-secondary btn-sm">
        <ChevronLeft size={15} aria-hidden="true" />
        Sebelumnya
      </button>
      <span className="text-[13px] tabular-nums text-stone-500">
        Halaman <span className="font-semibold text-ink">{page}</span> dari {lastPage}
      </span>
      <button type="button" disabled={page >= lastPage} onClick={onNext} className="btn btn-secondary btn-sm">
        Berikutnya
        <ChevronRight size={15} aria-hidden="true" />
      </button>
    </nav>
  );
}

/** Inisial nama untuk avatar (diturunkan dari nama asli, bukan foto palsu). */
export function initialsOf(name) {
  const words = String(name ?? "").trim().split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word));
  if (!words.length || name === "-") return "?";
  return (words[0][0] + (words.length > 1 ? words[words.length - 1][0] : "")).toUpperCase();
}

export function Avatar({ name, size = "md", tone = "green" }) {
  const sizes = { sm: "h-8 w-8 text-[11px]", md: "h-10 w-10 text-[13px]", lg: "h-14 w-14 text-lg" };
  const tones = { green: "bg-school-100 text-school-800", gold: "bg-marigold-100 text-marigold-700", gray: "bg-stone-100 text-stone-600" };
  return (
    <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-full font-bold ${sizes[size]} ${tones[tone]}`}>
      {initialsOf(name)}
    </span>
  );
}

/** Kepala dialog: judul + tombol tutup. */
export function DialogHeader({ id, title, description, onClose, closeLabel, closeDisabled }) {
  return (
    <div className="mb-5 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 id={id} className="text-lg font-bold tracking-[-0.01em]">{title}</h2>
        {description && <p className="mt-1 text-[13px] leading-relaxed text-stone-500">{description}</p>}
      </div>
      <button type="button" aria-label={closeLabel} disabled={closeDisabled} onClick={onClose} className="icon-btn -mr-1.5 -mt-1">
        <X size={20} aria-hidden="true" />
      </button>
    </div>
  );
}

