/* eslint-disable jsx-a11y/alt-text -- <Image> milik react-pdf, bukan elemen HTML */
import { Document, Font, Image, Page, renderToBuffer, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { Laporan } from "@/modules/laporan/service";
import { kop, logo } from "../kop";
import { pecah, rentangSama } from "../susun";

const BIRU = "#1e3a8a";
const GARIS = "#475569";
const SIDEBAR = "#14275e";
// Kata tidak dipenggal ("Ser-tifikasi"); hanya teks sangat panjang tanpa spasi (mis. email) yang dipotong.
Font.registerHyphenationCallback((kata) => (kata.length > 24 ? (kata.match(/.{1,12}/g) ?? [kata]) : [kata]));
const ANGKA = /^[\d.,\-/]+$/;

const s = StyleSheet.create({
  halaman: { padding: 28, paddingBottom: 40, fontSize: 8, fontFamily: "Helvetica" },
  kop: { flexDirection: "row", alignItems: "center", borderBottomWidth: 2, borderColor: BIRU, paddingBottom: 8, marginBottom: 10 },
  logo: { width: 52, height: 52, objectFit: "contain" },
  tengah: { flex: 1, textAlign: "center" },
  universitas: { fontSize: 14, fontFamily: "Helvetica-Bold", color: BIRU },
  judul: { fontSize: 11, fontFamily: "Helvetica-Bold", textAlign: "center", marginBottom: 2 },
  keterangan: { textAlign: "center", marginBottom: 8 },
  // Tiap sel menggambar garis kanan dan bawah; bingkai luar memberi garis atas dan kiri.
  tabel: { borderLeftWidth: 0.8, borderColor: GARIS },
  baris: { flexDirection: "row" },
  sel: { borderRightWidth: 0.8, borderBottomWidth: 0.8, borderColor: GARIS, padding: 3, justifyContent: "center" },
  kepala: { backgroundColor: SIDEBAR, color: "#ffffff", fontFamily: "Helvetica-Bold", textAlign: "center", borderColor: "#cbd5e1" },
  ringkasan: { backgroundColor: "#e0e7ff", fontFamily: "Helvetica-Bold" },
  ttd: { flexDirection: "row", justifyContent: "space-between", marginTop: 20, paddingHorizontal: 24 },
  penanda: { width: 200 },
  ruang: { height: 46 },
  gambar: { height: 46, width: 120, objectFit: "contain", objectPositionX: 0 },
  nama: { fontFamily: "Helvetica-Bold", marginTop: 2 },
  nomor: { position: "absolute", bottom: 18, right: 28 },
  bagian: { backgroundColor: "#c7d2fe", fontFamily: "Helvetica-Bold" },
  // Matriks kompetensi
  m: { borderRightWidth: 0.6, borderBottomWidth: 0.6, borderColor: GARIS, justifyContent: "center", alignItems: "center", paddingHorizontal: 2 },
  mBaris: { flexDirection: "row", height: 11.5 },
  tebal: { fontFamily: "Helvetica-Bold" },
});

// Tema biru yang sama dengan tabel lain; SIDEBAR = judul bertulisan putih.
const WARNA = { muda: "#e0e7ff", pucat: "#eef2f9", sedang: "#c7d2fe" };
const PER_HALAMAN = 10;
const LEBAR = { grup: 80, label: 105, skor: 36, jumlah: 36, nilai: 54 };
const ORANG = LEBAR.jumlah + LEBAR.nilai;
const KIRI = LEBAR.grup + LEBAR.label + LEBAR.skor;
const bulat = (n: number) => String(Math.round(n * 100) / 100).replace(".", ",");

function Sel({ w, h, warna, tebal, kiri, children }: { w: number; h?: number; warna?: string; tebal?: boolean; kiri?: boolean; children?: React.ReactNode }) {
  return (
    <View style={[s.m, { width: w }, h ? { height: h } : {}, warna ? { backgroundColor: warna } : {}, warna === SIDEBAR ? { color: "#ffffff", borderColor: "#cbd5e1" } : {}, kiri ? { alignItems: "flex-start" } : {}]}>
      <Text style={[{ textAlign: kiri ? "left" : "center" }, tebal ? s.tebal : {}]}>{children}</Text>
    </View>
  );
}

/** Matriks seperti lembar "NILAI KOMPETENSI", A3, sepuluh pegawai per halaman. */
function pdfMatriks(l: Laporan, m: NonNullable<Laporan["matriks"]>, kepala: React.ReactNode, tanda: React.ReactNode): Promise<Buffer> {
  const halaman = Math.max(1, Math.ceil(m.orang.length / PER_HALAMAN));
  return renderToBuffer(
    <Document title={l.judul} author={kop().universitas}>
      {Array.from({ length: halaman }, (_, h) => {
        const awal = h * PER_HALAMAN;
        const orang = m.orang.slice(awal, awal + PER_HALAMAN);
        const potong = <T,>(x: T[]) => x.slice(awal, awal + PER_HALAMAN);
        return (
          <Page key={h} size="A3" orientation="landscape" style={[s.halaman, { fontSize: 7.5 }]}>
            {kepala}
            {!orang.length ? (
              <Text>Tidak ada data untuk filter ini.</Text>
            ) : (
              <View style={{ width: KIRI + orang.length * ORANG, alignSelf: "center" }}>
                <View style={[s.baris, s.tabel, { borderTopWidth: 0.8 }]}>
                  <Sel w={LEBAR.grup + LEBAR.label} warna={SIDEBAR} tebal>VARIABEL KOMPETENSI</Sel>
                  <Sel w={LEBAR.skor} warna={SIDEBAR} tebal>Bobot Nilai</Sel>
                  <View>
                    <Sel w={orang.length * ORANG} h={13} warna={SIDEBAR} tebal>NAMA TENAGA KEPENDIDIKAN</Sel>
                    <View style={s.baris}>
                      {rentangSama(orang.map((o) => o.unit)).map(([a, z]) => (
                        <Sel key={a} w={(z - a + 1) * ORANG} h={20} warna={WARNA.sedang} tebal>
                          Unit Kerja: {orang[a].unit}
                        </Sel>
                      ))}
                    </View>
                    <View style={s.baris}>
                      {orang.map((o, i) => (
                        <View key={i}>
                          <Sel w={ORANG} h={22} warna={WARNA.muda} tebal>{o.nama}</Sel>
                          <Sel w={ORANG} h={31}>{o.jabatan}</Sel>
                          <View style={s.mBaris}>
                            <Sel w={LEBAR.jumlah}>Jumlah</Sel>
                            <Sel w={LEBAR.nilai} warna={WARNA.pucat}>Nilai</Sel>
                          </View>
                        </View>
                      ))}
                    </View>
                  </View>
                </View>
                {m.kelompok.map((g) => (
                  <View key={g.nama} style={[s.tabel, { marginTop: 3, borderTopWidth: 0.8 }]} wrap={false}>
                    <View style={s.baris}>
                      <Sel w={LEBAR.grup} tebal kiri>{g.nama}</Sel>
                      <View>
                        {g.baris.map((b) => (
                          <View key={b.label} style={s.mBaris}>
                            <Sel w={LEBAR.label} warna={WARNA.muda}>{b.label}</Sel>
                            <Sel w={LEBAR.skor} warna={WARNA.pucat}>{b.skor}</Sel>
                            {potong(b.isi).map((x, i) => (
                              <View key={i} style={s.baris}>
                                <Sel w={LEBAR.jumlah}>{x.jumlah || ""}</Sel>
                                <Sel w={LEBAR.nilai}>{bulat(x.nilai)}</Sel>
                              </View>
                            ))}
                          </View>
                        ))}
                      </View>
                    </View>
                    <View style={s.mBaris}>
                      <Sel w={KIRI} tebal>JUMLAH</Sel>
                      {potong(g.jumlah).map((x, i) => (
                        <View key={i} style={s.baris}>
                          <Sel w={LEBAR.jumlah} warna={WARNA.muda} tebal>{x.jumlah}</Sel>
                          <Sel w={LEBAR.nilai} warna={WARNA.pucat} tebal>{bulat(x.nilai)}</Sel>
                        </View>
                      ))}
                    </View>
                    <View style={s.mBaris}>
                      <Sel w={KIRI} tebal>TOTAL NILAI ({g.persen}%)</Sel>
                      {potong(g.total).map((n, i) => (
                        <Sel key={i} w={ORANG} warna={WARNA.sedang} tebal>{bulat(n)}</Sel>
                      ))}
                    </View>
                  </View>
                ))}
                <View style={[s.mBaris, s.tabel, { marginTop: 3, borderTopWidth: 0.8, height: 15 }]}>
                  <Sel w={KIRI} warna={SIDEBAR} tebal>NILAI TENAGA KEPENDIDIKAN</Sel>
                  {potong(m.akhir).map((n, i) => (
                    <Sel key={i} w={ORANG} warna={SIDEBAR} tebal>{bulat(n)}</Sel>
                  ))}
                </View>
                <View style={[s.mBaris, s.tabel, { height: 15 }]}>
                  <Sel w={KIRI} warna={WARNA.sedang} tebal>NILAI ({m.persenAkhir}%)</Sel>
                  {potong(m.akhirPersen).map((n, i) => (
                    <Sel key={i} w={ORANG} warna={WARNA.sedang} tebal>{bulat(n)}</Sel>
                  ))}
                </View>
              </View>
            )}
            {h === halaman - 1 && tanda}
            <Text style={s.nomor} fixed render={({ pageNumber, totalPages }) => `Halaman ${pageNumber} dari ${totalPages}`} />
          </Page>
        );
      })}
    </Document>,
  );
}

export function buatPdf(l: Laporan): Promise<Buffer> {
  const k = kop();
  const gambarLogo = logo();
  const n = l.kolom.length;
  const gabung = l.gabung ?? 0;
  const ringkasan = new Set(l.ringkasan);
  const jumlah = (dari: number, sampai = n) => l.kolom.slice(dari, sampai).reduce((a, c) => a + c.lebar, 0);
  /** Lebar kolom [dari, sampai) relatif terhadap wadah yang berisi kolom `wadah` dan seterusnya. */
  const lebar = (dari: number, sampai: number, wadah = 0) => `${(jumlah(dari, sampai) / jumlah(wadah)) * 100}%`;

  const Kepala = () => (
    <View style={[s.baris, s.tabel, { borderTopWidth: 0.8 }]} fixed>
      {rentangSama(l.kolom.map((c, i) => c.grup ?? `-${i}`)).map(([a, z]) =>
        l.kolom[a].grup ? (
          <View key={a} style={{ width: lebar(a, z + 1) }}>
            <View style={[s.sel, s.kepala, { height: 17 }]}>
              <Text>{l.kolom[a].grup}</Text>
            </View>
            <View style={[s.baris, { flexGrow: 1 }]}>
              {l.kolom.slice(a, z + 1).map((c) => (
                <View key={c.label} style={[s.sel, s.kepala, { width: `${(c.lebar / jumlah(a, z + 1)) * 100}%` }]}>
                  <Text>{c.label}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : (
          <View key={a} style={[s.sel, s.kepala, { width: lebar(a, a + 1) }]}>
            <Text>{l.kolom[a].label}</Text>
          </View>
        ),
      )}
    </View>
  );

  /** Satu baris mulai kolom `wadah` (kolom sebelumnya sudah digambar sebagai sel gabungan). */
  const Baris = ({ i, wadah }: { i: number; wadah: number }) => {
    const b = l.baris[i];
    if (ringkasan.has(i)) {
      const awal = Math.max(wadah, 1);
      return (
        <View style={s.baris} wrap={false}>
          <Text style={[s.sel, s.ringkasan, { width: lebar(awal, n - 2, wadah), textAlign: "center" }]}>{b[1]}</Text>
          <Text style={[s.sel, s.ringkasan, { width: lebar(n - 2, n - 1, wadah), textAlign: "center" }]}>{b[n - 2]}</Text>
          <Text style={[s.sel, s.ringkasan, { width: lebar(n - 1, n, wadah) }]}>{b[n - 1]}</Text>
        </View>
      );
    }
    return (
      <View style={[s.baris, { flexGrow: 1 }]} wrap={false}>
        {b.slice(wadah).map((teks, j) => (
          <Text
            key={j}
            style={[s.sel, { width: lebar(wadah + j, wadah + j + 1, wadah), textAlign: ANGKA.test(teks) ? "center" : "left" }]}
          >
            {teks}
          </Text>
        ))}
      </View>
    );
  };

  /** Sel gabungan disusun bersarang agar tingginya mengikuti isi. */
  const blok = (daftar: number[], tingkat: number): React.ReactNode => {
    if (tingkat >= gabung) return daftar.map((i) => <Baris key={i} i={i} wadah={tingkat} />);
    const kunci = daftar.map((i) => (tingkat > 0 && ringkasan.has(i) ? `ringkasan-${i}` : l.baris[i][tingkat]));
    return rentangSama(kunci).map(([a, z]) => {
      const bagian = daftar.slice(a, z + 1);
      if (tingkat > 0 && ringkasan.has(bagian[0])) return <Baris key={bagian[0]} i={bagian[0]} wadah={tingkat} />;
      return (
        <View key={bagian[0]} style={[s.baris, { flexGrow: 1 }]}>
          <View style={[s.sel, { width: lebar(tingkat, tingkat + 1, tingkat), alignItems: "center" }]}>
            <Text style={{ textAlign: "center" }}>{l.baris[bagian[0]][tingkat]}</Text>
          </View>
          <View style={{ width: lebar(tingkat + 1, n, tingkat) }}>{blok(bagian, tingkat + 1)}</View>
        </View>
      );
    });
  };

  // Pecahan per unit kerja; judul unit menempel pada pecahan pertamanya.
  const bagian = new Set(l.bagian);
  const segmen: { judul?: string; baris: number[] }[] = [];
  l.baris.forEach((b, i) => {
    if (bagian.has(i)) segmen.push({ judul: b[0], baris: [] });
    else if (segmen.length) segmen[segmen.length - 1].baris.push(i);
    else segmen.push({ baris: [i] });
  });
  const potongan = segmen.flatMap((g) =>
    pecah(g.baris, (i, tingkat) => l.baris[i][tingkat], gabung, 18).map((baris, j) => ({
      judul: j === 0 ? g.judul : undefined,
      baris,
    })),
  );
  const isiPotongan = (p: (typeof potongan)[number]) => (
    <>
      {!!p.judul && <Text style={[s.sel, s.bagian]}>{p.judul}</Text>}
      {blok(p.baris, 0)}
    </>
  );

  const Tanda = () => (
    <View style={s.ttd}>
      {l.penanda.map((p) => (
        <View key={p.jabatan} style={s.penanda}>
          <Text>{p.salam}</Text>
          <Text>{p.jabatan},</Text>
          {p.gambar ? <Image style={s.gambar} src={{ data: p.gambar.isi, format: p.gambar.ext }} /> : <View style={s.ruang} />}
          <Text style={s.nama}>{p.nama ?? "(..............................)"}</Text>
        </View>
      ))}
    </View>
  );

  const kepalaHalaman = (
    <>
        <View style={s.kop}>
          {gambarLogo ? <Image style={s.logo} src={{ data: gambarLogo, format: "png" }} /> : <View style={s.logo} />}
          <View style={s.tengah}>
            <Text style={s.universitas}>{k.universitas}</Text>
            <Text>{k.unit}</Text>
            {!!k.alamat && <Text>{k.alamat}</Text>}
          </View>
          {/* Penyeimbang agar teks kop benar-benar di tengah. */}
          <View style={s.logo} />
        </View>
        <Text style={s.judul}>{l.judul.toUpperCase()}</Text>
        <Text style={s.keterangan}>
          Tanggal cetak: {l.tanggalCetak} | Filter: {l.filter}
        </Text>
    </>
  );

  if (l.matriks) return pdfMatriks(l, l.matriks, kepalaHalaman, <Tanda />);

  // Waktu susun react-pdf naik kuadratik untuk satu aliran panjang. Tabel besar dipecah menjadi beberapa
  // aliran; harganya: halaman terakhir tiap aliran bisa tidak penuh. Data seukuran kampus tidak dipecah.
  // ponytail: dipecah menurut jumlah baris, bukan tinggi halaman.
  const aliran: (typeof potongan)[] = [[]];
  const besar = l.baris.length > 300;
  let isiAliran = 0;
  for (const p of potongan) {
    if (besar && isiAliran >= 150) {
      aliran.push([]);
      isiAliran = 0;
    }
    aliran[aliran.length - 1].push(p);
    isiAliran += p.baris.length;
  }

  return renderToBuffer(
    <Document title={l.judul} author={k.universitas}>
      {aliran.map((isi, a) => {
        const terakhir = a === aliran.length - 1;
        return (
          <Page key={a} size={l.kertas ?? "A4"} orientation="landscape" style={s.halaman}>
            {a === 0 && kepalaHalaman}

            <Kepala />
            {(terakhir ? isi.slice(0, -1) : isi).map((p) => (
              <View key={p.baris[0]} style={s.tabel} wrap={false}>
                {isiPotongan(p)}
              </View>
            ))}
            {/* Potongan terakhir ikut tanda tangan, agar tanda tangan tidak sendirian di halaman baru. */}
            {terakhir && (
              <View wrap={false}>
                <View style={s.tabel}>
                  {isi.length ? isiPotongan(isi[isi.length - 1]) : <Text style={s.sel}>Tidak ada data untuk filter ini.</Text>}
                </View>
                <Tanda />
              </View>
            )}
            <Text style={s.nomor} fixed render={({ pageNumber, totalPages }) => `Halaman ${pageNumber} dari ${totalPages}`} />
          </Page>
        );
      })}
    </Document>,
  );
}
