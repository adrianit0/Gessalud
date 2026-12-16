import { Capacitor } from "@capacitor/core";
import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";

/**
 * Saves a generated text file (It-11). On Android the WebView cannot download
 * blobs, so the file is written to the app cache with @capacitor/filesystem and
 * the system share sheet opens (save to Files/Drive, send…). In the browser it
 * downloads. A BOM is added so spreadsheets read the accents as UTF-8.
 */
export async function saveTextFile(fileName: string, content: string): Promise<void> {
  const text = `﻿${content}`;
  if (Capacitor.isNativePlatform()) {
    const { uri } = await Filesystem.writeFile({
      path: fileName,
      data: text,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    });
    await Share.share({ title: fileName, url: uri, dialogTitle: "Guardar o compartir el CSV" });
    return;
  }
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
