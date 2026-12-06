'use client';

import { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';

import Navbar from '../components/Navbar';
import ImageUploader from '../components/ImageUploader';
import ResultCard, { ResultData } from '../components/ResultCard';
import SkeletonLoader from '../components/SkeletonLoader';
import TurnstileWidget from '../components/TurnstileWidget';

const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || '';

interface HistoryItem {
  id: number;
  food_name: string;
  verdict: string;
  date: string;
  data: ResultData;
}

function isValidResultData(value: unknown): value is ResultData {
  if (!value || typeof value !== 'object') return false;
  const obj = value as Record<string, unknown>;
  const adult = obj.adult_assessment as Record<string, unknown> | undefined;
  const child = obj.child_assessment as Record<string, unknown> | undefined;
  const nutrients = obj.nutrients as Record<string, unknown> | undefined;

  return (
    typeof obj.food_name === 'string' &&
    Boolean(adult && typeof adult.verdict === 'string') &&
    Boolean(child && typeof child.verdict === 'string') &&
    Boolean(nutrients && typeof nutrients.sugar === 'string')
  );
}

function parseSavedHistory(raw: string): HistoryItem[] {
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) return [];
  return parsed.filter(
    (item): item is HistoryItem =>
      Boolean(item && typeof item === 'object') &&
      typeof (item as HistoryItem).id === 'number' &&
      typeof (item as HistoryItem).food_name === 'string' &&
      typeof (item as HistoryItem).verdict === 'string' &&
      typeof (item as HistoryItem).date === 'string' &&
      isValidResultData((item as HistoryItem).data)
  );
}

const HISTORY_STORAGE_KEY = 'diabetic_history';
const HISTORY_CHANGE_EVENT = 'diabetic-history-change';
const EMPTY_HISTORY: HistoryItem[] = [];

let cachedRawHistory: string | null = null;
let cachedParsedHistory: HistoryItem[] = EMPTY_HISTORY;

function getHistorySnapshot(): HistoryItem[] {
  if (typeof window === 'undefined') return EMPTY_HISTORY;
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (raw === cachedRawHistory) {
      return cachedParsedHistory;
    }
    cachedRawHistory = raw;
    if (!raw) {
      cachedParsedHistory = EMPTY_HISTORY;
      return cachedParsedHistory;
    }
    const validItems = parseSavedHistory(raw);
    if (validItems.length === 0) {
      window.localStorage.removeItem(HISTORY_STORAGE_KEY);
      cachedRawHistory = null;
      cachedParsedHistory = EMPTY_HISTORY;
      return cachedParsedHistory;
    }
    cachedParsedHistory = validItems;
    return cachedParsedHistory;
  } catch {
    try {
      window.localStorage.removeItem(HISTORY_STORAGE_KEY);
    } catch {
      // Abaikan jika localStorage tidak tersedia
    }
    cachedRawHistory = null;
    cachedParsedHistory = EMPTY_HISTORY;
    return cachedParsedHistory;
  }
}

function getServerHistorySnapshot(): HistoryItem[] {
  return EMPTY_HISTORY;
}

function subscribeHistory(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('storage', callback);
  window.addEventListener(HISTORY_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener(HISTORY_CHANGE_EVENT, callback);
  };
}

export default function ScanPage() {
  const [image, setImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ResultData | null>(null);
  const history = useSyncExternalStore(
    subscribeHistory,
    getHistorySnapshot,
    getServerHistorySnapshot
  );
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);

  const handleImageSelect = (file: File) => {
    setError(null);
    const reader = new FileReader();

    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        setImage(reader.result);
        setResult(null);
      } else {
        setError('Gagal membaca file gambar. Silakan coba gambar lain.');
      }
    };

    reader.onerror = () => {
      setError('Gagal membaca file gambar. Silakan coba lagi.');
    };

    reader.readAsDataURL(file);
  };

  const handleReset = () => {
    setImage(null);
    setResult(null);
    setError(null);
    setTurnstileToken(null);
  };

  const saveToHistory = (data: ResultData) => {
    // Fail-safe: jangan pernah fallback ke 'AMAN' jika verdict tidak tersedia
    const primaryVerdict = data.adult_assessment?.verdict || 'TIDAK DIKETAHUI';

    const newItem: HistoryItem = {
      id: Date.now(),
      food_name: data.food_name || 'Makanan Tanpa Nama',
      verdict: primaryVerdict,
      date: new Date().toLocaleDateString('id-ID'),
      data,
    };

    const newHistory = [newItem, ...history].slice(0, 10);

    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(newHistory));
      window.dispatchEvent(new Event(HISTORY_CHANGE_EVENT));
    } catch {
      // Abaikan jika kuota localStorage penuh atau diblokir browser
    }
  };

  const loadFromHistory = (item: HistoryItem) => {
    setResult(item.data);
    setImage(null);
    setError(null);

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    });
  };

  const analyzeImage = async () => {
    if (!image) return;
    if (TURNSTILE_SITE_KEY && !turnstileToken) {
      setError('Selesaikan verifikasi keamanan terlebih dahulu.');
      return;
    }

    setLoading(true);
    setResult(null);
    setError(null);

    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          image,
          ...(turnstileToken ? { turnstileToken } : {}),
        }),
      });

      let payload: unknown = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }

      if (!response.ok) {
        const serverMessage =
          payload &&
          typeof payload === 'object' &&
          'error' in payload &&
          typeof (payload as { error?: unknown }).error === 'string'
            ? (payload as { error: string }).error
            : 'Gagal melakukan analisis gambar. Silakan coba lagi.';
        setError(serverMessage);
        return;
      }

      if (!isValidResultData(payload)) {
        setError('Format hasil analisis tidak valid. Pastikan foto label nutrisi jelas dan coba lagi.');
        return;
      }

      setResult(payload);
      saveToHistory(payload);
    } catch {
      setError('Gagal terhubung ke layanan pemindai. Periksa koneksi internet Anda dan coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 dark:bg-slate-950 pb-20 font-sans transition-colors duration-200">

      <Navbar />

      <div className="pt-28 px-6 max-w-md mx-auto">

        <div className="text-center mb-10">

          <h1 className="text-4xl font-extrabold text-slate-900 dark:text-white leading-tight">
            Scan
            <span className="text-blue-600 dark:text-sky-400">
              {' '}Makanan & Minuman
            </span>
          </h1>

          <p className="mt-4 text-slate-600 dark:text-slate-300 leading-relaxed">
            Upload foto makanan atau minuman untuk mengetahui
            apakah aman dikonsumsi oleh penderita diabetes.
          </p>

        </div>

        {error && (
          <div
            role="alert"
            className="mb-6 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 rounded-2xl p-4 text-sm font-medium"
          >
            {error}
          </div>
        )}

        {(!result || image) && (
          <ImageUploader
            image={image}
            onImageSelect={handleImageSelect}
            onValidationError={(msg) => setError(msg)}
            onReset={handleReset}
            loading={loading}
          />
        )}

        {image && !loading && !result && (
          <>
            {TURNSTILE_SITE_KEY && (
              <TurnstileWidget
                siteKey={TURNSTILE_SITE_KEY}
                onToken={setTurnstileToken}
              />
            )}
            <button
              onClick={analyzeImage}
              disabled={Boolean(TURNSTILE_SITE_KEY && !turnstileToken)}
              className="w-full mt-6 py-4 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 dark:disabled:bg-blue-800 text-white rounded-2xl font-bold text-lg shadow-xl shadow-blue-200 dark:shadow-blue-950/50 transition active:scale-95 cursor-pointer"
            >
              ✨ Cek Keamanan Sekarang
            </button>
          </>
        )}

        {loading && <SkeletonLoader />}

        {result && (
          <>
            <ResultCard data={result} />
          </>
        )}

        {!image && !result && history.length > 0 && (

          <div className="mt-12">

            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-4">
              Riwayat Scan Terakhir
            </h3>

            <div className="space-y-3">

              {history.map((item) => {
                const verdictText = item.verdict || item.data.adult_assessment?.verdict || 'TIDAK DIKETAHUI';

                return (
                  <div
                    key={item.id}
                    onClick={() => loadFromHistory(item)}
                    className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-xl shadow-sm dark:shadow-slate-950/40 p-4 cursor-pointer hover:bg-blue-50 dark:hover:bg-slate-800 transition"
                  >
                    <div className="flex justify-between items-center">
                      <div>
                        <p className="font-bold text-slate-800 dark:text-slate-100">
                          {item.food_name}
                        </p>
                        <p className="text-xs text-slate-400 dark:text-slate-500">
                          {item.date}
                        </p>
                      </div>

                      <span
                        className={`text-xs font-bold px-3 py-1 rounded-full ${
                          verdictText === 'AMAN'
                            ? 'bg-green-100 dark:bg-emerald-950/70 text-green-700 dark:text-emerald-300'
                            : verdictText === 'HINDARI'
                            ? 'bg-red-100 dark:bg-rose-950/70 text-red-700 dark:text-rose-300'
                            : verdictText === 'BATASI'
                            ? 'bg-yellow-100 dark:bg-amber-950/70 text-yellow-700 dark:text-amber-300'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {verdictText}
                      </span>
                    </div>
                  </div>
                );
              })}

            </div>

            <button
              onClick={() => {
                localStorage.removeItem(HISTORY_STORAGE_KEY);
                window.dispatchEvent(new Event(HISTORY_CHANGE_EVENT));
              }}
              className="mt-6 w-full text-center text-xs text-red-500 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 cursor-pointer"
            >
              Hapus Semua Riwayat
            </button>

          </div>

        )}

        <div className="mt-12 text-center">
          <Link href="/" className="inline-flex items-center text-slate-500 dark:text-slate-400 font-bold hover:text-blue-600 dark:hover:text-sky-400 hover:underline transition-colors">
            &larr; Kembali ke Beranda
          </Link>
        </div>
      </div>

    </main>
  );
}
