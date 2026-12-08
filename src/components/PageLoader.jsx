/**
 * Loader bertema sekolah: logo di tengah cincin tipis yang berputar.
 * - fullScreen: menutupi seluruh layar (cek sesi login saat web pertama dibuka).
 * - default: menutupi area konten saja (sidebar tetap terlihat) saat pindah menu.
 */
export default function PageLoader({ label = "Memuat", fullScreen = false }) {
  const logo = `${import.meta.env.BASE_URL}logodhakar.png`;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`${fullScreen ? "fixed inset-0 z-[90] bg-paper" : "absolute inset-0 z-20 bg-paper/80"} animate-school-fade-in flex justify-center`}
    >
      {/* sticky: tetap di tengah layar walau halaman panjang. */}
      <div className={`${fullScreen ? "self-center" : "sticky top-[30vh] self-start pt-6"} flex flex-col items-center gap-4`}>
        <div className="relative h-16 w-16">
          <svg viewBox="0 0 64 64" className="animate-school-spin absolute inset-0 h-full w-full" aria-hidden="true">
            <circle cx="32" cy="32" r="30" fill="none" stroke="#dfeee6" strokeWidth="3" />
            <circle cx="32" cy="32" r="30" fill="none" stroke="#1a4535" strokeWidth="3" strokeLinecap="round" strokeDasharray="48 141" />
          </svg>
          <img src={logo} alt="" aria-hidden="true" className="absolute inset-[14px] h-9 w-9 object-contain" />
        </div>
        <p className="text-sm font-medium text-stone-600">{label}…</p>
      </div>
    </div>
  );
}

/** Bar progres tipis di paling atas layar. */
export function TopProgressBar() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-[95] h-[3px] overflow-hidden">
      <div className="animate-school-progress h-full w-full bg-marigold-400" />
    </div>
  );
}
