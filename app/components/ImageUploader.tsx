'use client';

import { useRef } from 'react';

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_FILE_SIZE_BYTES = 4 * 1024 * 1024; // 4 MB

interface Props {
  image: string | null;
  onImageSelect: (file: File) => void;
  onValidationError?: (message: string) => void;
  onReset: () => void;
  loading: boolean;
}

export default function ImageUploader({
  image,
  onImageSelect,
  onValidationError,
  onReset,
  loading,
}: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset input value so selecting the same file again triggers onChange
    e.target.value = '';
    if (!file) return;

    if (!ALLOWED_TYPES.has(file.type)) {
      onValidationError?.('Format file tidak didukung. Gunakan gambar JPEG, PNG, atau WebP.');
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      onValidationError?.('Ukuran gambar terlalu besar. Maksimal 4 MB.');
      return;
    }

    onImageSelect(file);
  };

  if (image) {
    return (
      <div className="w-full max-w-md relative rounded-3xl overflow-hidden shadow-2xl border-4 border-white dark:border-slate-800 transition-all hover:scale-[1.02]">
        <img src={image} alt="Preview" className="w-full h-auto object-cover" />
        
        {!loading && (
          <button 
            onClick={onReset}
            className="absolute top-4 right-4 bg-white/90 dark:bg-slate-900/90 px-3 py-2 rounded-full text-red-500 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/60 transition shadow-lg backdrop-blur-sm cursor-pointer text-sm font-semibold"
          >
            ✕ Ganti Foto
          </button>
        )}
      </div>
    );
  }

  return (
    <div 
      onClick={() => fileInputRef.current?.click()}
      className="w-full max-w-md h-64 border-2 border-dashed border-blue-300 dark:border-sky-500/40 bg-blue-50/50 dark:bg-slate-900/70 rounded-3xl flex flex-col items-center justify-center cursor-pointer hover:bg-blue-100 dark:hover:bg-slate-800/80 hover:border-blue-500 dark:hover:border-sky-400 transition-all group gap-3 active:scale-95"
    >
      {/* Icon Kamera & Galeri */}
      <div className="flex gap-3 mb-1">
        <div className="w-14 h-14 bg-white dark:bg-slate-800 rounded-2xl flex items-center justify-center shadow-sm text-2xl group-hover:scale-110 transition-transform">
          📷
        </div>
        <div className="w-14 h-14 bg-white dark:bg-slate-800 rounded-2xl flex items-center justify-center shadow-sm text-2xl group-hover:scale-110 transition-transform delay-75">
          🖼️
        </div>
      </div>
      
      <div className="text-center space-y-1">
        <p className="font-bold text-blue-900 dark:text-slate-100 text-lg">Ambil Foto / Pilih Galeri</p>
        <p className="text-blue-500/80 dark:text-sky-400/80 text-xs font-medium uppercase tracking-wider">
          Klik disini untuk memilih
        </p>
      </div>

      {/* INPUT FILE STANDAR */}
      <input 
        type="file" 
        ref={fileInputRef} 
        onChange={handleFileChange} 
        className="hidden" 
        accept="image/jpeg,image/png,image/webp"
        aria-label="Upload foto label nutrisi"
        // PENTING: Jangan pakai 'capture' agar HP memberikan pilihan (Kamera/Galeri)
      />
    </div>
  );
}