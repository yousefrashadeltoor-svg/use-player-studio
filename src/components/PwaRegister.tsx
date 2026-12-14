"use client";

import { useEffect } from "react";
import { reportDiagnostic } from "@/lib/telemetry";

/**
 * Registers the offline service worker (YouTube-style shell caching) and asks
 * it to warm the heavy engines (PDF.js, Tesseract, fonts) so the app keeps
 * working with the network completely off after the first visit.
 */
export default function PwaRegister() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator)) {
      reportDiagnostic("PWA_SW_FAILED", { message: "serviceWorker unsupported" });
      return;
    }
    if (window.location.protocol !== "https:" && window.location.hostname !== "localhost" && window.location.hostname !== "127.0.0.1") {
      reportDiagnostic("PWA_SW_FAILED", { message: "Insecure context (http) — service worker blocked" });
      return;
    }

    const register = async () => {
      try {
        const registration = await navigator.serviceWorker.register("sw.js", { scope: "./" });
        const warm = () => {
          try {
            const target = registration.active ?? registration.waiting ?? registration.installing;
            target?.postMessage({ type: "CACHE_URLS", urls: ["vendor/pdf/pdf.min.mjs", "vendor/pdf/pdf.worker.min.mjs", "vendor/tesseract/tesseract.esm.min.js", "vendor/tessdata/ara.traineddata.gz", "icon-512.png"] });
            target?.postMessage({ type: "SKIP_WAITING" });
          } catch {
            /* ignore */
          }
        };
        warm();
        registration.addEventListener("updatefound", () => {
          const installing = registration.installing;
          installing?.addEventListener("statechange", () => {
            if (installing.state === "installed") warm();
          });
        });
        navigator.serviceWorker.ready.then(() => {
          window.dispatchEvent(new CustomEvent("useplayer:sw-ready"));
        });
      } catch (error) {
        reportDiagnostic("PWA_SW_FAILED", { message: String(error) });
      }
    };

    if (document.readyState === "complete") void register();
    else window.addEventListener("load", register, { once: true });
  }, []);

  return null;
}
