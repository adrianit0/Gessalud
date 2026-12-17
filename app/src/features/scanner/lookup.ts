import type { LocalDb } from "@/features/diary/local-db";
import type { Food } from "@/features/foods/api";
import { findFoodByBarcode } from "@/features/foods/repository";
import { isValidBarcode, normalizeBarcode } from "@/features/foods/schemas";
import {
  linkScannedProduct,
  saveScannedProduct,
  touchScannedProduct,
  type ScanRecord,
} from "@/features/scanner/history";
import { fetchOffProduct, ProductLookupError } from "@/features/scanner/product";

export type ScanResolution =
  /** The barcode belongs to a live food of "Mis alimentos" (the user's values win). */
  | { kind: "food"; food: Food; record: ScanRecord | null }
  /** From the history (no network needed) or freshly from Open Food Facts. */
  | { kind: "product"; record: ScanRecord; fromHistory: boolean }
  | { kind: "not_found"; barcode: string };

/**
 * What a scanned (or typed) barcode opens (It-16, spec §5): my food first,
 * then the history, then Open Food Facts. Throws `ProductLookupError` on an
 * invalid code or when Open Food Facts cannot be reached.
 */
export async function resolveBarcode(
  db: LocalDb,
  rawBarcode: string,
  fetchFn?: typeof fetch,
): Promise<ScanResolution> {
  const barcode = normalizeBarcode(rawBarcode);
  if (!isValidBarcode(barcode)) {
    throw new ProductLookupError("El código debe tener entre 8 y 14 cifras.", false);
  }

  const food = await findFoodByBarcode(db, barcode);
  if (food) {
    const touched = await touchScannedProduct(db, barcode);
    // A food created by hand with this code: the history now points to it.
    if (touched && touched.foodId !== food.id) {
      await linkScannedProduct(db, barcode, food.id);
    }
    const record = touched ? { ...touched, foodId: food.id } : null;
    return { kind: "food", food, record };
  }

  const known = await touchScannedProduct(db, barcode);
  if (known) {
    return { kind: "product", record: known, fromHistory: true };
  }

  return refreshProduct(db, barcode, fetchFn);
}

/** Asks Open Food Facts again and stores the answer in the history. */
export async function refreshProduct(
  db: LocalDb,
  barcode: string,
  fetchFn?: typeof fetch,
): Promise<ScanResolution> {
  const lookup = await fetchOffProduct(barcode, fetchFn);
  if (lookup.kind === "not_found") {
    return { kind: "not_found", barcode };
  }
  const record = await saveScannedProduct(db, lookup.product);
  return { kind: "product", record, fromHistory: false };
}
