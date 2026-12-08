/** @type {import('tailwindcss').Config} */
// Palet diturunkan dari logo SMK Dharma Karya: hijau tua (identitas sekolah) sebagai warna utama,
// kuning logo hanya sebagai aksen kecil (penanda menu aktif, tombol scan), latar "kertas" hangat.
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'ui-sans-serif', 'system-ui', '-apple-system', '"Segoe UI"', 'sans-serif'],
      },
      colors: {
        // Hijau sekolah. 900 = warna aksi utama, 950 = sidebar/area gelap.
        school: {
          50: '#f0f7f3',
          100: '#dfeee6',
          200: '#c4dfd2',
          300: '#9cc8b4',
          400: '#6aa88d',
          500: '#478c71',
          600: '#337259',
          700: '#2a5f4b',
          800: '#21523f',
          900: '#1a4535',
          950: '#0f2b22',
        },
        // Kuning logo — dipakai hemat.
        marigold: {
          50: '#fdf8e7',
          100: '#faefc4',
          200: '#f6e08f',
          300: '#f3d05f',
          400: '#ecbc2f',
          500: '#d9a514',
          600: '#b3850c',
          700: '#8a650b',
        },
        ink: '#18241f',
        paper: '#f5f4ef',
      },
      boxShadow: {
        card: '0 1px 2px rgba(24, 36, 31, 0.06)',
        pop: '0 12px 32px -8px rgba(15, 43, 34, 0.28)',
      },
    },
  },
  plugins: [],
}
