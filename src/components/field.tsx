import { Label } from "@/components/ui/label";

export const selectClass =
  "h-11 w-full rounded-lg border border-input bg-background px-2 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 sm:h-9";
export const inputClass = "h-11 sm:h-9";

export function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error && (
        <p id={`${id}-galat`} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
