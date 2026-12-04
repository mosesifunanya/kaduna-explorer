"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

const TEXT_SELECTOR = "h1,h2,h3,h4,p,blockquote,[data-scroll-text]";
const MEDIA_SELECTOR = "img,picture,video,[data-scroll-media]";
const CARD_CLASS_HINTS = [
  "product-card",
  "productcard",
  "store-card",
  "storecard",
  "category-tile",
  "categorytile",
  "seller-card",
  "sellercard",
  "review-card",
  "reviewcard",
  "advert-card",
  "advertcard",
];

function isExcluded(element) {
  return Boolean(
    element.closest(
      "[data-no-scroll-reveal],form,input,textarea,select,option,button,[role='dialog'],[aria-modal='true']",
    ),
  );
}

function isCardElement(element) {
  const className =
    typeof element.className === "string"
      ? element.className.toLowerCase()
      : "";
  return (
    element.matches("article") ||
    CARD_CLASS_HINTS.some((hint) => className.includes(hint))
  );
}

/**
 * Discover candidates without changing React-owned DOM attributes, classes,
 * or inline styles. Web Animations API keeps the reveal effect hydration-safe.
 */
function collectRevealElements(container) {
  if (!(container instanceof Element)) return [];

  const candidates = new Set();
  const add = (element, kind) => {
    if (!(element instanceof HTMLElement) || isExcluded(element)) return;
    candidates.add({ element, kind });
  };

  const addExisting = (element) => {
    if (element.matches("[data-reveal]")) add(element, "section");
  };

  addExisting(container);
  container.querySelectorAll("[data-reveal]").forEach(addExisting);

  if (
    container.matches(TEXT_SELECTOR) &&
    container.textContent?.trim().length >= 3
  ) {
    add(container, "text");
  }
  if (container.matches(MEDIA_SELECTOR)) {
    if (
      !(
        container.tagName === "IMG" &&
        container.parentElement?.tagName === "PICTURE"
      )
    ) {
      add(container, "media");
    }
  }
  if (isCardElement(container)) add(container, "card");

  container.querySelectorAll(TEXT_SELECTOR).forEach((node) => {
    if (node.textContent?.trim().length >= 3) add(node, "text");
  });

  container.querySelectorAll(MEDIA_SELECTOR).forEach((node) => {
    if (node.tagName === "IMG" && node.parentElement?.tagName === "PICTURE")
      return;
    add(node, "media");
  });

  container.querySelectorAll("article,[class]").forEach((node) => {
    if (!isCardElement(node)) return;
    const parentCard = node.parentElement?.closest("article,[class]");
    if (parentCard && isCardElement(parentCard)) return;
    add(node, "card");
  });

  return [...candidates];
}

function getKeyframes(kind) {
  const offset = kind === "text" ? 20 : kind === "media" ? 13 : 22;
  const scale = kind === "media" ? 0.965 : kind === "card" ? 0.985 : 1;
  return [
    { opacity: 0, transform: `translate3d(0, ${offset}px, 0) scale(${scale})` },
    { opacity: 1, transform: "translate3d(0, 0, 0) scale(1)" },
  ];
}

export default function MarketplaceRevealController() {
  const pathname = usePathname();

  useEffect(() => {
    const root = document.querySelector("[data-marketplace-reveal-root]");
    if (!root) return undefined;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (
      reducedMotion ||
      !("IntersectionObserver" in window) ||
      !HTMLElement.prototype.animate
    ) {
      return undefined;
    }

    const observed = new WeakSet();
    const revealKinds = new WeakMap();
    let sequence = 0;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const element = entry.target;
          const kind = revealKinds.get(element);
          if (!kind) return;
          const delay = Math.min(sequence++ % 5, 4) * 55;
          element.animate(getKeyframes(kind), {
            duration: kind === "text" ? 680 : 760,
            delay,
            easing: "cubic-bezier(0.22, 1, 0.36, 1)",
            fill: "both",
          });
          observer.unobserve(element);
          revealKinds.delete(element);
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -42px 0px" },
    );

    const observe = (items) => {
      items.forEach(({ element, kind }) => {
        if (observed.has(element)) return;
        observed.add(element);
        revealKinds.set(element, kind);
        observer.observe(element);
      });
    };

    observe(collectRevealElements(root));

    const mutations = new MutationObserver((records) => {
      records.forEach((record) =>
        record.addedNodes.forEach((node) => {
          if (node.nodeType === Node.ELEMENT_NODE)
            observe(collectRevealElements(node));
        }),
      );
    });
    mutations.observe(root, { childList: true, subtree: true });

    return () => {
      mutations.disconnect();
      observer.disconnect();
    };
  }, [pathname]);

  return null;
}
