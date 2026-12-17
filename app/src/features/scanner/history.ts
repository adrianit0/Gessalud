import type { LocalDb } from "@/features/diary/local-db";
import type { ScannedProduct } from "@/features/scanner/product";

/**
 * Barcode scan history (It-16, D16-1): kept only on the device, never synced
 * (no table, no Edge Function, no quota). It is also the offline cache of
 * Open Food Facts: a product scanned once opens without connection.
 */
export interface ScanRecord extends ScannedProduct {
  /** Food of "Mis alimentos" this product was moved to, if any. */
  foodId: string | null;
  firstScannedAt: string;
  lastScannedAt: string;
  scanCount: number;
  /** When the data came from Open Food Facts. */
  fetchedAt: string;
}

/** Oldest products are dropped beyond this many. */
export const HISTORY_LIMIT = 200;

async function prune(db: LocalDb): Promise<void> {
  const count = await db.scannedProducts.count();
  if (count <= HISTORY_LIMIT) {
    return;
  }
  const oldest = await db.scannedProducts
    .orderBy("lastScannedAt")
    .limit(count - HISTORY_LIMIT)
    .primaryKeys();
  await db.scannedProducts.bulkDelete(oldest);
}

/**
 * Stores fresh data from Open Food Facts: a new product, or a known one whose
 * data is replaced (keeping its link and counters). Counts as a scan.
 */
export async function saveScannedProduct(
  db: LocalDb,
  product: ScannedProduct,
  now: string = new Date().toISOString(),
): Promise<ScanRecord> {
  const record = await db.transaction("rw", db.scannedProducts, async () => {
    const current = await db.scannedProducts.get(product.barcode);
    const next: ScanRecord = {
      ...product,
      foodId: current?.foodId ?? null,
      firstScannedAt: current?.firstScannedAt ?? now,
      lastScannedAt: now,
      scanCount: (current?.scanCount ?? 0) + 1,
      fetchedAt: now,
    };
    await db.scannedProducts.put(next);
    return next;
  });
  await prune(db);
  return record;
}

/** A product scanned again from the history: moves it to the top. */
export async function touchScannedProduct(
  db: LocalDb,
  barcode: string,
  now: string = new Date().toISOString(),
): Promise<ScanRecord | undefined> {
  return db.transaction("rw", db.scannedProducts, async () => {
    const current = await db.scannedProducts.get(barcode);
    if (!current) {
      return undefined;
    }
    const next = { ...current, lastScannedAt: now, scanCount: current.scanCount + 1 };
    await db.scannedProducts.put(next);
    return next;
  });
}

/** Links the product to the food it was moved to in "Mis alimentos". */
export async function linkScannedProduct(
  db: LocalDb,
  barcode: string,
  foodId: string | null,
): Promise<void> {
  await db.scannedProducts.update(barcode, { foodId });
}

export async function removeScannedProduct(db: LocalDb, barcode: string): Promise<void> {
  await db.scannedProducts.delete(barcode);
}

export async function clearScanHistory(db: LocalDb): Promise<void> {
  await db.scannedProducts.clear();
}

/** History, last scanned first. */
export async function listScanHistory(db: LocalDb): Promise<ScanRecord[]> {
  return db.scannedProducts.orderBy("lastScannedAt").reverse().toArray();
}
