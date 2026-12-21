import { ChevronRight, ShoppingCart } from "lucide-react";
import Link from "next/link";
import type { ShoppingItem } from "@/features/shopping/api";
import { pendingShoppingItems } from "@/features/shopping/schemas";

const PREVIEW = 3;

/**
 * «Resumen» notice (It-20), right under the streak: there are products to buy.
 * Shows the first few names and opens the list. Renders nothing when there is
 * nothing pending.
 */
export function ShoppingSummaryCard({ items }: { items: ShoppingItem[] }) {
  const pending = pendingShoppingItems(items);
  if (pending.length === 0) {
    return null;
  }
  const names = pending.slice(0, PREVIEW).map((item) => item.name);
  const more = pending.length - names.length;
  const preview = more > 0 ? `${names.join(", ")} y ${more} más` : names.join(", ");

  return (
    <Link
      href="/shopping"
      className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-4 active:bg-surface-raised"
    >
      <span
        aria-hidden
        className="flex size-12 shrink-0 items-center justify-center rounded-full bg-success text-background"
      >
        <ShoppingCart className="size-6" strokeWidth={2.25} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-sm font-medium text-muted">Lista de la compra</span>
        <span className="text-base font-semibold">
          {pending.length === 1
            ? "Tienes 1 producto por comprar"
            : `Tienes ${pending.length} productos por comprar`}
        </span>
        <span className="truncate text-sm text-muted">{preview}</span>
      </span>
      <ChevronRight aria-hidden className="size-5 shrink-0 text-muted" />
    </Link>
  );
}
