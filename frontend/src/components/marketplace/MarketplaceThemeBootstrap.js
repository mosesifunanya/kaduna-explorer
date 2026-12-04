"use client";

import { useEffect } from "react";

/**
 * Restore the Marketplace's saved appearance preference on the client.
 * Keeping this in an effect avoids rendering a raw script tag inside the
 * nested Marketplace layout, which React warns against in Next.js.
 */
export default function MarketplaceThemeBootstrap() {
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(
        "kaduna-explorer-marketplace-theme",
      );

      if (saved === "dark" || saved === "light") {
        document.documentElement.dataset.marketplaceTheme = saved;
        document.documentElement.style.colorScheme = saved;
      }
    } catch {
      // Storage may be unavailable; retain the current theme.
    }
  }, []);

  return null;
}
