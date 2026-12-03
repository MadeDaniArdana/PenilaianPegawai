"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { simpanKinerjaAction } from "@/modules/kinerja/actions";

type Baris = { pegawaiId: string; nama: string; jabatan: string; ketercapaianProgja: string; kuesioner: string };

type Simpan = typeof simpanKinerjaAction;

function BarisKinerja({ periodeId, terkunci, awal, simpanAksi }: { periodeId: string; terkunci: boolean; awal: Baris; simpanAksi: Simpan }) {
  const [progja, setProgja] = useState(awal.ketercapaianProgja);
  const [kuesioner, setKuesioner] = useState(awal.kuesioner);
  const [tersimpan, setTersimpan] = useState([awal.ketercapaianProgja, awal.kuesioner]);
  const [galat, setGalat] = useState<string>();
  const [proses, mulai] = useTransition();
  const berubah = progja !== tersimpan[0] || kuesioner !== tersimpan[1];

  const simpan = () =>
    mulai(async () => {
      const hasil = await simpanAksi(periodeId, awal.pegawaiId, { ketercapaianProgja: progja, kuesioner });
      if (!hasil.ok) {
        setGalat(Object.values(hasil.errors ?? {}).join(" ") || hasil.pesan);
        return;
      }
      setGalat(undefined);
      setTersimpan([progja, kuesioner]);
      toast.success(`Kinerja ${awal.nama} tersimpan.`);
    });

  const isian = (label: string, nilai: string, ubah: (v: string) => void) => (
    <Input
      aria-label={`${label} ${awal.nama}`}
      inputMode="decimal"
      className="h-11 w-24 sm:h-9"
      value={nilai}
      disabled={terkunci}
      onChange={(e) => ubah(e.target.value)}
      onKeyDown={(e) => e.key === "Enter" && simpan()}
    />
  );

  return (
    <TableRow className="h-11">
      <TableCell className="sticky left-0 bg-card font-medium">{awal.nama}</TableCell>
      <TableCell>{awal.jabatan}</TableCell>
      <TableCell>{isian("Ketercapaian Progja", progja, setProgja)}</TableCell>
      <TableCell>{isian("Kuesioner", kuesioner, setKuesioner)}</TableCell>
      <TableCell>
        {!terkunci && (
          <Button size="lg" variant={berubah ? "default" : "outline"} disabled={proses} onClick={simpan}>
            Simpan
          </Button>
        )}
        {galat && (
          <p role="alert" className="mt-1 text-xs whitespace-normal text-destructive">
            {galat}
          </p>
        )}
      </TableCell>
    </TableRow>
  );
}

/** `simpan`: aksi penyimpanan; bawaannya untuk pegawai, Dashboard Satpam memberi aksinya sendiri. */
export function TabelKinerja({ periodeId, terkunci, rows, simpan = simpanKinerjaAction }: { periodeId: string; terkunci: boolean; rows: Baris[]; simpan?: Simpan }) {
  return (
    <div className="kartu overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="sticky left-0 z-10">Nama</TableHead>
            <TableHead>Jabatan</TableHead>
            <TableHead>Ketercapaian Progja</TableHead>
            <TableHead>Kuesioner</TableHead>
            <TableHead>Aksi</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <BarisKinerja key={r.pegawaiId} periodeId={periodeId} terkunci={terkunci} awal={r} simpanAksi={simpan} />
          ))}
          {rows.length === 0 && (
            <TableRow>
              <TableCell colSpan={5} className="py-8 text-center">
                Belum ada pegawai aktif.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}
