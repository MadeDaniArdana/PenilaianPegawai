"use client";

import { useState } from "react";
import { FormPanel, type Isian } from "@/components/form-panel";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { simpanNilaiAction } from "@/modules/satpam/actions";
import type { BarisNilaiSatpam } from "@/modules/satpam/queries";
import { nilaiSchema } from "@/modules/satpam/schema";
import { KUNCI_FISIK, LABEL_TIM, TES_FISIK } from "@/modules/satpam/skor";

const teks = (n: number | null) => (n === null ? "" : String(n).replace(".", ","));
const angka = (n: number) => n.toLocaleString("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const ISIAN: Isian[] = KUNCI_FISIK.map((k) => ({
  name: k,
  label: `${TES_FISIK[k].label}${TES_FISIK[k].satuan ? ` (${TES_FISIK[k].satuan})` : ""}`,
  placeholder: "Kosongkan bila belum diukur",
}));

export function TabelTesFisik({ periodeId, rows }: { periodeId: string; rows: BarisNilaiSatpam[] }) {
  const [dialog, setDialog] = useState<BarisNilaiSatpam | null>(null);

  return (
    <>
      <div className="kartu overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>No</TableHead>
              <TableHead>Nama</TableHead>
              <TableHead>Tim</TableHead>
              {KUNCI_FISIK.map((k) => (
                <TableHead key={k}>{TES_FISIK[k].label}</TableHead>
              ))}
              <TableHead>Total Poin</TableHead>
              <TableHead>Skor</TableHead>
              <TableHead>Kategori</TableHead>
              <TableHead>Input</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r, i) => (
              <TableRow key={r.satpamId} className="h-11">
                <TableCell>{i + 1}</TableCell>
                <TableCell className="font-medium">{r.nama}</TableCell>
                <TableCell>{r.tim.replace("_", " ")}</TableCell>
                {KUNCI_FISIK.map((k) => (
                  <TableCell key={k}>
                    {r.masukan[k] === null ? (
                      <span className="text-muted-foreground">-</span>
                    ) : (
                      <>
                        {teks(r.masukan[k])} <span className="text-muted-foreground">(poin {r.fisik.poin[k]})</span>
                      </>
                    )}
                  </TableCell>
                ))}
                <TableCell>
                  {r.fisik.totalPoin} <span className="text-muted-foreground">dari 30</span>
                </TableCell>
                <TableCell className="font-semibold">{angka(r.fisik.skor)}</TableCell>
                <TableCell>
                  {r.fisik.terisi === 0 ? <span className="text-muted-foreground">Belum diinput</span> : r.fisik.kategori}
                  {r.fisik.terisi > 0 && r.fisik.terisi < r.fisik.dari && (
                    <span className="block text-xs text-muted-foreground">
                      baru {r.fisik.terisi} dari {r.fisik.dari} tes
                    </span>
                  )}
                </TableCell>
                <TableCell>
                  <Button variant="outline" size="lg" aria-label={`Input tes fisik ${r.nama}`} onClick={() => setDialog(r)}>
                    Input
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={KUNCI_FISIK.length + 7} className="py-8 text-center">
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
          judul={`Input Tes Fisik: ${dialog.nama}`}
          keterangan={`${LABEL_TIM[dialog.tim]}. Nilai disimpan untuk periode yang dipilih; koma atau titik boleh dipakai untuk desimal.`}
          isian={ISIAN}
          schema={nilaiSchema.fisik}
          awal={Object.fromEntries(KUNCI_FISIK.map((k) => [k, teks(dialog.masukan[k])]))}
          simpan={(v) => simpanNilaiAction(dialog.satpamId, periodeId, "fisik", v)}
          tutup={() => setDialog(null)}
        />
      )}
    </>
  );
}
