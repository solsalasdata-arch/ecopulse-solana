"use client";

import { useEffect } from "react";

export function RegisterSW() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    if (!("PerformanceObserver" in window) || !PerformanceObserver.supportedEntryTypes?.includes("resource")) return;
    const observer = new PerformanceObserver((entries) => {
      const urls = entries.getEntries().map((entry) => entry.name)
        .filter((url) => url.startsWith(`${window.location.origin}/_next/static/`));
      if (urls.length) {
        void navigator.serviceWorker.ready.then(({ active }) => active?.postMessage({ type: "cache-next-assets", urls }));
      }
    });
    observer.observe({ type: "resource", buffered: true });
    return () => observer.disconnect();
  }, []);
  return null;
}
