import Link from "next/link";
import BrandLogo from "./components/BrandLogo";
import ThemeToggle from "./components/ThemeToggle";

export default function HomePage() {
  return (
    <main className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col font-sans transition-colors duration-200 relative">
      {/* Top Bar: Theme Toggle */}
      <div className="w-full max-w-4xl mx-auto px-6 pt-6 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <BrandLogo size={36} className="rounded-xl shadow-md shadow-blue-500/20" />
          <span className="font-bold text-slate-800 dark:text-slate-100 tracking-tight">
            DiabeticLens
          </span>
        </div>
        <ThemeToggle />
      </div>

      <div className="flex-1 flex flex-col items-center justify-center p-6 w-full max-w-4xl mx-auto">
        <div className="text-center mb-12 flex flex-col items-center">
          <BrandLogo
            size={72}
            className="mb-6 rounded-2xl shadow-xl shadow-blue-500/20 dark:shadow-sky-500/20"
          />
          <h1 className="text-4xl md:text-5xl font-extrabold text-slate-900 dark:text-white mb-4">
            Selamat Datang di{" "}
            <span className="text-blue-600 dark:text-sky-400">DiabeticLens</span>
          </h1>
          <p className="text-slate-500 dark:text-slate-300 text-lg max-w-2xl">
            Sistem pendukung keputusan cerdas untuk skrining risiko Diabetes Melitus Tipe 2
            dan analisis keamanan label nutrisi.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full">
          {/* MENU PREDIKSI */}
          <Link
            href="/prediksi"
            className="bg-white dark:bg-slate-900 rounded-3xl p-8 shadow-md dark:shadow-slate-950/60 border border-slate-100 dark:border-slate-800 hover:shadow-xl dark:hover:border-blue-500/40 transition-all text-center group"
          >
            <div className="text-6xl mb-4 group-hover:scale-110 transition-transform">🩺</div>
            <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100 mb-2">
              Prediksi Risiko
            </h2>
            <p className="text-slate-500 dark:text-slate-400 mb-6">
              Cek tingkat risiko diabetes menggunakan 8 parameter klinis kesehatan dasar.
            </p>
            <div className="bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-sky-400 py-3 rounded-xl font-bold group-hover:bg-blue-600 dark:group-hover:bg-blue-600 group-hover:text-white transition-colors">
              Mulai Prediksi &rarr;
            </div>
          </Link>

          {/* MENU SCAN NUTRISI */}
          <Link
            href="/scan"
            className="bg-white dark:bg-slate-900 rounded-3xl p-8 shadow-md dark:shadow-slate-950/60 border border-slate-100 dark:border-slate-800 hover:shadow-xl dark:hover:border-emerald-500/40 transition-all text-center group"
          >
            <div className="text-6xl mb-4 group-hover:scale-110 transition-transform">📸</div>
            <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100 mb-2">
              Scan Nutrisi
            </h2>
            <p className="text-slate-500 dark:text-slate-400 mb-6">
              Unggah foto label Gizi pada kemasan untuk mengecek apakah kandungan gulanya aman dikonsumsi.
            </p>
            <div className="bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 py-3 rounded-xl font-bold group-hover:bg-emerald-600 dark:group-hover:bg-emerald-600 group-hover:text-white transition-colors">
              Mulai Scan &rarr;
            </div>
          </Link>
        </div>
      </div>

      <footer className="w-full py-6 text-center text-sm text-slate-400 dark:text-slate-500">
        &copy; {new Date().getFullYear()} Bintang Ari - Universitas Gunadarma
      </footer>
    </main>
  );
}
