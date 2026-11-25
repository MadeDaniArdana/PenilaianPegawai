import { selectClass } from "@/components/field";
import { Button } from "@/components/ui/button";

/** Formulir GET biasa; `children` untuk filter tambahan. */
export function PilihPeriode({
  action,
  pilihan,
  nilai,
  children,
}: {
  action: string;
  pilihan: { id: string; label: string }[];
  nilai: string;
  children?: React.ReactNode;
}) {
  return (
    <form key={nilai} action={action} className="mb-3 flex flex-wrap items-center gap-2">
      <select name="periode" aria-label="Periode" defaultValue={nilai} className={`${selectClass} max-w-72`}>
        {pilihan.map((p) => (
          <option key={p.id} value={p.id}>
            {p.label}
          </option>
        ))}
      </select>
      {children}
      <Button variant="outline" size="lg" className="h-11 sm:h-9">
        Tampilkan
      </Button>
    </form>
  );
}
