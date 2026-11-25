// Tautan unduhan biasa; `query` = filter yang sedang aktif.
import { Button } from "@/components/ui/button";
import type { JenisLaporan } from "@/modules/laporan/service";

export function TombolEkspor({ jenis, query }: { jenis: JenisLaporan; query: string }) {
  const href = (format: string) => `/api/ekspor/${jenis}?${query ? `${query}&` : ""}format=${format}`;
  return (
    <span className="flex gap-1">
      <Button asChild variant="outline" size="lg">
        <a href={href("pdf")} download>
          Ekspor PDF
        </a>
      </Button>
      <Button asChild variant="outline" size="lg">
        <a href={href("xlsx")} download>
          Ekspor Excel
        </a>
      </Button>
    </span>
  );
}
