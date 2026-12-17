"use client";

import { ScanBarcode, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { canScanWithCamera, CameraScanError, scanWithCamera } from "@/features/scanner/camera";

interface BarcodeEntryProps {
  /** A code was read or typed. */
  onCode: (code: string) => void;
  busy: boolean;
  /**
   * Opens the camera each time it changes to a value above 0 (the "+" →
   * Escanear shortcut, also when the page is already open).
   */
  scanRequest?: number;
}

/**
 * Scan with the camera (Android app) or type the code (always available, and
 * the only way in the browser). It-16.
 */
export function BarcodeEntry({ onCode, busy, scanRequest = 0 }: BarcodeEntryProps) {
  const [code, setCode] = useState("");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const hasCamera = canScanWithCamera();
  const handled = useRef(0);

  async function scan() {
    setCameraError(null);
    setScanning(true);
    try {
      const value = await scanWithCamera();
      if (value) {
        onCode(value);
      }
    } catch (error) {
      setCameraError(
        error instanceof CameraScanError ? error.message : "No se pudo abrir el escáner.",
      );
    } finally {
      setScanning(false);
    }
  }

  // Opening the native scanner is a side effect of the shortcut request.
  useEffect(() => {
    if (scanRequest > handled.current && hasCamera) {
      handled.current = scanRequest;
      void scan();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reacts to new requests only
  }, [scanRequest]);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (code.trim() !== "") {
      onCode(code);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {hasCamera ? (
        <button
          type="button"
          onClick={() => void scan()}
          disabled={busy || scanning}
          className="flex min-h-14 items-center justify-center gap-2 rounded-xl bg-primary px-6 text-base font-medium text-white active:bg-primary-strong disabled:opacity-60"
        >
          <ScanBarcode aria-hidden className="size-6" />
          {scanning ? "Abriendo escáner…" : "Escanear código"}
        </button>
      ) : null}
      {cameraError ? (
        <p role="alert" className="text-sm text-warning">
          {cameraError}
        </p>
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="flex gap-2">
        <label htmlFor="barcode-input" className="sr-only">
          Código de barras
        </label>
        <input
          id="barcode-input"
          inputMode="numeric"
          autoComplete="off"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          placeholder={hasCamera ? "O escribe el código" : "Escribe el código de barras"}
          className="min-h-11 min-w-0 flex-1 rounded-lg border border-border bg-surface-raised px-3 text-base text-foreground outline-none focus:border-accent"
        />
        <button
          type="submit"
          disabled={busy || code.trim() === ""}
          aria-label="Buscar código"
          className="flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border px-3 text-accent disabled:opacity-50"
        >
          <Search aria-hidden className="size-5" />
        </button>
      </form>
    </div>
  );
}
