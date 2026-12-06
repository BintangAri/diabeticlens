// 1. Definisi Tipe Data Baru (Sesuai output Gemini API yang direvisi)
export interface Assessment {
  verdict: string;
  risk_level: string;
  reasoning: string;
}

export interface ResultData {
  food_name: string;
  adult_assessment: Assessment;
  child_assessment: Assessment;
  nutrients: { sugar: string; total_carbs: string; fiber: string };
  bad_ingredients: string[];
  healthy_alternatives?: string[];
  carb_info?: { exchange: string | number; suggestion?: string };
}

export default function ResultCard({ data }: { data: ResultData }) {
  // 2. Fungsi Dinamis Penentu Warna Tema Berdasarkan Verdict (exact match agar tidak fail-open)
  const getTheme = (verdict?: string) => {
    const v = verdict?.trim().toUpperCase() || '';
    if (v === 'AMAN') {
      return {
        bg: 'bg-emerald-50 dark:bg-emerald-950/40',
        border: 'border-emerald-200 dark:border-emerald-800/70',
        text: 'text-emerald-800 dark:text-emerald-300',
        badge: 'bg-emerald-100 dark:bg-emerald-900/70 text-emerald-700 dark:text-emerald-200',
      };
    }
    if (v === 'HINDARI') {
      return {
        bg: 'bg-rose-50 dark:bg-rose-950/40',
        border: 'border-rose-200 dark:border-rose-800/70',
        text: 'text-rose-800 dark:text-rose-300',
        badge: 'bg-rose-100 dark:bg-rose-900/70 text-rose-700 dark:text-rose-200',
      };
    }
    if (v === 'BATASI') {
      return {
        bg: 'bg-amber-50 dark:bg-amber-950/40',
        border: 'border-amber-200 dark:border-amber-800/70',
        text: 'text-amber-800 dark:text-amber-300',
        badge: 'bg-amber-100 dark:bg-amber-900/70 text-amber-700 dark:text-amber-200',
      };
    }
    return {
      bg: 'bg-slate-50 dark:bg-slate-800/60',
      border: 'border-slate-200 dark:border-slate-700',
      text: 'text-slate-700 dark:text-slate-200',
      badge: 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200',
    };
  };

  const adultTheme = getTheme(data.adult_assessment?.verdict);
  const childTheme = getTheme(data.child_assessment?.verdict);

  // Cek apakah produk tidak aman untuk salah satu kategori
  const isNotSafe =
    data.adult_assessment?.verdict?.trim().toUpperCase() !== 'AMAN' ||
    data.child_assessment?.verdict?.trim().toUpperCase() !== 'AMAN';

  return (
    <div className="w-full max-w-md mt-6 rounded-3xl overflow-hidden shadow-2xl dark:shadow-slate-950/70 backdrop-blur-xl border border-slate-200 dark:border-slate-800 animate-in fade-in slide-in-from-bottom-4 bg-white dark:bg-slate-900 transition-colors">
      {/* HEADER: NAMA PRODUK */}
      <div className="bg-slate-50 dark:bg-slate-800/70 p-6 border-b border-slate-200 dark:border-slate-800 text-center relative overflow-hidden">
        <p className="text-xs font-bold text-slate-400 dark:text-slate-400 uppercase mb-1">
          Hasil Analisis Nutrisi
        </p>
        <h2 className="text-2xl font-black tracking-tight text-slate-800 dark:text-white">
          {data.food_name || 'Produk Makanan'}
        </h2>
      </div>

      {/* BODY */}
      <div className="p-5 space-y-5">
        {/* KOTAK PENILAIAN GANDA (DEWASA & ANAK-ANAK) */}
        <div className="flex flex-col gap-3">
          {/* Card Dewasa */}
          <div className={`${adultTheme.bg} border ${adultTheme.border} p-4 rounded-2xl transition-colors`}>
            <div className="flex justify-between items-center mb-2">
              <h3 className={`font-bold ${adultTheme.text} text-sm flex items-center gap-2`}>
                🧑 Dewasa <span className="text-[10px] font-normal opacity-75">(Batas 50g/hari)</span>
              </h3>
              <span className={`text-[10px] font-bold px-3 py-1 rounded-full ${adultTheme.badge}`}>
                {data.adult_assessment?.verdict || 'N/A'}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed border-l-2 border-current/40 pl-2 opacity-90">
              &ldquo;{data.adult_assessment?.reasoning}&rdquo;
            </p>
          </div>

          {/* Card Anak-anak */}
          <div className={`${childTheme.bg} border ${childTheme.border} p-4 rounded-2xl transition-colors`}>
            <div className="flex justify-between items-center mb-2">
              <h3 className={`font-bold ${childTheme.text} text-sm flex items-center gap-2`}>
                🧒 Anak <span className="text-[10px] font-normal opacity-75">(Batas 25g/hari)</span>
              </h3>
              <span className={`text-[10px] font-bold px-3 py-1 rounded-full ${childTheme.badge}`}>
                {data.child_assessment?.verdict || 'N/A'}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed border-l-2 border-current/40 pl-2 opacity-90">
              &ldquo;{data.child_assessment?.reasoning}&rdquo;
            </p>
          </div>
        </div>

        {/* Grid Nutrisi Ekstrak API */}
        <div className="grid grid-cols-3 gap-3">
          <Box label="Gula" value={data.nutrients?.sugar} unit="g" />
          <Box label="Karbo" value={data.nutrients?.total_carbs} unit="g" />
          <Box label="Serat" value={data.nutrients?.fiber} unit="g" />
        </div>

        {/* 💡 FITUR: ALTERNATIF MAKANAN (Hanya muncul jika tidak AMAN) */}
        {isNotSafe && data.healthy_alternatives && data.healthy_alternatives.length > 0 && (
          <div className="bg-blue-50 dark:bg-sky-950/40 p-4 rounded-xl border border-blue-100 dark:border-sky-800/60">
            <p className="text-xs font-bold text-blue-600 dark:text-sky-400 uppercase mb-2">
              ✨ Coba Alternatif Lebih Sehat:
            </p>
            <ul className="list-disc list-inside text-sm text-blue-800 dark:text-sky-200 space-y-1">
              {data.healthy_alternatives.map((alt, i) => (
                <li key={i}>{alt}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

// Komponen Pembantu (Grid Nutrisi)
function Box({ label, value, unit }: { label: string; value?: string | number; unit: string }) {
  return (
    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-100 dark:border-slate-700/80 text-center">
      <p className="text-[10px] text-slate-400 dark:text-slate-400 font-bold uppercase tracking-wider">
        {label}
      </p>
      <p className="text-xl font-bold text-slate-800 dark:text-slate-100">
        {value || 0}
        <span className="text-xs font-normal text-slate-400 dark:text-slate-400 ml-1">{unit}</span>
      </p>
    </div>
  );
}
