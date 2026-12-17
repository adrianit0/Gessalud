import { Capacitor } from "@capacitor/core";

/**
 * Camera barcode reading (It-16, ADR-009) with the Google code scanner of
 * Play services (`BarcodeScanner.scan()`): ready-made screen, no camera
 * permission. Only on the Android app; in the browser the code is typed.
 */

export class CameraScanError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CameraScanError";
  }
}

/** Whether this device can scan with the camera (the Android app). */
export function canScanWithCamera(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";
}

/**
 * Opens the scanner and returns the code read, or null if the user closed it.
 * The plugin loads only here, so the browser build never touches it.
 */
export async function scanWithCamera(): Promise<string | null> {
  if (!canScanWithCamera()) {
    throw new CameraScanError("El escáner solo funciona en la app de Android. Escribe el código.");
  }
  const { BarcodeScanner, BarcodeFormat } = await import("@capacitor-mlkit/barcode-scanning");

  const { available } = await BarcodeScanner.isGoogleBarcodeScannerModuleAvailable();
  if (!available) {
    await BarcodeScanner.installGoogleBarcodeScannerModule();
    throw new CameraScanError(
      "Se está instalando el escáner de Google Play. Espera unos segundos y vuelve a intentarlo.",
    );
  }

  try {
    const { barcodes } = await BarcodeScanner.scan({
      formats: [BarcodeFormat.Ean13, BarcodeFormat.Ean8, BarcodeFormat.UpcA, BarcodeFormat.UpcE],
    });
    return barcodes[0]?.rawValue ?? null;
  } catch (error) {
    // Closing the scanner rejects with "scan canceled".
    if (error instanceof Error && /cancel/i.test(error.message)) {
      return null;
    }
    throw new CameraScanError("No se pudo abrir el escáner. Escribe el código a mano.");
  }
}
