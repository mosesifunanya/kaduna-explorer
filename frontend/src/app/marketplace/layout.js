import { Suspense } from "react";
import Image from "next/image";
import { Bell, ChevronDown, Search, Sun, UserRound } from "lucide-react";
import MarketplaceHeader from "@/components/marketplace/MarketplaceHeader";
import MarketplaceFooter from "@/components/marketplace/MarketplaceFooter";
import MarketplaceRevealController from "@/components/marketplace/MarketplaceRevealController";
import marketplaceStyles from "./marketplace.module.css";

void marketplaceStyles;

/**
 * Static first-paint shell for the interactive Marketplace header.
 * MarketplaceHeader uses route hooks that must remain under Suspense during
 * prerendering. This fallback keeps the branded header visible instead of
 * reserving a blank spacer while the interactive header hydrates.
 */
function MarketplaceHeaderFallback() {
  return (
    <header
      className="marketplace-header marketplace-header-unified sticky top-0 z-[100] w-full"
      data-marketplace-home="false"
      aria-hidden="true"
    >
      <div className="marketplace-header-inner mx-auto flex min-h-[78px] max-w-[1360px] items-center gap-5 px-4 sm:px-6 lg:px-7">
        <span className="marketplace-menu-toggle marketplace-menu-toggle-before-brand">
          <span className="marketplace-menu-lines">
            <i />
            <i />
            <i />
          </span>
        </span>

        <span className="marketplace-brand marketplace-brand-image-only flex shrink-0 items-center">
          <span className="marketplace-brand-logo">
            <Image
              src="/assets/images/marketplace/kaduna-explorer-marketplace-logo-transparent.png"
              alt=""
              width={2048}
              height={682}
              priority
              sizes="(max-width: 767px) 140px, 190px"
            />
          </span>
        </span>

        <div className="marketplace-header-search" role="presentation">
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            value=""
            readOnly
            tabIndex={-1}
            placeholder="Search products, stores and categories"
            aria-label="Search products, stores and categories"
          />
          <button type="button" disabled tabIndex={-1}>
            Search
          </button>
        </div>

        <div className="marketplace-header-actions ml-auto flex items-center gap-2 sm:gap-2.5">
          <span className="marketplace-seller-header-cta hidden sm:inline-flex is-become-seller">
            Become a Seller <span aria-hidden="true">→</span>
          </span>
          <span className="marketplace-advertising-header-link hidden xl:inline-flex">
            Apply for Advertising <span aria-hidden="true">↗</span>
          </span>
          <span className="marketplace-action-button marketplace-notification-action">
            <Bell size={19} strokeWidth={1.9} aria-hidden="true" />
          </span>
          <span className="marketplace-action-button marketplace-theme-action">
            <Sun size={19} strokeWidth={1.9} aria-hidden="true" />
          </span>
          <span className="marketplace-profile-trigger">
            <span className="marketplace-avatar marketplace-profile-avatar">
              <UserRound size={23} strokeWidth={1.8} aria-hidden="true" />
            </span>
            <span className="marketplace-profile-copy hidden sm:grid">
              <strong>Account</strong>
              <span className="marketplace-profile-account-line">
                <small>Account</small>
                <ChevronDown
                  size={13}
                  className="marketplace-profile-chevron"
                  aria-hidden="true"
                />
              </span>
            </span>
          </span>
        </div>
      </div>

      <div className="marketplace-mobile-home-tools">
        <form
          className="marketplace-mobile-home-search"
          role="search"
          aria-label="Search Marketplace"
        >
          <Search size={15} aria-hidden="true" />
          <input
            type="search"
            value=""
            readOnly
            tabIndex={-1}
            placeholder="Find products, meet trusted businesses and connect with sellers across Kaduna, all in one place."
            aria-label="Search products and stores"
          />
          <button type="button" disabled tabIndex={-1}>
            Search
          </button>
        </form>
      </div>
    </header>
  );
}

/** Marketplace has its own shell; the main Kaduna Explorer shell stays untouched. */
export default function MarketplaceLayout({ children }) {
  return (
    <>
      <Suspense fallback={<MarketplaceHeaderFallback />}>
        <MarketplaceHeader />
      </Suspense>
      <Suspense fallback={null}>
        <MarketplaceRevealController />
      </Suspense>
      <div
        data-marketplace-reveal-root
        className="marketplace-scroll-reveal-root"
      >
        {children}
        <MarketplaceFooter />
      </div>
    </>
  );
}
