"use client";

import { MoreVertical } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { Button } from "@/components/ui/button";

export type ItemAksi = { label: string; ikon?: React.ReactNode; onPilih: () => void; berbahaya?: boolean; pemisah?: boolean; aktif?: boolean };

/** Kolom Aksi: satu tombol titik tiga; menunya memuat nama tiap aksi. */
export function MenuAksi({ item, label = "Aksi" }: { item: ItemAksi[]; label?: string }) {
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger asChild>
        <Button variant="ghost" size="icon-lg" aria-label={label} title={label}>
          <MoreVertical aria-hidden />
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={4} className="z-50 min-w-48 rounded-lg bg-popover p-1 text-sm text-popover-foreground shadow-lg ring-1 ring-foreground/10">
          {item.map((i, n) => (
            <div key={i.label}>
              {i.pemisah && n > 0 && <DropdownMenu.Separator className="my-1 h-px bg-border" />}
              <DropdownMenu.Item
                disabled={i.aktif === false}
                onSelect={i.onPilih}
                className={`flex min-h-10 cursor-pointer items-center gap-2 rounded-md px-3 outline-none data-disabled:pointer-events-none data-disabled:opacity-50 data-highlighted:bg-accent ${i.berbahaya ? "text-red-700" : ""}`}
              >
                {i.ikon}
                {i.label}
              </DropdownMenu.Item>
            </div>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
