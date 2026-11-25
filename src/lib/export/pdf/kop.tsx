/* eslint-disable jsx-a11y/alt-text -- <Image> milik react-pdf, bukan elemen HTML */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { Document, Image, Page, renderToBuffer, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { Laporan } from "@/modules/laporan/service";
import { kop } from "../kop";

const s = StyleSheet.create({
  halaman: { padding: 28, paddingBottom: 40, fontSize: 8, fontFamily: "Helvetica" },
  kop: { flexDirection: "row", alignItems: "center", borderBottomWidth: 2, borderColor: "#800000", paddingBottom: 8, marginBottom: 8 },
  logo: { width: 48, height: 48, marginRight: 10, objectFit: "contain" },
  universitas: { fontSize: 14, fontFamily: "Helvetica-Bold", color: "#800000" },
  judul: { fontSize: 11, fontFamily: "Helvetica-Bold", marginBottom: 2 },
  baris: { flexDirection: "row", borderBottomWidth: 0.5, borderColor: "#999" },
  kepala: { backgroundColor: "#f1e4e4", fontFamily: "Helvetica-Bold", borderTopWidth: 0.5 },
  sel: { padding: 3 },
  ttd: { marginTop: 24, alignSelf: "flex-end", width: 200, textAlign: "center" },
  nomor: { position: "absolute", bottom: 18, right: 28 },
});

function logo() {
  const berkas = path.join(/*turbopackIgnore: true*/ process.cwd(), "public", "logo-uti.png");
  return existsSync(berkas) ? readFileSync(berkas) : null;
}

export function buatPdf(l: Laporan): Promise<Buffer> {
  const k = kop();
  const gambar = logo();
  const total = l.kolom.reduce((a, c) => a + c.lebar, 0);
  const Baris = ({ isi, kepala }: { isi: string[]; kepala?: boolean }) => (
    <View style={kepala ? [s.baris, s.kepala] : s.baris} wrap={false} fixed={kepala}>
      {isi.map((teks, i) => (
        <Text key={i} style={[s.sel, { width: `${(l.kolom[i].lebar / total) * 100}%` }]}>
          {teks}
        </Text>
      ))}
    </View>
  );

  return renderToBuffer(
    <Document title={l.judul} author={k.universitas}>
      <Page size="A4" orientation="landscape" style={s.halaman}>
        <View style={s.kop}>
          {gambar && <Image style={s.logo} src={{ data: gambar, format: "png" }} />}
          <View>
            <Text style={s.universitas}>{k.universitas}</Text>
            <Text>{k.unit}</Text>
            {!!k.alamat && <Text>{k.alamat}</Text>}
          </View>
        </View>
        <Text style={s.judul}>{l.judul}</Text>
        <Text>Tanggal cetak: {l.tanggalCetak}</Text>
        <Text style={{ marginBottom: 8 }}>Filter: {l.filter}</Text>

        <Baris kepala isi={l.kolom.map((c) => c.label)} />
        {l.baris.slice(0, -1).map((b, i) => (
          <Baris key={i} isi={b} />
        ))}

        {/* Baris terakhir ikut tanda tangan, agar tidak ada halaman berisi judul kolom saja. */}
        <View wrap={false}>
          {l.baris.length ? <Baris isi={l.baris[l.baris.length - 1]} /> : <Text style={s.sel}>Tidak ada data untuk filter ini.</Text>}
          <View style={s.ttd}>
            <Text>Mengetahui,</Text>
            <Text>Ka. Kepegawaian</Text>
            <Text style={{ marginTop: 44 }}>{k.kepala || "(.............................................)"}</Text>
          </View>
        </View>
        <Text style={s.nomor} fixed render={({ pageNumber, totalPages }) => `Halaman ${pageNumber} dari ${totalPages}`} />
      </Page>
    </Document>,
  );
}
