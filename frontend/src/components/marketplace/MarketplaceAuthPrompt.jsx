"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import styles from "./MarketplaceAuthPrompt.module.css";

const REDIRECT_DELAY_MS = 760;

/**
 * Guest-action handler. It deliberately renders no dialog or explanatory card.
 * The focused control's own icon spins briefly, then the visitor is sent to
 * the sign-in page with a safe return destination.
 */
export default function MarketplaceAuthPrompt({ open, returnTo }) {
  const router = useRouter();
  const pathname = usePathname();
  const destination = returnTo || pathname || "/marketplace";
  const loginHref = `/login?returnTo=${encodeURIComponent(destination)}`;

  useEffect(() => {
    if (!open) return undefined;

    const activeElement = document.activeElement;
    const trigger =
      activeElement instanceof HTMLElement
        ? activeElement.closest('button, a, [role="button"]')
        : null;
    const wasDisabled =
      trigger instanceof HTMLButtonElement ? trigger.disabled : false;

    if (trigger) {
      trigger.classList.add(styles.redirecting);
      trigger.setAttribute("aria-busy", "true");
      if (trigger instanceof HTMLButtonElement) trigger.disabled = true;
    }

    const timeoutId = window.setTimeout(() => {
      router.replace(loginHref);
    }, REDIRECT_DELAY_MS);

    return () => {
      window.clearTimeout(timeoutId);
      if (trigger) {
        trigger.classList.remove(styles.redirecting);
        trigger.removeAttribute("aria-busy");
        if (trigger instanceof HTMLButtonElement)
          trigger.disabled = wasDisabled;
      }
    };
  }, [open, router, loginHref]);

  return null;
}
