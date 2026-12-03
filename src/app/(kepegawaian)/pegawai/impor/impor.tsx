"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { pratinjauImporAction, simpanImporAction } from "@/modules/pegawai/actions";

type Baris = { baris: number; isi: Record<string, string>; galat: string[] };
type Akun = { nik: string; nama: string; sandi: string };

const KOLOM = ["NIK", "NITK", "Nama", "Jabatan", "Unit Kerja", "Mulai Kerja", "Email", "No Telp", "Keterangan", "Status"];

function unduhCsv(akun: Akun[]) {
  // Awalan ' mencegah isi sel dijalankan sebagai rumus saat dibuka di Excel.
  const sel = (v: string) => `"${(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v).replaceAll('"', '""')}"`;
  const isi = [["NIK (untuk masuk)", "Nama", "Kata Sandi Awal"], ...akun.map((a) => [a.nik, a.nama, a.sandi])]
    .map((r) => r.map(sel).join(","))
    .join("\r\n");
  const url = URL.createObjectURL(new Blob(["﻿" + isi], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: "akun-pegawai-baru.csv" });
  a.click();
  URL.revokeObjectURL(url);
}

export function Impor() {
  const [berkas, setBerkas] = useState<File | null>(null);
  const [pratinjau, setPratinjau] = useState<Baris[] | null>(null);
  const [hasil, setHasil] = useState<{ akun: Akun[]; dilewati: number } | null>(null);
  const [proses, mulai] = useTransition();

  const form = () => {
    const f = new FormData();
    if (berkas) f.set("berkas", berkas);
    return f;
  };

  const periksa = () =>
    mulai(async () => {
      const r = await pratinjauImporAction(form());
      if (r.ok) setPratinjau(r.data);
      else toast.error(r.pesan);
    });

  const simpan = () =>
    mulai(async () => {
      const r = await simpanImporAction(form());
      if (!r.ok) return void toast.error(r.pesan);
      setHasil(r.data);
      setPratinjau(null);
    });

  const valid = pratinjau?.filter((b) => b.galat.length === 0).length ?? 0;
  const bermasalah = (pratinjau?.length ?? 0) - valid;

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-semibold tracking-tight">Impor Data Pegawai</h1>
        <Button asChild variant="outline" size="lg">
          <Link href="/pegawai">Kembali</Link>
        </Button>
      </div>

      {hasil ? (
        <>
          <p>
            <strong>{hasil.akun.length} pegawai tersimpan.</strong> {hasil.dilewati} baris dilewati.
          </p>
          <p className="text-destructive">
            Unduh daftar kata sandi awal sekarang. Daftar ini hanya tersedia sekali; hapus berkasnya setelah dibagikan.
          </p>
          <Button size="lg" className="justify-self-start" onClick={() => unduhCsv(hasil.akun)}>
            Unduh kata sandi awal (CSV)
          </Button>
        </>
      ) : (
        <>
          <ol className="list-decimal pl-5">
            <li>
              <a className="underline" href="/api/impor/templat">
                Unduh templat Excel
              </a>
              , lalu isi.
            </li>
            <li>Unggah berkas (.xlsx, maksimal 5 MB) dan periksa pratinjaunya.</li>
            <li>Simpan. Baris bermasalah dilewati, atau perbaiki berkas dan unggah ulang.</li>
          </ol>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              type="file"
              accept=".xlsx"
              aria-label="Berkas Excel"
              className="h-11 max-w-sm"
              onChange={(e) => {
                setBerkas(e.target.files?.[0] ?? null);
                setPratinjau(null);
              }}
            />
            <Button size="lg" onClick={periksa} disabled={!berkas || proses}>
              {proses ? "Memproses..." : "Pratinjau"}
            </Button>
          </div>
        </>
      )}

      {pratinjau && (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <p className="mr-auto">
              {valid} baris valid, {bermasalah} bermasalah.
            </p>
            <Button size="lg" onClick={simpan} disabled={!valid || proses}>
              {proses ? "Menyimpan..." : `Simpan ${valid} baris valid`}
            </Button>
          </div>
          <div className="kartu overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Baris</TableHead>
                  <TableHead>Keterangan</TableHead>
                  {KOLOM.map((k) => (
                    <TableHead key={k}>{k}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {/* bermasalah di atas supaya langsung terlihat */}
                {[...pratinjau]
                  .sort((a, b) => b.galat.length - a.galat.length || a.baris - b.baris)
                  .map((b) => (
                    <TableRow key={b.baris} className={b.galat.length ? "bg-red-50" : undefined}>
                      <TableCell>{b.baris}</TableCell>
                      <TableCell className="min-w-56 whitespace-normal">
                        {b.galat.length ? b.galat.join(" ") : "Valid"}
                      </TableCell>
                      {KOLOM.map((k) => (
                        <TableCell key={k}>{b.isi[k] || "-"}</TableCell>
                      ))}
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </div>
  );
}
