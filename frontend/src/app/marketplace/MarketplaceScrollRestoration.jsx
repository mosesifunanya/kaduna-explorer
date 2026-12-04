"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

const KEY_PREFIX = "ke-marketplace-scroll-y:v2:";
let handledInitialDocument = false;

function positionKey(pathname) {
  return `${KEY_PREFIX}${pathname}${window.location.search}`;
}

function readPosition(key) {
  try {
    const value = Number.parseInt(
      window.sessionStorage.getItem(key) || "0",
      10,
    );
    return Number.isFinite(value) ? Math.max(0, value) : 0;
  } catch {
    return 0;
  }
}

export default function MarketplaceScrollRestoration() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname?.startsWith("/marketplace")) return undefined;

    const navigation =
      window.performance?.getEntriesByType?.("navigation")?.[0];
    const shouldRestore =
      !handledInitialDocument && navigation?.type === "reload";
    if (!shouldRestore) {
      handledInitialDocument = true;
      return undefined;
    }

    const key = positionKey(pathname);
    const target = readPosition(key);
    if (target <= 0) {
      handledInitialDocument = true;
      return undefined;
    }

    let cancelled = false;
    let completed = false;
    let raf = 0;
    let timeout = 0;
    let resizeObserver;
    let previousHeight = -1;
    let stableFrames = 0;
    const startedAt = Date.now();
    const root = document.documentElement;
    const body = document.body;
    const oldRootAnchor = root.style.overflowAnchor;
    const oldBodyAnchor = body?.style.overflowAnchor || "";
    root.style.overflowAnchor = "none";
    if (body) body.style.overflowAnchor = "none";

    const restoreNow = () => {
      if (cancelled || completed) return;
      const maxY = Math.max(0, root.scrollHeight - window.innerHeight);
      const height = root.scrollHeight;
      stableFrames = height === previousHeight ? stableFrames + 1 : 0;
      previousHeight = height;

      // Wait for the page's initial layout to settle; do not restore merely
      // because the shell is tall enough before async content/images arrive.
      if (stableFrames >= 4 || Date.now() - startedAt >= 4500) {
        completed = true;
        handledInitialDocument = true;
        window.scrollTo({
          top: Math.min(target, maxY),
          left: 0,
          behavior: "instant",
        });
        requestAnimationFrame(() => {
          if (cancelled) return;
          const finalMax = Math.max(0, root.scrollHeight - window.innerHeight);
          window.scrollTo({
            top: Math.min(target, finalMax),
            left: 0,
            behavior: "instant",
          });
          root.style.overflowAnchor = oldRootAnchor;
          if (body) body.style.overflowAnchor = oldBodyAnchor;
          resizeObserver?.disconnect();
          window.clearTimeout(timeout);
        });
        return;
      }
      raf = requestAnimationFrame(restoreNow);
    };

    const waitForInitialAssets = async () => {
      try {
        if (document.fonts?.ready) await document.fonts.ready;
      } catch {}
      if (cancelled) return;

      // Decode images that can affect the restored viewport. Images below it
      // are left lazy so restoration does not wait for the entire page gallery.
      const images = Array.from(document.images).filter((img) => {
        const top = img.getBoundingClientRect().top + window.scrollY;
        return top <= target + window.innerHeight && img.loading !== "lazy";
      });
      await Promise.all(
        images.map((img) => {
          if (img.complete) return img.decode?.().catch(() => undefined);
          return new Promise((resolve) => {
            const done = () => resolve();
            img.addEventListener("load", done, { once: true });
            img.addEventListener("error", done, { once: true });
            window.setTimeout(done, 1800);
          });
        }),
      );
      if (cancelled) return;
      raf = requestAnimationFrame(restoreNow);
    };

    if ("ResizeObserver" in window) {
      resizeObserver = new ResizeObserver(() => {
        stableFrames = 0;
        previousHeight = -1;
      });
      resizeObserver.observe(root);
      if (body) resizeObserver.observe(body);
    }
    timeout = window.setTimeout(() => {
      if (!completed && !cancelled) {
        stableFrames = 4;
        restoreNow();
      }
    }, 5000);

    waitForInitialAssets();

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      resizeObserver?.disconnect();
      window.clearTimeout(timeout);
      root.style.overflowAnchor = oldRootAnchor;
      if (body) body.style.overflowAnchor = oldBodyAnchor;
    };
  }, [pathname]);

  return null;
}
