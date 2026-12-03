/* eslint-disable jsx-a11y/alt-text -- <Image> milik react-pdf, bukan elemen HTML */
import { Document, Font, Image, Page, renderToBuffer, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { Laporan } from "@/modules/laporan/service";
import { barisTtd, kop, logo, rasioLogo } from "../kop";
import { pecah, rentangSama } from "../susun";

const GARIS = "#475569";
/** Margin halaman (pt), sama di semua sisi. Lebar isi tabel dihitung dari angka ini. */
const MARGIN = 30;
const SIDEBAR = "#14275e";
// Kata tidak dipenggal ("Ser-tifikasi"); hanya teks sangat panjang tanpa spasi (mis. email) yang dipotong.
Font.registerHyphenationCallback((kata) => (kata.length > 24 ? (kata.match(/.{1,12}/g) ?? [kata]) : [kata]));
const ANGKA = /^[\d.,\-/]+$/;
/** Banyak halaman dari isi PDF: tiap objek halaman bertanda /Type /Page (bukan /Pages). */
const jumlahHalaman = (pdf: Buffer) => (pdf.toString("latin1").match(/\/Type\s*\/Page(?![s\w])/g) ?? []).length || 1;

const s = StyleSheet.create({
  halaman: { padding: MARGIN, fontSize: 8, fontFamily: "Helvetica" },
  // Kop seperti contoh layout: logo di kiri, tiga baris di tengah (judul, universitas, filter dan tanggal cetak).
  kop: { flexDirection: "row", alignItems: "center", marginBottom: 10 },
  logo: { height: 40, objectFit: "contain", objectPositionX: 0 },
  tengah: { flex: 1, textAlign: "center" },
  judul: { fontSize: 12, fontFamily: "Helvetica-Bold", textAlign: "center" },
  universitas: { fontSize: 10, fontFamily: "Helvetica-Bold", textAlign: "center" },
  keterangan: { textAlign: "center" },
  // Tiap sel menggambar garis kanan dan bawah; bingkai luar memberi garis atas dan kiri.
  tabel: { borderLeftWidth: 0.8, borderColor: GARIS },
  baris: { flexDirection: "row" },
  sel: { borderRightWidth: 0.8, borderBottomWidth: 0.8, borderColor: GARIS, padding: 3, justifyContent: "center", flexShrink: 0 },
  kepala: { backgroundColor: SIDEBAR, color: "#ffffff", fontFamily: "Helvetica-Bold", textAlign: "center", borderColor: "#cbd5e1" },
  ringkasan: { backgroundColor: "#e0e7ff", fontFamily: "Helvetica-Bold" },
  ttd: { marginTop: 22, paddingHorizontal: 12 },
  ttdBaris: { flexDirection: "row", justifyContent: "space-between", marginBottom: 28 },
  penanda: { width: 250 },
  penandaKanan: { alignItems: "flex-end", textAlign: "right" },
  tengahTtd: { flex: 1, textAlign: "center" },
  ruang: { height: 54 }, // ruang tanda tangan ala surat resmi
  nama: { fontFamily: "Helvetica-Bold", marginTop: 2 },
  nomor: { position: "absolute", bottom: 12, right: MARGIN },
  cetak: { position: "absolute", bottom: 12, left: MARGIN },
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

// Kolom kanan rata kanan, kolom kiri rata kiri.
function Penandatangan({ p, kanan }: { p?: Laporan["penanda"][number]; kanan?: boolean }) {
  return (
    <View style={kanan ? [s.penanda, s.penandaKanan] : s.penanda}>
      {p && (
        <>
          <Text>{p.salam || " "}</Text>
          <Text>{p.jabatan},</Text>
          <View style={s.ruang} />
          <Text style={s.nama}>{p.nama ?? "(..............................)"}</Text>
        </>
      )}
    </View>
  );
}

/** Blok tanda tangan; tidak pernah terpotong antar halaman. */
function BlokTtd({ penanda }: { penanda: Laporan["penanda"] }) {
  return (
    <View style={s.ttd} wrap={false}>
      {barisTtd(penanda).map((b, i) => (
        <View key={i} style={s.ttdBaris}>
          <Penandatangan p={b.kiri} />
          <Text style={s.tengahTtd}>{b.tengah}</Text>
          <Penandatangan p={b.kanan} kanan />
        </View>
      ))}
    </View>
  );
}

/**
 * Dokumen beberapa bagian (satu per semester, lalu gabungan Ganjil/Genap) dalam satu PDF. Tiap bagian mulai di
 * halaman baru dengan kop dan header tabel sendiri; header tabel berulang di tiap halaman bagian itu.
 * Tanda tangan di akhir bagian terakhir. Bila tidak muat di sisa halaman terakhir, 1-3 baris data terakhir ikut
 * pindah ke halaman tanda tangan (tidak ada halaman yang hanya berisi tanda tangan); bila muat, tidak ada yang pindah.
 */
async function buatPdfSeksi(l: Laporan): Promise<Buffer> {
  const k = kop();
  const gambarLogo = logo();
  const seksi = l.seksi!;
  const ISI = 841.89 - 2 * MARGIN - 1;
  const lebar = (kolom: Laporan["kolom"], dari: number, sampai: number) =>
    (kolom.slice(dari, sampai).reduce((a, c) => a + c.lebar, 0) / kolom.reduce((a, c) => a + c.lebar, 0)) * ISI;

  const KepalaTabel = ({ kolom }: { kolom: Laporan["kolom"] }) => (
    <View style={[s.baris, s.tabel, { borderTopWidth: 0.8 }]}>
      {rentangSama(kolom.map((c, i) => c.grup ?? `-${i}`)).map(([a, z]) =>
        kolom[a].grup ? (
          <View key={a} style={{ width: lebar(kolom, a, z + 1), flexShrink: 0 }}>
            <View style={[s.sel, s.kepala, { minHeight: 17 }]}>
              <Text>{kolom[a].grup}</Text>
            </View>
            <View style={[s.baris, { flexGrow: 1 }]}>
              {kolom.slice(a, z + 1).map((c, x) => (
                <View key={c.label} style={[s.sel, s.kepala, { width: lebar(kolom, a + x, a + x + 1) }]}>
                  <Text>{c.label}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : (
          <View key={a} style={[s.sel, s.kepala, { width: lebar(kolom, a, a + 1) }]}>
            <Text>{kolom[a].label}</Text>
          </View>
        ),
      )}
    </View>
  );

  const Kop = ({ subjudul }: { subjudul: string }) => (
    <View style={s.kop}>
      {gambarLogo && <Image style={[s.logo, { width: 40 * rasioLogo(gambarLogo) }]} src={{ data: gambarLogo, format: "png" }} />}
      <View style={s.tengah}>
        <Text style={s.judul}>{l.judul.toUpperCase()}</Text>
        <Text style={s.universitas}>{k.universitas}</Text>
        {!!k.alamat && <Text style={s.keterangan}>{k.alamat}</Text>}
        <Text style={s.keterangan}>{subjudul}</Text>
      </View>
      {gambarLogo && <View style={{ width: 40 * rasioLogo(gambarLogo) }} />}
    </View>
  );

  /** `unit`: kolom Unit Kerja yang digabung visual: teks hanya di baris pertama grup, garis bawah hanya di baris terakhir. */
  type Gabung = Record<number, { awal: boolean; akhir: boolean }>;
  /**
   * Kolom Jabatan dan Unit Kerja yang sama berurutan digabung visual: teks di baris pertama grup dan diulang di
   * baris pertama tiap halaman baru; garis bawah hanya di baris terakhir grup. `halaman[i]` = halaman baris ke-i.
   */
  const BarisData = ({ kolom, b, gabung, i, halaman }: { kolom: Laporan["kolom"]; b: string[]; gabung?: Gabung; i: number; halaman: number[] }) => (
    <View style={s.baris} wrap={false}>
      {b.map((teks, j) => {
        const g = gabung?.[j];
        const gaya = [s.sel, { width: lebar(kolom, j, j + 1), textAlign: ANGKA.test(teks) ? ("center" as const) : ("left" as const) }, ...(g && !g.akhir ? [{ borderBottomWidth: 0 }] : [])];
        if (!g) return <Text key={j} style={gaya}>{teks}</Text>;
        return (
          <Text
            key={j}
            style={gaya}
            render={({ pageNumber }) => {
              halaman[i] = pageNumber;
              return g.awal || halaman[i - 1] !== pageNumber ? teks : "";
            }}
          />
        );
      })}
    </View>
  );
  /** Info penggabungan untuk baris ke-i: kolom Unit Kerja, dan Jabatan (per unit). */
  const infoGabung = (kolom: Laporan["kolom"], semua: string[][], i: number): Gabung | undefined => {
    const unit = kolom.findIndex((c) => c.label === "Unit Kerja");
    if (unit < 0) return undefined;
    const jabatan = kolom.findIndex((c) => c.label === "Jabatan");
    const sama = (cols: number[], a: number, z: number) => cols.every((c) => semua[a][c] === semua[z][c]);
    const kolomGabung = [[unit], ...(jabatan >= 0 ? [[unit, jabatan]] : [])];
    return Object.fromEntries(
      kolomGabung.map((cols) => [
        cols[cols.length - 1],
        { awal: i === 0 || !sama(cols, i - 1, i), akhir: i === semua.length - 1 || !sama(cols, i + 1, i) },
      ]),
    );
  };

  /** Halaman tempat baris terakhir bagian terakhir mendarat; diisi oleh penanda tanpa tinggi di lintasan pertama. */
  let akhirTabel = 0;
  const dokumen = (gabungTtd: boolean) => (
    <Document title={l.judul} author={k.universitas}>
      {seksi.map((sk, n) => {
        const terakhir = n === seksi.length - 1;
        const ikut = terakhir && gabungTtd ? Math.min(3, sk.baris.length) : 0;
        const halaman: number[] = []; // halaman tiap baris, diisi saat tata letak
        const utama = sk.baris.slice(0, sk.baris.length - ikut);
        const ekor = sk.baris.slice(sk.baris.length - ikut);
        return (
          <Page key={n} size="A4" orientation="landscape" style={s.halaman}>
            <Kop subjudul={sk.subjudul} />
            <View fixed render={() => <KepalaTabel kolom={sk.kolom} />} />
            <View style={s.tabel}>
              {utama.map((b, i) => (
                <BarisData key={i} kolom={sk.kolom} b={b} gabung={infoGabung(sk.kolom, sk.baris, i)} i={i} halaman={halaman} />
              ))}
            </View>
            {!sk.baris.length && <Text style={s.sel}>Tidak ada data untuk filter ini.</Text>}
            {terakhir && ikut > 0 && (
              <View wrap={false}>
                <View style={s.tabel}>
                  {ekor.map((b, i) => (
                    <BarisData key={i} kolom={sk.kolom} b={b} gabung={infoGabung(sk.kolom, sk.baris, utama.length + i)} i={utama.length + i} halaman={halaman} />
                  ))}
                </View>
                <BlokTtd penanda={l.penanda} />
              </View>
            )}
            {terakhir && ikut === 0 && (
              <>
                <View
                  render={({ pageNumber }) => {
                    akhirTabel = pageNumber;
                    return null;
                  }}
                />
                <BlokTtd penanda={l.penanda} />
              </>
            )}
            <Text style={s.cetak} fixed render={() => `Dicetak ${l.tanggalCetak}`} />
            <Text style={s.nomor} fixed render={({ pageNumber, totalPages }) => `Halaman ${pageNumber} dari ${totalPages}`} />
          </Page>
        );
      })}
    </Document>
  );

  // Lintasan pertama: tanda tangan utuh di akhir. Bila tidak membuat halaman baru, itu hasilnya.
  const coba = await renderToBuffer(dokumen(false));
  if (jumlahHalaman(coba) === akhirTabel) return coba;
  return renderToBuffer(dokumen(true));
}

export async function buatPdf(l: Laporan): Promise<Buffer> {
  if (l.seksi) return buatPdfSeksi(l);
  const k = kop();
  const gambarLogo = logo();
  const n = l.kolom.length;
  const gabung = l.gabung ?? 0;
  const ringkasan = new Set(l.ringkasan);
  const jumlah = (dari: number, sampai = n) => l.kolom.slice(dari, sampai).reduce((a, c) => a + c.lebar, 0);
  // Lebar isi halaman (pt) dikurangi bingkai kiri. Semua lebar kolom dihitung absolut dari angka yang sama, jadi garis
  // kolom header, isi, dan sel gabungan jatuh di titik yang sama.
  const ISI = (l.kertas === "A3" ? 1190.55 : 841.89) - 2 * MARGIN - 1;
  /** Lebar kolom [dari, sampai) dalam pt. `_wadah` dipertahankan agar pemanggil lama tetap jalan. */
  const lebar = (dari: number, sampai: number, _wadah = 0) => (jumlah(dari, sampai) / jumlah(0)) * ISI;

  const KepalaIsi = () => (
    <View style={[s.baris, s.tabel, { borderTopWidth: 0.8 }]}>
      {rentangSama(l.kolom.map((c, i) => c.grup ?? `-${i}`)).map(([a, z]) =>
        l.kolom[a].grup ? (
          <View key={a} style={{ width: lebar(a, z + 1), flexShrink: 0 }}>
            <View style={[s.sel, s.kepala, { minHeight: 17 }]}>
              <Text>{l.kolom[a].grup}</Text>
            </View>
            <View style={[s.baris, { flexGrow: 1 }]}>
              {l.kolom.slice(a, z + 1).map((c) => (
                <View key={c.label} style={[s.sel, s.kepala, { width: lebar(l.kolom.indexOf(c), l.kolom.indexOf(c) + 1) }]}>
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

  /** Header tabel utama; berulang di tiap halaman sampai halaman `sampai` (bila diberi), lalu berhenti. */
  const Kepala = ({ sampai }: { sampai?: number }) => (
    <View fixed render={({ pageNumber }) => (sampai === undefined || pageNumber <= sampai ? <KepalaIsi /> : null)} />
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
          <View style={{ width: lebar(tingkat + 1, n), flexShrink: 0 }}>{blok(bagian, tingkat + 1)}</View>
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

  const Tanda = () => <BlokTtd penanda={l.penanda} />;

  const kepalaHalaman = (
    <View style={s.kop}>
      {/* Kop surat di pojok kiri atas, sejajar dengan judul. */}
      {gambarLogo && <Image style={[s.logo, { width: 40 * rasioLogo(gambarLogo) }]} src={{ data: gambarLogo, format: "png" }} />}
      <View style={s.tengah}>
        <Text style={s.judul}>{l.judul.toUpperCase()}</Text>
        <Text style={s.universitas}>{k.universitas}</Text>
        {!!k.alamat && <Text style={s.keterangan}>{k.alamat}</Text>}
        <Text style={s.keterangan}>
          {l.filter} (dicetak {l.tanggalCetak})
        </Text>
      </View>
      {/* Penyeimbang selebar kop surat agar judul tetap di tengah halaman. */}
      {gambarLogo && <View style={{ width: 40 * rasioLogo(gambarLogo) }} />}
    </View>
  );

  // Tabel tambahan (ringkasan tahunan) mengalir tepat di bawah tabel utama. Lebar kolomnya mengikuti kolom tabel
  // utama (`span`), jadi garis vertikal kedua tabel sejajar.
  type T = NonNullable<Laporan["tambahan"]>[number];
  /** Diisi hanya pada lintasan penghitung: mencatat halaman tempat judul tabel tambahan mendarat. */
  let catat: ((halaman: number) => void) | undefined;
  /** Mencatat halaman tempat baris terakhir tabel utama mendarat (penanda kosong, tanpa tinggi). */
  let catatUtama: ((halaman: number) => void) | undefined;
  const lebarT = (t: T, j: number) => {
    const awal = t.kolom.slice(0, j).reduce((a, c) => a + c.span, 0);
    return t.kolom.reduce((a, c) => a + c.span, 0) === n
      ? lebar(awal, awal + t.kolom[j].span)
      : (t.kolom[j].lebar / t.kolom.reduce((a, c) => a + c.lebar, 0)) * ISI;
  };
  const KepalaTambahan = ({ t }: { t: T }) => (
    <View style={[s.baris, s.tabel, { borderTopWidth: 0.8 }]} wrap={false}>
      {t.kolom.map((c, j) => (
        <Text key={c.label} style={[s.sel, s.kepala, { width: lebarT(t, j) }]}>
          {c.label}
        </Text>
      ))}
    </View>
  );
  const TabelTambahan = ({ t }: { t: T }) => {
    const bagian = new Set(t.bagian);
    return (
      <View style={{ marginTop: 14 }}>
        <Text
          style={[s.judul, { textAlign: "left", fontSize: 9, marginBottom: 4 }]}
          wrap={false}
          minPresenceAhead={70}
          render={({ pageNumber }) => {
            catat?.(pageNumber);
            return t.judul;
          }}
        />
        <KepalaTambahan t={t} />
        <View style={s.tabel}>
          {t.baris.map((b, i) =>
            bagian.has(i) ? (
              <Text key={i} style={[s.sel, s.bagian]} wrap={false} minPresenceAhead={40}>
                {b[0]}
              </Text>
            ) : (
              <View key={i} style={s.baris} wrap={false}>
                {b.map((teks, j) => (
                  <Text key={j} style={[s.sel, { width: lebarT(t, j), textAlign: j < 2 ? "left" : "center" }]}>
                    {teks}
                  </Text>
                ))}
              </View>
            ),
          )}
        </View>
      </View>
    );
  };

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

  const punyaTambahan = !!l.tambahan?.length;
  const nomorHalaman = <Text style={s.nomor} fixed render={({ pageNumber, totalPages }) => `Halaman ${pageNumber} dari ${totalPages}`} />;

  /**
   * Tiga lintasan: "utama" (tabel utama saja) dan "tabel" (plus tabel tambahan) hanya untuk menghitung halaman;
   * "akhir" menambah tanda tangan. Header tabel utama berulang sampai halaman terakhir tabel utama, header tabel
   * tambahan sesudahnya, dan tidak ada header di halaman yang hanya berisi tanda tangan.
   * Tabel sangat besar (`besar`) memakai satu lintasan: tanda tangan menempel pada potongan terakhir.
   */
  const dokumen = (mode: "utama" | "tabel" | "akhir", batas?: { utama: number; judul: number; tabel: number }) => (
    <Document title={l.judul} author={k.universitas}>
      {aliran.map((isi, a) => {
        const terakhir = a === aliran.length - 1;
        const denganTtd = terakhir && mode === "akhir";
        const gabungTtd = denganTtd && besar;
        return (
          <Page key={a} size={l.kertas ?? "A4"} orientation="landscape" style={s.halaman}>
            {a === 0 && kepalaHalaman}

            {/* Header tetap dideklarasikan di atas isi agar tampil di puncak halaman. */}
            <Kepala sampai={batas?.utama} />
            {punyaTambahan && (
              <View
                fixed
                render={({ pageNumber }) =>
                  batas && pageNumber > batas.judul && pageNumber <= batas.tabel ? <KepalaTambahan t={l.tambahan![0]} /> : null
                }
              />
            )}
            {(gabungTtd ? isi.slice(0, -1) : isi).map((p) => (
              <View key={p.baris[0]} style={s.tabel} wrap={false}>
                {isiPotongan(p)}
              </View>
            ))}
            {gabungTtd && (
              <View wrap={false}>
                <View style={s.tabel}>
                  {isi.length ? isiPotongan(isi[isi.length - 1]) : <Text style={s.sel}>Tidak ada data untuk filter ini.</Text>}
                </View>
                <Tanda />
              </View>
            )}
            {terakhir && !isi.length && <Text style={s.sel}>Tidak ada data untuk filter ini.</Text>}
            {terakhir && !gabungTtd && (
              <View
                render={({ pageNumber }) => {
                  catatUtama?.(pageNumber);
                  return null;
                }}
              />
            )}
            {terakhir && mode !== "utama" && l.tambahan?.map((t) => <TabelTambahan key={t.judul} t={t} />)}
            {denganTtd && !gabungTtd && <Tanda />}
            {nomorHalaman}
          </Page>
        );
      })}
    </Document>
  );

  if (besar) return renderToBuffer(dokumen("akhir"));
  // Jumlah halaman tabel utama dicatat oleh penanda di lintasan yang memang dijalankan, jadi tidak perlu
  // lintasan khusus "utama". Susunan tabel utama sama di semua lintasan, sehingga angkanya sama.
  let utama = 0;
  catatUtama = (halaman) => (utama = halaman);
  if (!punyaTambahan) {
    // Coba langsung: bila tanda tangan tidak tumpah ke halaman sendiri, header memang berlaku di semua
    // halaman, dan hasil ini sama persis dengan dokumen berbatas.
    const coba = await renderToBuffer(dokumen("akhir"));
    catatUtama = undefined;
    if (jumlahHalaman(coba) === utama) return coba;
    return renderToBuffer(dokumen("akhir", { utama, judul: utama, tabel: utama }));
  }
  // Halaman tempat tabel tambahan dimulai (bisa halaman terakhir tabel utama, bisa halaman baru).
  let judul = 0;
  catat = (halaman) => (judul = halaman);
  const tabel = jumlahHalaman(await renderToBuffer(dokumen("tabel")));
  catat = undefined;
  catatUtama = undefined;
  return renderToBuffer(dokumen("akhir", { utama, judul: judul || utama, tabel }));
}
