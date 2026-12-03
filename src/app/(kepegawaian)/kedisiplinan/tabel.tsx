"use client";

import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { FormPanel, type Isian } from "@/components/form-panel";
import { MenuAksi } from "@/components/menu-aksi";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { simpanKedisiplinanAction, sinkronPresensiAction } from "@/modules/kedisiplinan/actions";
import { kedisiplinanSchema } from "@/modules/kedisiplinan/schema";

type Baris = {
  pegawaiId: string;
  nama: string;
  jabatan: string;
  unitKerja: string;
  ada: boolean;
  hariKerja: string;
  hadirTepatWaktu: string;
  terlambat: string;
  tidakHadir: string;
  nilai: number;
  sumber: string;
};

const ISIAN: Isian[] = [
  { name: "hariKerja", label: "Hari kerja" },
  { name: "hadirTepatWaktu", label: "Hadir tepat waktu (hari)" },
  { name: "terlambat", label: "Terlambat (hari)" },
  { name: "tidakHadir", label: "Tidak hadir (hari)" },
];

export function TabelKedisiplinan({
  periodeId,
  terkunci,
  presensiAktif,
  rows,
  simpan = simpanKedisiplinanAction,
  sinkronAksi = sinkronPresensiAction,
}: {
  periodeId: string;
  terkunci: boolean;
  presensiAktif: boolean;
  rows: Baris[];
  simpan?: typeof simpanKedisiplinanAction;
  sinkronAksi?: typeof sinkronPresensiAction;
}) {
  const router = useRouter();
  const [edit, setEdit] = useState<Baris>();
  const [proses, mulai] = useTransition();

  const sinkron = () =>
    mulai(async () => {
      const hasil = await sinkronAksi(periodeId);
      if (!hasil.ok) return void toast.error(hasil.pesan);
      toast.success(`Presensi diambil untuk ${hasil.data.diperbarui} pegawai${hasil.data.tanpaPegawai ? `; ${hasil.data.tanpaPegawai} NIK tidak cocok` : ""}.`);
      router.refresh();
    });

  return (
    <>
      {!terkunci && (
        <div className="mb-2 flex items-center gap-2">
          <Button onClick={sinkron} disabled={proses || !presensiAktif}>
            <RefreshCw aria-hidden /> {proses ? "Mengambil…" : "Ambil dari presensi"}
          </Button>
          {!presensiAktif && <span className="text-muted-foreground">Endpoint presensi belum diatur (PRESENSI_API_URL); isi manual lewat menu Aksi.</span>}
        </div>
      )}
      <div className="kartu overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nama</TableHead>
              <TableHead>Unit Kerja</TableHead>
              <TableHead>Hari kerja</TableHead>
              <TableHead>Tepat waktu</TableHead>
              <TableHead>Terlambat</TableHead>
              <TableHead>Tidak hadir</TableHead>
              <TableHead>Nilai</TableHead>
              <TableHead>Sumber</TableHead>
              {!terkunci && <TableHead>Aksi</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.pegawaiId} className="h-11">
                <TableCell className="font-medium">{r.nama}</TableCell>
                <TableCell>{r.unitKerja}</TableCell>
                <TableCell className="tabular-nums">{r.ada ? r.hariKerja : "-"}</TableCell>
                <TableCell className="tabular-nums">{r.ada ? r.hadirTepatWaktu : "-"}</TableCell>
                <TableCell className="tabular-nums">{r.ada ? r.terlambat : "-"}</TableCell>
                <TableCell className="tabular-nums">{r.ada ? r.tidakHadir : "-"}</TableCell>
                <TableCell className="font-semibold tabular-nums">{r.nilai.toFixed(2).replace(".", ",")}</TableCell>
                <TableCell>{r.sumber === "PRESENSI" ? "Presensi" : r.sumber === "MANUAL" ? "Manual" : "Belum ada"}</TableCell>
                {!terkunci && (
                  <TableCell>
                    <MenuAksi label={`Aksi ${r.nama}`} item={[{ label: "Isi / ubah data", onPilih: () => setEdit(r) }]} />
                  </TableCell>
                )}
              </TableRow>
            ))}
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={terkunci ? 8 : 9} className="py-8 text-center">
                  Belum ada pegawai aktif.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      {edit && (
        <FormPanel<unknown>
          judul={`Kedisiplinan ${edit.nama}`}
          keterangan="Nilai = hadir tepat waktu ÷ hari kerja × 100."
          isian={ISIAN}
          schema={kedisiplinanSchema}
          awal={{ hariKerja: edit.hariKerja, hadirTepatWaktu: edit.hadirTepatWaktu, terlambat: edit.terlambat || "0", tidakHadir: edit.tidakHadir || "0" }}
          simpan={(v) => simpan(periodeId, edit.pegawaiId, v as never)}
          tutup={() => setEdit(undefined)}
        />
      )}
    </>
  );
}
