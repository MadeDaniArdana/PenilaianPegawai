"use client";

import type { ComponentProps } from "react";
import { inputClass } from "@/components/field";
import { Input } from "@/components/ui/input";

type Props = Omit<ComponentProps<"input">, "value" | "onChange"> & {
  /** Nilai form tetap dd/mm/yyyy, sama seperti yang dibaca server. */
  value: string;
  onChange: (dmy: string) => void;
};

const keIso = (dmy: string) => {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(dmy ?? "");
  return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : "";
};
const keDmy = (iso: string) => (iso ? iso.split("-").reverse().join("/") : "");

/** Input tanggal bawaan browser: klik kolomnya langsung membuka kalender. */
export function InputTanggal({ value, onChange, ...props }: Props) {
  return (
    <Input
      {...props}
      type="date"
      className={inputClass}
      value={keIso(value)}
      onChange={(e) => onChange(keDmy(e.target.value))}
      onClick={(e) => {
        try {
          e.currentTarget.showPicker();
        } catch {}
      }}
    />
  );
}
