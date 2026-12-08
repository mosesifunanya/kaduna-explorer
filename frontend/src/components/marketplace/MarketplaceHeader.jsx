"use client";

import ScrollProgressIndicator from "@/components/ScrollProgressIndicator";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
  Bell,
  BadgeCheck,
  ChevronDown,
  LogOut,
  LoaderCircle,
  Moon,
  Search,
  LayoutDashboard,
  Bookmark,
  Route,
  Star,
  Sun,
  UserRound,
  Store,
  X,
  Shirt,
  Laptop,
  Armchair,
  Sparkles,
  ShoppingBasket,
  CalendarHeart,
  Palette,
  CarFront,
  Baby,
  Grid2X2,
  Home,
  Tag,
  ShieldCheck,
  Globe2,
  Compass,
  CalendarDays,
  Map,
  Info,
  Mail,
  ChevronRight,
  Megaphone,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import MarketplaceAuthPrompt from "@/components/marketplace/MarketplaceAuthPrompt";
import OptimizedImage from "@/components/OptimizedImage";
import { apiRequest } from "@/lib/api";

const THEME_KEY = "kaduna-explorer-marketplace-theme";

const CATEGORY_ICONS = {
  Fashion: Shirt,
  Electronics: Laptop,
  "Home & Living": Armchair,
  Beauty: Sparkles,
  "Food & Groceries": ShoppingBasket,
  "Weddings & Events": CalendarHeart,
  "Arts & Crafts": Palette,
  Automotive: CarFront,
  "Kids & Family": Baby,
  "More categories": Grid2X2,
};

const MARKETPLACE_NAV_ICONS = {
  "/marketplace": Home,
  "/marketplace/products": Tag,
  "/marketplace/stores": Store,
  "/marketplace/safety": ShieldCheck,
};

const MAIN_SITE_NAV_ICONS = {
  "/": Globe2,
  "/explore": Compass,
  "/events": CalendarDays,
  "/guides": Map,
  "/#about": Info,
  "/#footer-contact": Mail,
};

function getInitials(name = "") {
  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "U"
  );
}

function getLagosCalendarDaysUntil(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  const parts = (input) => {
    const values = Object.fromEntries(
      new Intl.DateTimeFormat("en", {
        timeZone: "Africa/Lagos",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      })
        .formatToParts(input)
        .filter((part) => part.type !== "literal")
        .map((part) => [part.type, Number(part.value)]),
    );
    return Date.UTC(values.year, values.month - 1, values.day);
  };

  return Math.round((parts(date) - parts(new Date())) / 86400000);
}

function getSellerEntry(application) {
  if (!application)
    return { label: "Become a Seller", href: "/marketplace/seller/apply" };
  if (["rejected", "changes_requested"].includes(application.status))
    return {
      label: "Update application",
      href: "/marketplace/seller/apply",
      tone: "needs-update",
    };
  if (application.status === "suspended")
    return {
      label: "Seller account status",
      href: "/marketplace/seller",
      tone: "suspended",
    };
  if (application.status === "pending" && application.reapplicationRequested)
    return {
      label: "Update seller application",
      href: "/marketplace/seller/apply",
      tone: "needs-update",
    };
  if (application.status === "pending")
    return {
      label: "Application under review",
      href: "/marketplace/seller",
      tone: "pending",
    };

  if (application.status === "approved") {
    const subscriptionStatus = application.subscriptionStatus;

    if (subscriptionStatus === "active") {
      const daysRemaining = getLagosCalendarDaysUntil(
        application.subscriptionExpiresAt,
      );
      if (daysRemaining !== null && daysRemaining <= 3) {
        return {
          label: "Renew subscription",
          href: "/marketplace/seller#subscription",
          tone: "renew",
        };
      }
      return {
        label: "Seller dashboard",
        href: "/marketplace/seller",
        tone: "verified",
      };
    }

    if (subscriptionStatus === "expired") {
      return {
        label: "Renew subscription",
        href: "/marketplace/seller#subscription",
        tone: "renew",
      };
    }

    if (
      subscriptionStatus === "awaiting_payment" ||
      application.paymentStatus === "awaiting_payment"
    ) {
      return {
        label: "Payment pending",
        href: "/marketplace/seller#subscription",
        tone: "pending",
      };
    }

    if (subscriptionStatus === "deactivated") {
      return {
        label: "Subscription inactive",
        href: "/marketplace/seller#subscription",
        tone: "suspended",
      };
    }

    return {
      label: "Subscription setup",
      href: "/marketplace/seller#subscription",
      tone: "pending",
    };
  }

  return { label: "Become a Seller", href: "/marketplace/seller/apply" };
}

export default function MarketplaceHeader() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user, authStatus, setAuthenticatedUser } = useAuth();
  const [theme, setTheme] = useState("light");
  const [menuOpen, setMenuOpen] = useState(false);
  const [headerSearch, setHeaderSearch] = useState(
    searchParams?.get("q") || "",
  );
  const [accountOpen, setAccountOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState(null);
  const [mobileCategoryOpen, setMobileCategoryOpen] = useState(null);
  const [sellerAuthPromptOpen, setSellerAuthPromptOpen] = useState(false);
  const [sellerApplication, setSellerApplication] = useState(null);
  const [sellerApplicationStatus, setSellerApplicationStatus] =
    useState("loading");
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [logoutLoading, setLogoutLoading] = useState(false);
  const accountRef = useRef(null);
  const mobileMenuRef = useRef(null);
  const menuToggleRef = useRef(null);

  useLayoutEffect(() => {
    const root = document.documentElement;
    let initialTheme = root.dataset.marketplaceTheme;

    if (initialTheme !== "dark" && initialTheme !== "light") {
      initialTheme = "light";
      try {
        const savedTheme = window.localStorage.getItem(THEME_KEY);
        if (savedTheme === "dark" || savedTheme === "light") {
          initialTheme = savedTheme;
        }
      } catch {}
      root.dataset.marketplaceTheme = initialTheme;
    }

    root.style.colorScheme = initialTheme;
    setTheme(initialTheme);
  }, []);

  useEffect(() => {
    let cancelled = false;

    // Do not interpret an unfinished authentication check as a new visitor.
    if (authStatus === "checking") {
      setSellerApplicationStatus("loading");
      return () => {
        cancelled = true;
      };
    }

    if (authStatus !== "authenticated") {
      setSellerApplication(null);
      setSellerApplicationStatus("ready");
      return () => {
        cancelled = true;
      };
    }

    // Keep the seller CTA in a loading state until the server confirms whether
    // this account has an application. A failed request must never turn an
    // existing seller into a misleading "Become a Seller" visitor.
    setSellerApplicationStatus("loading");
    apiRequest("marketplace-sellers/me", { method: "GET" })
      .then((response) => {
        if (cancelled) return;
        setSellerApplication(response?.data?.application || null);
        setSellerApplicationStatus("ready");
      })
      .catch(() => {
        if (cancelled) return;
        setSellerApplicationStatus("error");
      });

    return () => {
      cancelled = true;
    };
  }, [authStatus, user?._id, user?.id]);

  useEffect(() => {
    let cancelled = false;
    let requestInFlight = false;
    let lastRequestAt = 0;
    if (authStatus !== "authenticated") {
      setUnreadNotifications(0);
      return undefined;
    }
    const refreshUnread = () => {
      // Focus and visibilitychange commonly fire together when a user returns
      // to a tab. Coalesce them into one request and keep the interval refresh.
      const now = Date.now();
      if (cancelled || requestInFlight || now - lastRequestAt < 8000) return;
      requestInFlight = true;
      lastRequestAt = now;
      apiRequest("notifications?page=1&limit=1")
        .then((response) => {
          if (!cancelled)
            setUnreadNotifications(Number(response?.data?.unreadCount || 0));
        })
        .catch(() => {
          if (!cancelled) setUnreadNotifications(0);
        })
        .finally(() => {
          requestInFlight = false;
        });
    };
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") refreshUnread();
    };
    refreshUnread();
    const intervalId = window.setInterval(refreshUnread, 60000);
    window.addEventListener("focus", refreshUnread);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      window.removeEventListener("focus", refreshUnread);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [authStatus, user?._id, user?.id]);

  useEffect(() => {
    if (!menuOpen && !accountOpen) return undefined;
    if (!window.matchMedia("(max-width: 1024px)").matches) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [menuOpen, accountOpen]);

  useEffect(() => {
    function closeOnOutsidePointer(event) {
      const target = event.target;

      if (
        menuOpen &&
        mobileMenuRef.current &&
        !mobileMenuRef.current.contains(target) &&
        !menuToggleRef.current?.contains(target)
      ) {
        setMenuOpen(false);
      }

      if (
        accountOpen &&
        accountRef.current &&
        !accountRef.current.contains(target)
      ) {
        setAccountOpen(false);
      }
    }

    function closeOnEscape(event) {
      if (event.key === "Escape") {
        setAccountOpen(false);
        setMenuOpen(false);
      }
    }

    document.addEventListener("pointerdown", closeOnOutsidePointer, true);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePointer, true);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [menuOpen, accountOpen]);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.marketplaceTheme = next;
    document.documentElement.style.colorScheme = next;
    try {
      window.localStorage.setItem(THEME_KEY, next);
    } catch {}
    setTheme(next);
  }

  async function handleLogout() {
    if (logoutLoading) return;

    setLogoutLoading(true);
    setMenuOpen(false);
    setAccountOpen(false);

    // Clear the visible account immediately and persist the signed-out marker
    // before the request. This prevents browser Back/reload from reviving an
    // old cached profile while the server logout is in progress.
    setAuthenticatedUser(null);
    setSellerApplication(null);
    setSellerApplicationStatus("ready");
    setUnreadNotifications(0);

    try {
      await apiRequest("users/logout", { method: "POST" });
      toast.success("You’ve been logged out");
    } catch (error) {
      toast.error("You are signed out on this device", {
        description:
          error?.message || "The server could not confirm session closure.",
      });
    } finally {
      router.replace(`/login?returnTo=${encodeURIComponent("/marketplace")}`);
      setLogoutLoading(false);
    }
  }

  useEffect(() => {
    setHeaderSearch(searchParams?.get("q") || "");
  }, [searchParams]);

  function submitHeaderSearch(event) {
    event.preventDefault();
    const value = headerSearch.trim();
    setMobileSearchOpen(false);
    setMenuOpen(false);
    router.push(
      value
        ? `/marketplace/products?q=${encodeURIComponent(value)}`
        : "/marketplace/products",
    );
  }

  const isMarketplaceHome = pathname === "/marketplace";
  const sellerEntry = getSellerEntry(sellerApplication);

  const sellerStatusLoading =
    authStatus === "checking" ||
    (authStatus === "authenticated" && sellerApplicationStatus === "loading");
  const sellerStatusUnavailable =
    authStatus === "authenticated" && sellerApplicationStatus === "error";

  const links = [
    { label: "Home", href: "/marketplace" },
    { label: "Products", href: "/marketplace/products" },
    { label: "Stores", href: "/marketplace/stores" },
    { label: "Safety Tips", href: "/marketplace/safety" },
  ];
  const categoryGroups = [
    {
      name: "Fashion",
      columns: [
        {
          title: "Clothing",
          items: [
            "Men's clothing",
            "Women's clothing",
            "Children's clothing",
            "Traditional wear",
          ],
        },
        {
          title: "Accessories",
          items: ["Shoes & sneakers", "Bags", "Watches & jewellery", "Fabrics"],
        },
        {
          title: "More fashion",
          items: [
            "Bridal & groom fashion",
            "Tailoring",
            "Fashion services",
            "Other fashion",
          ],
        },
      ],
    },
    {
      name: "Electronics",
      columns: [
        {
          title: "Devices",
          items: [
            "Phones & tablets",
            "Laptops & computers",
            "Televisions",
            "Cameras",
          ],
        },
        {
          title: "Accessories",
          items: [
            "Phone accessories",
            "Audio & headphones",
            "Gaming",
            "Computer accessories",
          ],
        },
        {
          title: "Home electronics",
          items: [
            "Appliances",
            "Power & solar",
            "Networking",
            "Other electronics",
          ],
        },
      ],
    },
    {
      name: "Home & Living",
      columns: [
        {
          title: "Furniture",
          items: [
            "Living room",
            "Bedroom",
            "Office furniture",
            "Outdoor furniture",
          ],
        },
        {
          title: "Home essentials",
          items: ["Kitchen & dining", "Bedding", "Home décor", "Lighting"],
        },
        {
          title: "Services",
          items: [
            "Interior design",
            "Repairs",
            "Home improvement",
            "Other home services",
          ],
        },
      ],
    },
    {
      name: "Beauty",
      columns: [
        {
          title: "Beauty products",
          items: ["Skincare", "Makeup", "Hair care", "Fragrance"],
        },
        {
          title: "Beauty services",
          items: [
            "Makeup artists",
            "Hair stylists",
            "Barbers",
            "Nail technicians",
          ],
        },
        {
          title: "Discover",
          items: [
            "Beauty salons",
            "Spa & wellness",
            "Beauty tools",
            "Other beauty",
          ],
        },
      ],
    },
    {
      name: "Food & Groceries",
      columns: [
        {
          title: "Food",
          items: [
            "Groceries",
            "Local food",
            "Drinks",
            "Snacks & confectionery",
          ],
        },
        {
          title: "Food services",
          items: [
            "Restaurants",
            "Catering",
            "Meal preparation",
            "Food delivery",
          ],
        },
        {
          title: "Specialities",
          items: [
            "Baking & cakes",
            "Farm produce",
            "Organic products",
            "Other food",
          ],
        },
      ],
    },
    {
      name: "Weddings & Events",
      columns: [
        {
          title: "Planning & venues",
          items: [
            "Wedding planners",
            "Event coordinators",
            "Reception venues",
            "Event halls",
          ],
        },
        {
          title: "Entertainment",
          items: ["Live bands", "DJs & MCs", "Performers", "Sound & lighting"],
        },
        {
          title: "Event services",
          items: [
            "Bakers & cakes",
            "Catering",
            "Decorators",
            "Photography & video",
          ],
        },
      ],
    },
    {
      name: "Arts & Crafts",
      columns: [
        {
          title: "Handmade",
          items: ["Artwork", "Crafts", "Pottery", "Woodwork"],
        },
        {
          title: "Creative services",
          items: ["Graphic design", "Printing", "Custom gifts", "Photography"],
        },
        {
          title: "More",
          items: [
            "Books & stationery",
            "Souvenirs",
            "Local creators",
            "Other creative",
          ],
        },
      ],
    },
    {
      name: "Automotive",
      columns: [
        {
          title: "Vehicle parts",
          items: [
            "Car spare parts",
            "Motorcycle parts",
            "Tyres & batteries",
            "Vehicle accessories",
          ],
        },
        {
          title: "Care & equipment",
          items: [
            "Car care products",
            "Tools & equipment",
            "Oils & lubricants",
            "Other automotive",
          ],
        },
      ],
    },
    {
      name: "Kids & Family",
      columns: [
        {
          title: "For children",
          items: [
            "Baby clothing",
            "Children's clothing",
            "Toys & games",
            "School supplies",
          ],
        },
        {
          title: "Family essentials",
          items: [
            "Baby care",
            "Feeding & nursery",
            "Kids' footwear",
            "Other kids & family",
          ],
        },
      ],
    },
    {
      name: "More categories",
      columns: [
        {
          title: "Lifestyle",
          items: [
            "Sports & fitness",
            "Kids & toys",
            "Health & wellness",
            "Books & stationery",
          ],
        },
        {
          title: "Transport",
          items: [
            "Automotive",
            "Vehicle parts",
            "Car services",
            "Transport services",
          ],
        },
        {
          title: "Discover more",
          items: ["Jewellery", "Gifts", "Professional services", "Other"],
        },
      ],
    },
  ];
  const categoryHref = (label) =>
    `/marketplace/products?category=${encodeURIComponent(label)}`;
  const requestedCategory = searchParams?.get("category")?.trim() || "";
  const requestedSubcategory = searchParams?.get("subcategory")?.trim() || "";
  const selectedRouteCategory =
    categoryGroups.find((category) => {
      const requested = (
        requestedSubcategory || requestedCategory
      ).toLowerCase();
      return (
        category.name.toLowerCase() === requested ||
        category.columns.some((column) =>
          column.items.some((item) => item.toLowerCase() === requested),
        )
      );
    })?.name || "";
  const mainSiteLinks = [
    { label: "Website Home", href: "/" },
    { label: "Explore Kaduna", href: "/explore" },
    { label: "Events", href: "/events" },
    { label: "Travel Guides", href: "/guides" },
    { label: "About", href: "/#about" },
    { label: "Contact", href: "/#footer-contact" },
  ];
  const displayName = user?.name?.trim() || "My account";
  const firstName = displayName.split(/\s+/)[0] || "there";
  const isChecking = authStatus === "checking";
  const isAuthenticated = authStatus === "authenticated" && Boolean(user);
  const avatar = user?.photo || user?.avatar || user?.profileImage || "";

  return (
    <header
      className="marketplace-header marketplace-header-unified sticky top-0 z-[100] w-full"
      data-marketplace-home={isMarketplaceHome ? "true" : "false"}
    >
      <div className="marketplace-header-inner mx-auto flex min-h-[78px] max-w-[1360px] items-center gap-5 px-4 sm:px-6 lg:px-7">
        <button
          type="button"
          className="marketplace-menu-toggle marketplace-menu-toggle-before-brand"
          ref={menuToggleRef}
          aria-label="Open Marketplace categories and navigation"
          aria-expanded={menuOpen}
          onClick={() => {
            setAccountOpen(false);
            setMenuOpen((value) => !value);
          }}
        >
          <span
            className={`marketplace-menu-lines ${menuOpen ? "is-open" : ""}`}
          >
            <i />
            <i />
            <i />
          </span>
        </button>
        <Link
          href="/marketplace"
          className="marketplace-brand marketplace-brand-image-only flex shrink-0 items-center"
          aria-label="Kaduna Explorer Marketplace home"
        >
          <span className="marketplace-brand-logo">
            <Image
              src="/assets/images/marketplace/kaduna-explorer-marketplace-logo-transparent.png"
              alt="Kaduna Explorer Marketplace — Discover, Shop, Experience"
              width={2048}
              height={682}
              priority
              sizes="(max-width: 767px) 140px, 190px"
            />
          </span>
        </Link>

        <form
          className="marketplace-header-search"
          role="search"
          aria-label="Search Marketplace"
          onSubmit={submitHeaderSearch}
        >
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            value={headerSearch}
            onChange={(event) => setHeaderSearch(event.target.value)}
            placeholder="Search products, stores and categories"
            aria-label="Search products, stores and categories"
          />
          <button type="submit">Search</button>
        </form>

        <div className="marketplace-header-actions ml-auto flex items-center gap-2 sm:gap-2.5">
          {isAuthenticated ? (
            <Link
              href={
                sellerStatusLoading || sellerStatusUnavailable
                  ? "/marketplace/seller"
                  : sellerEntry.href
              }
              className={`marketplace-seller-header-cta hidden sm:inline-flex ${sellerStatusLoading || sellerStatusUnavailable ? "is-pending" : sellerEntry.tone ? `is-${sellerEntry.tone}` : "is-become-seller"}`}
              aria-label={
                sellerStatusLoading
                  ? "Become a Seller"
                  : sellerStatusUnavailable
                    ? "Seller status unavailable"
                    : sellerEntry.label
              }
            >
              {sellerStatusLoading || sellerStatusUnavailable
                ? "Become a Seller"
                : sellerEntry.label}
              <span aria-hidden="true">→</span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => setSellerAuthPromptOpen(true)}
              className="marketplace-seller-header-cta hidden sm:inline-flex is-become-seller"
            >
              <Store size={18} strokeWidth={2} aria-hidden="true" />
              <span className="marketplace-mobile-cta-label">
                Become a Seller
              </span>
              <span aria-hidden="true">→</span>
            </button>
          )}
          <Link
            href="/marketplace/advertise"
            className="marketplace-advertising-header-link hidden xl:inline-flex"
          >
            <Megaphone size={18} strokeWidth={1.9} aria-hidden="true" />
            <span className="marketplace-mobile-cta-label">
              Apply for Advertising
            </span>
            <span aria-hidden="true">→</span>
          </Link>

          <Link
            href={
              isAuthenticated
                ? "/dashboard/notifications?source=marketplace"
                : `/login?returnTo=${encodeURIComponent("/dashboard/notifications?source=marketplace")}`
            }
            aria-label="Notifications"
            title="Notifications"
            className="marketplace-action-button marketplace-notification-action relative"
          >
            <Bell size={19} strokeWidth={1.9} />
            {isAuthenticated && unreadNotifications > 0 && (
              <span className="absolute -right-1 -top-1 grid min-h-4 min-w-4 place-items-center rounded-full bg-[#D6B82E] px-1 text-[9px] font-black leading-none text-[#20372D]">
                {unreadNotifications > 99 ? "99+" : unreadNotifications}
              </span>
            )}
          </Link>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            title={
              theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
            }
            className="marketplace-action-button marketplace-theme-action"
          >
            {theme === "dark" ? (
              <Sun size={19} strokeWidth={1.9} />
            ) : (
              <Moon size={19} strokeWidth={1.9} />
            )}
          </button>

          {isAuthenticated ? (
            <div className="marketplace-account-wrap" ref={accountRef}>
              <button
                type="button"
                className={`marketplace-profile-trigger ${accountOpen ? "is-open" : ""}`}
                onClick={() => {
                  setMenuOpen(false);
                  setAccountOpen((value) => !value);
                }}
                aria-expanded={accountOpen}
                aria-haspopup="dialog"
              >
                {avatar ? (
                  <span className="marketplace-avatar marketplace-profile-avatar">
                    <OptimizedImage
                      src={avatar}
                      alt={`${displayName} profile picture`}
                      width={36}
                      height={36}
                      sizes="36px"
                      quality={75}
                      referrerPolicy="no-referrer"
                    />
                  </span>
                ) : (
                  <UserRound
                    className="marketplace-profile-user-icon"
                    size={31}
                    strokeWidth={1.8}
                    aria-hidden="true"
                  />
                )}
                <span className="marketplace-profile-copy hidden sm:grid">
                  <strong className="inline-flex items-center gap-1">
                    Hi, {firstName}
                    {sellerApplication?.status === "approved" &&
                    sellerApplication?.subscriptionStatus === "active" ? (
                      <BadgeCheck
                        size={13}
                        className="text-emerald-500"
                        aria-label="Verified seller"
                      />
                    ) : null}
                  </strong>
                  <span className="marketplace-profile-account-line">
                    <small>Account</small>
                    <ChevronDown
                      size={13}
                      className="marketplace-profile-chevron"
                    />
                  </span>
                </span>
              </button>
              {accountOpen && (
                <div
                  className="marketplace-account-menu"
                  role="dialog"
                  aria-modal="true"
                  aria-label="My Kaduna Explorer account"
                >
                  <div className="marketplace-drawer-head marketplace-account-drawer-head">
                    <span className="marketplace-drawer-title">
                      My Kaduna Explorer Account
                    </span>
                    <button
                      type="button"
                      className="marketplace-drawer-close"
                      aria-label="Close account menu"
                      onClick={() => setAccountOpen(false)}
                    >
                      <X size={21} />
                    </button>
                  </div>
                  <div className="marketplace-account-menu-user">
                    <span className="marketplace-avatar marketplace-avatar-large">
                      {avatar ? (
                        <OptimizedImage
                          src={avatar}
                          alt=""
                          width={44}
                          height={44}
                          sizes="44px"
                          quality={65}
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <span>{getInitials(displayName)}</span>
                      )}
                    </span>
                    <span>
                      <strong className="inline-flex items-center gap-1">
                        {displayName}
                        {sellerApplication?.status === "approved" &&
                        sellerApplication?.subscriptionStatus === "active" ? (
                          <BadgeCheck
                            size={13}
                            className="text-emerald-500"
                            aria-label="Verified seller"
                          />
                        ) : null}
                      </strong>
                      <small>{user?.email || "Marketplace account"}</small>
                    </span>
                    <button
                      type="button"
                      className="marketplace-drawer-close marketplace-account-inline-close"
                      aria-label="Close account menu"
                      onClick={() => setAccountOpen(false)}
                    >
                      <X size={18} />
                    </button>
                  </div>
                  {sellerApplication?.status === "approved" &&
                  sellerApplication?.subscriptionStatus === "active" ? (
                    <div
                      className="marketplace-account-seller-status-row"
                      aria-label="Seller account status"
                    >
                      <span className="marketplace-account-seller-badge">
                        Active seller
                      </span>
                    </div>
                  ) : null}
                  <Link
                    href="/dashboard"
                    role="menuitem"
                    onClick={() => setAccountOpen(false)}
                  >
                    <LayoutDashboard size={17} /> Dashboard
                  </Link>
                  <Link
                    href="/dashboard/saved"
                    role="menuitem"
                    onClick={() => setAccountOpen(false)}
                  >
                    <Bookmark size={17} /> Saved Items
                  </Link>
                  <Link
                    href="/dashboard/trips"
                    role="menuitem"
                    onClick={() => setAccountOpen(false)}
                  >
                    <Route size={17} /> My Trips
                  </Link>
                  <Link
                    href="/dashboard/reviews"
                    role="menuitem"
                    onClick={() => setAccountOpen(false)}
                  >
                    <Star size={17} /> My Reviews
                  </Link>
                  <Link
                    href="/dashboard/settings"
                    role="menuitem"
                    onClick={() => setAccountOpen(false)}
                  >
                    <UserRound size={17} /> Profile & settings
                  </Link>
                  {sellerStatusLoading ? (
                    <span
                      className="marketplace-account-menu-status"
                      role="status"
                    >
                      <LoaderCircle size={16} className="animate-spin" />{" "}
                      Checking seller status…
                    </span>
                  ) : (
                    <Link
                      href={
                        sellerStatusUnavailable
                          ? "/marketplace/seller"
                          : sellerEntry.href
                      }
                      role="menuitem"
                      onClick={() => setAccountOpen(false)}
                    >
                      <Store size={17} />{" "}
                      {sellerStatusUnavailable
                        ? "Seller status unavailable"
                        : sellerEntry.label}
                    </Link>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogout}
                    disabled={logoutLoading}
                    aria-busy={logoutLoading}
                  >
                    {logoutLoading ? (
                      <LoaderCircle size={17} className="animate-spin" />
                    ) : (
                      <LogOut size={17} />
                    )}
                    {logoutLoading ? "Signing out…" : "Sign out"}
                  </button>
                </div>
              )}
            </div>
          ) : isChecking ? (
            <div
              className="marketplace-account-wrap marketplace-profile-loading-slot"
              role="status"
              aria-label="Loading your profile"
              aria-busy="true"
            >
              <span className="marketplace-profile-spinner" aria-hidden="true">
                <LoaderCircle
                  size={24}
                  strokeWidth={1.8}
                  className="animate-spin"
                />
              </span>
            </div>
          ) : (
            <Link
              href={`/login?returnTo=${encodeURIComponent(pathname || "/marketplace")}`}
              className="marketplace-signin-button"
            >
              <UserRound size={17} />
              <span>Sign in</span>
            </Link>
          )}
        </div>
      </div>

      <div className="marketplace-mobile-home-tools">
        <form
          className="marketplace-mobile-home-search"
          role="search"
          aria-label="Search Marketplace"
          onSubmit={submitHeaderSearch}
        >
          <Search size={15} aria-hidden="true" />
          <input
            type="search"
            value={headerSearch}
            onChange={(event) => setHeaderSearch(event.target.value)}
            placeholder="Search products, stores and categories all in one place."
            aria-label="Search products and stores"
          />
          <button type="submit">Search</button>
        </form>
      </div>

      {isMarketplaceHome && (
        <div
          className="marketplace-category-nav-wrap"
          onMouseLeave={() => setActiveCategory(null)}
        >
          <nav
            className="marketplace-category-nav"
            aria-label="Shop by category"
          >
            {categoryGroups.map((category) => (
              <button
                key={category.name}
                type="button"
                className={`marketplace-category-trigger ${activeCategory === category.name ? "is-active" : ""} ${selectedRouteCategory === category.name ? "is-route-active" : ""}`}
                aria-expanded={activeCategory === category.name}
                aria-current={
                  selectedRouteCategory === category.name
                    ? "location"
                    : undefined
                }
                onMouseEnter={() => setActiveCategory(category.name)}
                onFocus={() => setActiveCategory(category.name)}
                onClick={() =>
                  setActiveCategory((current) =>
                    current === category.name ? null : category.name,
                  )
                }
              >
                {category.name}
                <ChevronDown size={14} />
              </button>
            ))}
          </nav>
          {categoryGroups.map(
            (category) =>
              activeCategory === category.name && (
                <div
                  className="marketplace-mega-menu"
                  key={category.name}
                  onMouseEnter={() => setActiveCategory(category.name)}
                >
                  <div className="marketplace-mega-heading">
                    <div>
                      <span>EXPLORE MARKETPLACE</span>
                      <h2>{category.name}</h2>
                    </div>
                    <Link
                      href={categoryHref(category.name)}
                      onClick={() => setActiveCategory(null)}
                    >
                      View all {category.name} →
                    </Link>
                  </div>
                  <div className="marketplace-mega-columns">
                    {category.columns.map((column) => (
                      <section key={column.title}>
                        <h3>{column.title}</h3>
                        {column.items.map((item) => (
                          <Link
                            key={item}
                            href={categoryHref(item)}
                            onClick={() => setActiveCategory(null)}
                          >
                            {item}
                          </Link>
                        ))}
                      </section>
                    ))}
                  </div>
                </div>
              ),
          )}
        </div>
      )}

      {(menuOpen || accountOpen) && (
        <button
          type="button"
          className="marketplace-drawer-backdrop"
          aria-label="Close navigation menu"
          onClick={() => {
            setMenuOpen(false);
            setAccountOpen(false);
          }}
        />
      )}

      {menuOpen && (
        <nav
          ref={mobileMenuRef}
          className="marketplace-mobile-menu"
          aria-label="Marketplace and main website navigation"
        >
          <div className="marketplace-mobile-nav-topline">
            <span className="marketplace-mobile-nav-heading">Marketplace</span>
            <button
              type="button"
              className="marketplace-drawer-close marketplace-navigation-inline-close"
              aria-label="Close navigation menu"
              onClick={() => setMenuOpen(false)}
            >
              <X size={19} />
            </button>
          </div>
          <div className="marketplace-mobile-nav-group marketplace-menu-quick-links">
            {links.map((link) => {
              const LinkIcon = MARKETPLACE_NAV_ICONS[link.href] || ChevronRight;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMenuOpen(false)}
                  className="marketplace-mobile-nav-link"
                >
                  <LinkIcon
                    className="marketplace-mobile-nav-link-icon"
                    size={18}
                    strokeWidth={1.9}
                    aria-hidden="true"
                  />
                  <span className="marketplace-mobile-nav-link-label">
                    {link.label}
                  </span>
                  <ChevronRight
                    className="marketplace-mobile-nav-link-arrow"
                    size={16}
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                </Link>
              );
            })}
            {isAuthenticated && sellerStatusLoading && (
              <span className="marketplace-mobile-seller-status" role="status">
                <LoaderCircle size={15} className="animate-spin" /> Checking
                seller status…
              </span>
            )}
            {isAuthenticated && !sellerStatusLoading && (
              <Link
                href={
                  sellerStatusUnavailable
                    ? "/marketplace/seller"
                    : sellerEntry.href
                }
                onClick={() => setMenuOpen(false)}
                className="marketplace-mobile-nav-link"
              >
                <Store
                  className="marketplace-mobile-nav-link-icon"
                  size={18}
                  strokeWidth={1.9}
                  aria-hidden="true"
                />
                <span className="marketplace-mobile-nav-link-label">
                  {sellerStatusUnavailable
                    ? "Seller status unavailable"
                    : sellerEntry.label}
                </span>
                <ChevronRight
                  className="marketplace-mobile-nav-link-arrow"
                  size={16}
                  aria-hidden="true"
                />
              </Link>
            )}
          </div>

          <button
            type="button"
            className="marketplace-mobile-theme-toggle"
            onClick={toggleTheme}
          >
            {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            <span className="marketplace-mobile-theme-label">
              Switch to {theme === "dark" ? "light" : "dark"} mode
            </span>
            <span
              className={`marketplace-mobile-theme-switch ${theme === "dark" ? "is-on" : ""}`}
              aria-hidden="true"
            >
              <span />
            </span>
          </button>
          {sellerStatusLoading ? (
            <span
              className="marketplace-mobile-seller-cta"
              role="status"
              aria-busy="true"
            >
              <LoaderCircle size={16} className="animate-spin" /> Checking
              seller status…
            </span>
          ) : isAuthenticated ? (
            <Link
              href={
                sellerStatusUnavailable
                  ? "/marketplace/seller"
                  : sellerEntry.href
              }
              onClick={() => setMenuOpen(false)}
              className={`marketplace-mobile-seller-cta ${sellerStatusUnavailable ? "is-pending" : sellerEntry.tone ? `is-${sellerEntry.tone}` : "is-become-seller"}`}
            >
              <Store size={18} strokeWidth={2} aria-hidden="true" />
              <span className="marketplace-mobile-cta-label">
                {sellerStatusUnavailable
                  ? "Seller status unavailable"
                  : sellerEntry.label}
              </span>
              <span aria-hidden="true">→</span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setSellerAuthPromptOpen(true);
              }}
              className="marketplace-mobile-seller-cta"
            >
              <Store size={18} strokeWidth={2} aria-hidden="true" />
              <span className="marketplace-mobile-cta-label">
                Become a Seller
              </span>
              <span aria-hidden="true">→</span>
            </button>
          )}
          <Link
            href="/marketplace/advertise"
            onClick={() => setMenuOpen(false)}
            className="marketplace-mobile-advertising-cta"
          >
            Apply for Advertising <span aria-hidden="true">↗</span>
          </Link>
          <div className="marketplace-mobile-nav-group marketplace-mobile-main-site-group">
            <span className="marketplace-mobile-nav-heading">
              Main Kaduna Explorer website
            </span>
            {mainSiteLinks.map((link) => {
              const LinkIcon = MAIN_SITE_NAV_ICONS[link.href] || Globe2;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMenuOpen(false)}
                  className="marketplace-mobile-nav-link"
                >
                  <LinkIcon
                    className="marketplace-mobile-nav-link-icon"
                    size={17}
                    strokeWidth={1.8}
                    aria-hidden="true"
                  />
                  <span className="marketplace-mobile-nav-link-label">
                    {link.label}
                  </span>
                  <ChevronRight
                    className="marketplace-mobile-nav-link-arrow"
                    size={15}
                    aria-hidden="true"
                  />
                </Link>
              );
            })}
          </div>
          {!isAuthenticated && (
            <div className="marketplace-mobile-nav-group">
              <span className="marketplace-mobile-nav-heading">
                Your account
              </span>
              <Link
                href={`/login?returnTo=${encodeURIComponent(pathname || "/marketplace")}`}
                onClick={() => setMenuOpen(false)}
              >
                Sign in / Create account
              </Link>
            </div>
          )}
          <div className="marketplace-mobile-category-group">
            <span className="marketplace-mobile-nav-heading">
              Shop by category
            </span>
            {categoryGroups.map((category) => {
              const CategoryIcon = CATEGORY_ICONS[category.name] || Grid2X2;
              return (
                <section
                  className="marketplace-mobile-category"
                  key={category.name}
                >
                  <button
                    type="button"
                    aria-expanded={mobileCategoryOpen === category.name}
                    onClick={() =>
                      setMobileCategoryOpen((current) =>
                        current === category.name ? null : category.name,
                      )
                    }
                  >
                    <span className="marketplace-menu-category-label">
                      <CategoryIcon
                        size={17}
                        strokeWidth={1.8}
                        aria-hidden="true"
                      />
                      <span>{category.name}</span>
                    </span>
                    <ChevronDown size={15} aria-hidden="true" />
                  </button>
                  {mobileCategoryOpen === category.name && (
                    <div className="marketplace-mobile-subcategories">
                      {category.columns
                        .flatMap((column) => column.items)
                        .map((item) => (
                          <Link
                            key={item}
                            href={categoryHref(item)}
                            onClick={() => setMenuOpen(false)}
                          >
                            {item}
                          </Link>
                        ))}
                      <Link
                        className="marketplace-mobile-view-all"
                        href={categoryHref(category.name)}
                        onClick={() => setMenuOpen(false)}
                      >
                        View all {category.name} →
                      </Link>
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        </nav>
      )}
      <MarketplaceAuthPrompt
        open={sellerAuthPromptOpen}
        onClose={() => setSellerAuthPromptOpen(false)}
        intent="continue"
        returnTo="/marketplace/seller/apply"
      />
      <ScrollProgressIndicator variant="marketplace" />
    </header>
  );
}
