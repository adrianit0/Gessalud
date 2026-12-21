import { Plus } from "lucide-react";

interface CatalogRowProps {
  title: string;
  detail: string;
  onOpen?: () => void;
  onQuickAdd: () => void;
  quickAddLabel: string;
}

/**
 * Row of the «Añadir» sheets (diary and shopping list): tap opens the detail;
 * the "+" adds right away (≤ 3 taps in total).
 */
export function CatalogRow({ title, detail, onOpen, onQuickAdd, quickAddLabel }: CatalogRowProps) {
  return (
    <li className="flex items-center gap-2 border-b border-border last:border-b-0">
      <button
        type="button"
        onClick={onOpen ?? onQuickAdd}
        className="flex min-h-14 min-w-0 flex-1 flex-col justify-center py-2 text-left"
      >
        <span className="truncate text-sm font-medium">{title}</span>
        <span className="text-xs text-muted">{detail}</span>
      </button>
      <button
        type="button"
        onClick={onQuickAdd}
        aria-label={quickAddLabel}
        className="flex size-11 shrink-0 items-center justify-center rounded-full border border-border text-accent active:bg-surface-raised"
      >
        <Plus aria-hidden className="size-5" />
      </button>
    </li>
  );
}
