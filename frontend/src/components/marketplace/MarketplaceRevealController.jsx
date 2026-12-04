"use client";

import { useLayoutEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/** Shared scroll-reveal controller for every Marketplace route. */
export default function MarketplaceRevealController() {
  const pathname = usePathname();
  const isFirstMount = useRef(true);

  useLayoutEffect(() => {
    const revealRoot = document.querySelector("[data-marketplace-reveal-root]");
    if (!revealRoot) {
      isFirstMount.current = false;
      return undefined;
    }

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const navigationEntry =
      window.performance?.getEntriesByType?.("navigation")?.[0];
    const isInitialHardRefresh =
      isFirstMount.current && navigationEntry?.type === "reload";

    isFirstMount.current = false;

    const revealImmediately = (container) => {
      if (!(container instanceof HTMLElement)) return;
      if (container.matches("[data-reveal]")) {
        container.classList.add("is-revealed");
      }
      container
        .querySelectorAll("[data-reveal]")
        .forEach((node) => node.classList.add("is-revealed"));
    };

    if (
      isInitialHardRefresh ||
      reducedMotion ||
      !("IntersectionObserver" in window)
    ) {
      revealImmediately(revealRoot);
      document.documentElement.classList.add("marketplace-reveal-ready");

      const mutations = new MutationObserver((records) => {
        records.forEach((record) =>
          record.addedNodes.forEach((node) => {
            if (node.nodeType === Node.ELEMENT_NODE) revealImmediately(node);
          }),
        );
      });
      mutations.observe(revealRoot, { childList: true, subtree: true });

      return () => {
        mutations.disconnect();
        document.documentElement.classList.remove("marketplace-reveal-ready");
      };
    }

    const observed = new WeakSet();
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-revealed");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -36px 0px" },
    );

    const revealOrObserve = (node) => {
      if (!(node instanceof HTMLElement) || observed.has(node)) return;
      observed.add(node);

      const rect = node.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.94 && rect.bottom > 0) {
        node.classList.add("is-revealed");
      } else {
        observer.observe(node);
      }
    };

    const collectRevealNodes = (container) => {
      if (!(container instanceof Element)) return;
      if (container.matches("[data-reveal]")) revealOrObserve(container);
      container.querySelectorAll("[data-reveal]").forEach(revealOrObserve);
    };

    document.documentElement.classList.add("marketplace-reveal-ready");
    collectRevealNodes(revealRoot);

    const mutations = new MutationObserver((records) => {
      records.forEach((record) =>
        record.addedNodes.forEach((node) => {
          if (node.nodeType === Node.ELEMENT_NODE) collectRevealNodes(node);
        }),
      );
    });
    mutations.observe(revealRoot, { childList: true, subtree: true });

    return () => {
      mutations.disconnect();
      observer.disconnect();
      document.documentElement.classList.remove("marketplace-reveal-ready");
    };
  }, [pathname]);

  return null;
}
