'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import BrandLogo from './BrandLogo';
import ThemeToggle from './ThemeToggle';

export default function Navbar() {
  const pathname = usePathname();

  return (
    <header className="absolute top-6 left-0 right-0 z-50 flex justify-center px-4">
      <nav className="glass-panel px-4 sm:px-6 py-2.5 rounded-full flex items-center gap-3 sm:gap-5 shadow-lg shadow-slate-200/30 dark:shadow-slate-950/50 transition-colors">
        {/* Logo (Kembali ke Beranda Utama) */}
        <Link href="/" className="flex items-center gap-2.5 group">
          <BrandLogo
            size={34}
            className="rounded-xl shadow-md shadow-blue-500/20 group-hover:scale-105 transition-transform shrink-0"
          />
          <span className="text-sm font-bold tracking-tight text-slate-800 dark:text-slate-100 whitespace-nowrap">
            DiabeticLens
          </span>
        </Link>

        <div className="h-5 w-px bg-slate-300 dark:bg-slate-700" />

        {/* Menu */}
        <div className="flex items-center gap-3 sm:gap-4">
          <Link
            href="/prediksi"
            className={`text-sm font-medium transition whitespace-nowrap ${
              pathname === '/prediksi'
                ? 'text-blue-600 dark:text-sky-400 font-semibold'
                : 'text-slate-500 dark:text-slate-300 hover:text-blue-600 dark:hover:text-sky-400'
            }`}
          >
            Prediksi
          </Link>

          <Link
            href="/scan"
            className={`text-sm font-medium transition whitespace-nowrap ${
              pathname === '/scan'
                ? 'text-blue-600 dark:text-sky-400 font-semibold'
                : 'text-slate-500 dark:text-slate-300 hover:text-blue-600 dark:hover:text-sky-400'
            }`}
          >
            Scan Makanan
          </Link>
        </div>

        <div className="h-5 w-px bg-slate-300 dark:bg-slate-700" />

        {/* Dark / Light Mode Toggle */}
        <ThemeToggle />
      </nav>
    </header>
  );
}
