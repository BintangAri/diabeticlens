import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const font = Plus_Jakarta_Sans({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "DiabeticLens — Skrining Diabetes & Analisis Label Nutrisi",
  description:
    "Sistem pendukung keputusan cerdas untuk skrining risiko Diabetes Melitus Tipe 2 dan analisis keamanan label nutrisi.",
  icons: {
    icon: [
      { url: "/logo.svg", type: "image/svg+xml" },
      { url: "/logo.png", type: "image/png", sizes: "512x512" },
    ],
    apple: [{ url: "/logo.png", sizes: "180x180", type: "image/png" }],
  },
};

const themeInitScript = `
(function() {
  try {
    var saved = localStorage.getItem('diabeticlens_theme');
    var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (saved === 'dark' || (!saved && prefersDark)) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className={`${font.className} antialiased transition-colors duration-200`}>
        {children}

        {/* --- DOKTER POJOK KIRI (Mengintip & Goyang Kalem) --- */}
        <img
          src="/doctor.png"
          alt="Ilustrasi Dokter"
          className="fixed bottom-0 left-0 -ml-12 w-36 md:w-44 h-auto z-50 opacity-100 pointer-events-none animate-swing drop-shadow-md"
        />
        {/* ---------------------------------------------------- */}
      </body>
    </html>
  );
}
