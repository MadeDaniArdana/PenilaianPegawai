"use client";

import { useEffect, useRef, useState, type ComponentProps } from "react";
import { inputClass } from "@/components/field";
import { Input } from "@/components/ui/input";

type Props = ComponentProps<"select"> & {
  label: string;
  opsi: { value: string; label: string }[];
  /** Teks yang diketik dan belum ada di daftar boleh dipakai sebagai pilihan baru. */
  bolehBaru?: boolean;
};

/**
 * Satu kolom: klik untuk membuka daftar, ketik untuk mencari. Nilainya tetap disimpan di <select> tersembunyi
 * supaya react-hook-form membacanya seperti select biasa.
 */
export function PilihanCari({ label, opsi: opsiAsli, bolehBaru, ref, id, "aria-invalid": invalid, "aria-describedby": desk, ...props }: Props) {
  const select = useRef<HTMLSelectElement | null>(null);
  const [nilai, setNilai] = useState("");
  const [cari, setCari] = useState<string | null>(null); // null = tidak sedang mengetik
  const [buka, setBuka] = useState(false);

  // react-hook-form mengisi nilai awal lewat ref, jadi baca ulang setelah dipasang.
  useEffect(() => setNilai(select.current?.value ?? ""), []);

  // Nilai yang sudah dipilih tetapi tidak ada di daftar (pilihan baru) tetap ditampilkan.
  const opsi = bolehBaru && nilai && !opsiAsli.some((o) => o.value === nilai) ? [...opsiAsli, { value: nilai, label: nilai }] : opsiAsli;
  const terpilih = opsi.find((o) => o.value === nilai);
  const kata = (cari ?? "").trim().toLocaleLowerCase("id");
  const tampil = opsi.filter((o) => o.label.toLocaleLowerCase("id").includes(kata) || o.value.toLocaleLowerCase("id").includes(kata));

  const baru = bolehBaru && cari?.trim() && !opsi.some((o) => o.label.toLocaleLowerCase("id") === kata) ? cari.trim() : null;

  function pilih(value: string) {
    const el = select.current!;
    // Opsi baru harus ada di <select> dulu supaya nilainya bisa dipasang.
    if (![...el.options].some((o) => o.value === value)) el.add(new Option(value, value));
    el.value = value;
    el.dispatchEvent(new Event("change", { bubbles: true }));
    setNilai(value);
    setCari(null);
    setBuka(false);
  }

  return (
    <div
      className="relative"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          setBuka(false);
          setCari(null);
        }
      }}
    >
      <select
        {...props}
        ref={(el) => {
          select.current = el;
          if (typeof ref === "function") ref(el);
          else if (ref) ref.current = el;
        }}
        tabIndex={-1}
        aria-hidden
        className="sr-only"
      >
        <option value="">Pilih...</option>
        {opsi.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      <Input
        type="text"
        role="combobox"
        aria-expanded={buka}
        id={id}
        aria-invalid={invalid}
        aria-describedby={desk}
        autoComplete="off"
        className={inputClass}
        placeholder={bolehBaru ? `Pilih atau ketik ${label.toLocaleLowerCase("id")} baru...` : `Pilih ${label.toLocaleLowerCase("id")}...`}
        value={cari ?? terpilih?.label ?? ""}
        onFocus={() => setBuka(true)}
        onClick={() => setBuka(true)}
        onChange={(e) => {
          setCari(e.target.value);
          setBuka(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            if (buka && kata) {
              if (tampil.length) pilih(tampil[0].value);
              else if (baru) pilih(baru);
            }
          }
          if (e.key === "Escape") setBuka(false);
        }}
      />
      {buka && (
        <ul role="listbox" className="absolute z-50 mt-1 max-h-56 w-full overflow-auto rounded-lg border bg-popover p-1 shadow-md">
          {tampil.map((o) => (
            <li
              key={o.value}
              role="option"
              aria-selected={o.value === nilai}
              tabIndex={-1}
              className="cursor-pointer rounded-md px-3 py-2 hover:bg-accent aria-selected:font-semibold"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pilih(o.value)}
            >
              {o.label}
            </li>
          ))}
          {baru && (
            <li
              role="option"
              aria-selected={false}
              tabIndex={-1}
              className="cursor-pointer rounded-md px-3 py-2 font-medium text-primary hover:bg-accent"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pilih(baru)}
            >
              + Tambah &ldquo;{baru}&rdquo;
            </li>
          )}
          {tampil.length === 0 && !baru && <li className="px-3 py-2 text-muted-foreground">Tidak ada pilihan yang cocok.</li>}
        </ul>
      )}
    </div>
  );
}
