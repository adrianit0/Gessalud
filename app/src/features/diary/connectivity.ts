import { Network } from "@capacitor/network";

/**
 * Connection state (It-10). On Android it comes from the native
 * @capacitor/network plugin; in the browser the plugin uses the `online` /
 * `offline` events. Any failure falls back to `navigator.onLine`.
 */

export async function isOnline(): Promise<boolean> {
  try {
    return (await Network.getStatus()).connected;
  } catch {
    return typeof navigator === "undefined" ? true : navigator.onLine;
  }
}

/** Calls `callback` on every connection change; returns the unsubscribe function. */
export function subscribeConnection(callback: (online: boolean) => void): () => void {
  let removed = false;
  let remove: (() => void) | null = null;
  Network.addListener("networkStatusChange", (status) => callback(status.connected))
    .then((handle) => {
      if (removed) {
        void handle.remove();
      } else {
        remove = () => void handle.remove();
      }
    })
    .catch(() => {
      // Plugin unavailable: fall back to the browser events.
      const onOnline = () => callback(true);
      const onOffline = () => callback(false);
      window.addEventListener("online", onOnline);
      window.addEventListener("offline", onOffline);
      remove = () => {
        window.removeEventListener("online", onOnline);
        window.removeEventListener("offline", onOffline);
      };
    });
  return () => {
    removed = true;
    remove?.();
  };
}
