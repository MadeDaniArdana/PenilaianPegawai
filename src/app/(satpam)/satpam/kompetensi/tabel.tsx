"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { FormPanel } from "@/components/form-panel";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { simpanNilaiAction } from "@/modules/satpam/actions";
import type { BarisNilaiSatpam } from "@/modules/satpam/queries";
import { nilaiSchema } from "@/modules/satpam/schema";
import { LABEL_SABUK, LABEL_TIM } from "@/modules/satpam/skor";

const YA_TIDAK = [{ value: "YA", label: "Ya" }, { value: "TIDAK", label: "Tidak" }];
const angka = (n: number) => n.toLocaleString("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const ya = (b: boolean) => (b ? "YA" : "TIDAK");

const CEKLIS = [
  ["driver", "Driver"],
  ["adzan", "Azan"],
  ["kelistrikan", "Kelistrikan"],
] as const;

/** Driver, Azan, Kelistrikan: ceklis langsung tersimpan; tercentang = nilai 100. */
function Ceklis({ periodeId, row, kunci, label }: { periodeId: string; row: BarisNilaiSatpam; kunci: (typeof CEKLIS)[number][0]; label: string }) {
  const router = useRouter();
  const [proses, mulai] = useTransition();
  const nilai = row.masukan[kunci];

  function ubah(baru: boolean) {
    const semua = { driver: row.masukan.driver, adzan: row.masukan.adzan, kelistrikan: row.masukan.kelistrikan, [kunci]: baru };
    mulai(async () => {
      const hasil = await simpanNilaiAction(row.satpamId, periodeId, "lainnya", {
        driver: ya(semua.driver), adzan: ya(semua.adzan), kelistrikan: ya(semua.kelistrikan),
      });
      if (!hasil.ok) toast.error(hasil.pesan);
      router.refresh();
    });
  }

  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-2">
      <input
        type="checkbox"
        checked={nilai}
        disabled={proses}
        onChange={(e) => ubah(e.target.checked)}
        aria-label={`${label} ${row.nama}`}
        className="size-5 cursor-pointer accent-[var(--primary)]"
      />
      <span className="tabular-nums">{angka(nilai ? 100 : 0)}</span>
    </label>
  );
}

export function TabelKompetensi({ periodeId, rows }: { periodeId: string; rows: BarisNilaiSatpam[] }) {
  const [dialog, setDialog] = useState<BarisNilaiSatpam | null>(null);

  return (
    <>
      <div className="kartu overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              {["No", "Nama", "Tim", "Tes Fisik", "Bela Diri", "Driver", "Azan", "Kelistrikan"].map((h) => (
                <TableHead key={h}>{h}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r, i) => (
              <TableRow key={r.satpamId} className="h-11">
                <TableCell>{i + 1}</TableCell>
                <TableCell className="font-medium">{r.nama}</TableCell>
                <TableCell>{r.tim.replace("_", " ")}</TableCell>
                <TableCell>
                  <Link href={`/satpam/tes-fisik?periode=${periodeId}`} className="underline-offset-4 hover:underline" title="Input di menu Tes Fisik">
                    {angka(r.fisik.skor)}
                  </Link>{" "}
                  <span className="text-muted-foreground">{r.fisik.terisi === 0 ? "(belum diinput)" : `(${r.fisik.kategori})`}</span>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <span>
                      {angka(r.beladiri)}{" "}
                      <span className="text-muted-foreground">
                        ({r.masukan.sabuk ? `sabuk ${LABEL_SABUK[r.masukan.sabuk]}` : "tanpa sabuk"}
                        {r.sertifikatKarate ? ", bersertifikat" : ""})
                      </span>
                    </span>
                    <Button variant="outline" size="lg" aria-label={`Input bela diri ${r.nama}`} onClick={() => setDialog(r)}>
                      Input
                    </Button>
                  </div>
                </TableCell>
                {CEKLIS.map(([kunci, label]) => (
                  <TableCell key={kunci}>
                    <Ceklis periodeId={periodeId} row={r} kunci={kunci} label={label} />
                  </TableCell>
                ))}
              </TableRow>
            ))}
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="py-8 text-center">
                  Belum ada satpam aktif. Tambahkan di menu Data Satpam.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {dialog && (
        <FormPanel<void>
          key={dialog.satpamId}
          judul={`Input Bela Diri Karate: ${dialog.nama}`}
          keterangan={`${LABEL_TIM[dialog.tim]}. Nilai disimpan untuk periode yang dipilih.`}
          isian={[
            { name: "sabuk", label: "Sabuk karate", options: Object.entries(LABEL_SABUK).map(([value, label]) => ({ value, label })) },
            { name: "sertifikatKarate", label: "Memiliki sertifikat", options: YA_TIDAK },
          ]}
          schema={nilaiSchema.beladiri}
          awal={{ sabuk: dialog.masukan.sabuk ?? "", sertifikatKarate: ya(dialog.sertifikatKarate) }}
          simpan={(v) => simpanNilaiAction(dialog.satpamId, periodeId, "beladiri", v)}
          tutup={() => setDialog(null)}
        />
      )}
    </>
  );
}
