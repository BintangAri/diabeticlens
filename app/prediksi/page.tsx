'use client';

import Link from 'next/link';
import Navbar from '../components/Navbar';
import PredictionForm from '../components/PredictionForm';

export default function Home() {
  return (
    <main className="min-h-screen bg-slate-50 dark:bg-slate-950 font-sans transition-colors duration-200">

      <Navbar />

      <div className="pt-28 px-6 pb-16 max-w-xl mx-auto">

        {/* Hero */}
        <div className="text-center mb-10">
          <h1 className="text-4xl font-extrabold text-slate-900 dark:text-white leading-tight">
            Prediksi
            <span className="text-blue-600 dark:text-sky-400"> Risiko Diabetes</span>
          </h1>

          <p className="mt-4 text-slate-600 dark:text-slate-300 text-base leading-relaxed">
            Isi data kesehatan Anda untuk mengetahui tingkat risiko diabetes
            menggunakan model Machine Learning.
          </p>
        </div>

        {/* Prediction Form */}
        <PredictionForm />

        {/* Divider */}
        <div className="flex items-center gap-4 my-12">
          <div className="flex-1 border-t border-slate-200 dark:border-slate-800"></div>
          <span className="text-slate-400 dark:text-slate-500 text-sm font-medium">ATAU</span>
          <div className="flex-1 border-t border-slate-200 dark:border-slate-800"></div>
        </div>

        {/* Scan Section */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-md dark:shadow-slate-950/60 border border-slate-100 dark:border-slate-800 p-8 text-center transition-colors">

          <div className="text-5xl mb-4">
            🍽️
          </div>

          <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100">
            Ingin mengecek makanan atau minumanmu?
          </h2>

          <p className="mt-3 text-slate-600 dark:text-slate-300 leading-relaxed">
            Upload foto makanan atau minuman dan biarkan AI membantu
            menganalisis apakah makanan tersebut aman dikonsumsi oleh
            penderita diabetes.
          </p>

          <Link
            href="/scan"
            className="inline-flex items-center justify-center mt-8 w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 rounded-2xl transition-all duration-200 shadow-lg shadow-blue-200 dark:shadow-blue-950/50"
          >
            📷 Scan Makanan Sekarang
          </Link>

        </div>
        <div className="w-full text-center mt-8 mb-8">
          <Link href="/" className="inline-flex items-center text-slate-500 dark:text-slate-400 font-bold hover:text-blue-600 dark:hover:text-sky-400 hover:underline">
            &larr; Kembali ke Beranda
          </Link>
        </div>
      </div>

    </main>
  );
}
