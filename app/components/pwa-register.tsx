"use client";

import { useEffect } from "react";

/** Registers the minimal service worker that shows an offline page when the network is gone. */
export default function PwaRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // The app works without it; only the offline page is lost.
    });
  }, []);
  return null;
}
