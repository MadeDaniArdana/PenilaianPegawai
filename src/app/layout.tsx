import type { Metadata } from "next";
import { Toaster } from "sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: "Penilaian Kinerja Pegawai UTI",
  description: "Universitas Teknokrat Indonesia",
  // Logo kecil lewat pengoptimal gambar Next, bukan berkas 345 KB mentah.
  icons: { icon: "/_next/image?url=%2Flogo-web.png&w=64&q=75" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>
        {children}
        <Toaster richColors position="top-right" />
      </body>
    </html>
  );
}
