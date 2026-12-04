"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Megaphone,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  MessageCircle,
  MapPin,
  CalendarDays,
  Clock3,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Store,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import styles from "./marketplace.module.css";
import MarketplaceAuthPrompt from "@/components/marketplace/MarketplaceAuthPrompt";
import MarketplaceRevealController from "@/components/marketplace/MarketplaceRevealController";
import OptimizedImage from "@/components/OptimizedImage";
import MarketplaceArtworkImage from "@/components/marketplace/MarketplaceArtworkImage";
import { apiRequest } from "@/lib/api";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

function normalizeAdvertDate(value) {
  if (!value) return "";
  const raw = String(value).trim();
  const dateOnlyMatch = raw.match(/^(\d{4}-\d{2}-\d{2})/);
  if (dateOnlyMatch) return dateOnlyMatch[1];

  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(parsed);
  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value]),
  );
  return `${values.year}-${values.month}-${values.day}`;
}

function formatAdvertEventDate(value) {
  const dateOnly = normalizeAdvertDate(value);
  if (!dateOnly) return "";
  const date = new Date(`${dateOnly}T12:00:00`);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-NG", {
    timeZone: "Africa/Lagos",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatAdvertEventDateRange(startValue, endValue) {
  const start = formatAdvertEventDate(startValue);
  const end = formatAdvertEventDate(endValue);
  if (start && end) {
    return normalizeAdvertDate(startValue) === normalizeAdvertDate(endValue)
      ? start
      : `${start} – ${end}`;
  }
  if (start) return start;
  if (end) return `Until ${end}`;
  return "";
}

function formatAdvertEventTime(value) {
  if (!value) return "";
  const raw = String(value).trim();
  if (/\b(?:AM|PM)\b/i.test(raw)) return raw.toUpperCase();

  const timeMatch = raw.match(/^(\d{1,2}):(\d{2})/);
  if (timeMatch) {
    const hourValue = Number(timeMatch[1]);
    const minuteValue = Number(timeMatch[2]);
    if (hourValue > 23 || minuteValue > 59) return "";
    const period = hourValue >= 12 ? "PM" : "AM";
    const hour = hourValue % 12 || 12;
    return `${hour}:${String(minuteValue).padStart(2, "0")} ${period}`;
  }

  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toLocaleTimeString("en-NG", {
    timeZone: "Africa/Lagos",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function formatAdvertEventTimeRange(startValue, endValue) {
  const start = formatAdvertEventTime(startValue);
  const end = formatAdvertEventTime(endValue);
  if (start && end) return `${start} – ${end}`;
  if (start) return `From ${start}`;
  if (end) return `Until ${end}`;
  return "";
}

function normalizeMarketplaceCategoryName(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\bweddings\b/g, "wedding")
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]/g, "");
}

const categories = [
  {
    name: "Fashion",
    detail: "Clothing & accessories",
    icon: "✦",
    tone: "fashion",
  },
  {
    name: "Electronics",
    detail: "Phones & gadgets",
    icon: "⌁",
    tone: "electronics",
  },
  {
    name: "Home & living",
    detail: "Make your space yours",
    icon: "⌂",
    tone: "home",
  },
  { name: "Beauty", detail: "Care & cosmetics", icon: "✿", tone: "beauty" },
  {
    name: "Food & groceries",
    detail: "Fresh local picks",
    icon: "❋",
    tone: "food",
  },
  { name: "Arts & crafts", detail: "Made with care", icon: "✧", tone: "craft" },
  {
    name: "Weddings & events",
    detail: "Plan every special moment",
    icon: "♡",
    tone: "weddings",
  },
  {
    name: "Wedding planning",
    detail: "Planners & coordinators",
    icon: "♧",
    tone: "weddings",
  },
  {
    name: "Reception & venues",
    detail: "Halls, gardens & spaces",
    icon: "⌂",
    tone: "home",
  },
  {
    name: "Bands & entertainment",
    detail: "Live bands, DJs & MCs",
    icon: "♫",
    tone: "services",
  },
  {
    name: "Baking & cakes",
    detail: "Cakes, pastries & desserts",
    icon: "✿",
    tone: "food",
  },
  {
    name: "Catering services",
    detail: "Food, drinks & catering",
    icon: "❋",
    tone: "food",
  },
  {
    name: "Event decoration",
    detail: "Decor, styling & rentals",
    icon: "✧",
    tone: "craft",
  },
  {
    name: "Photography & video",
    detail: "Capture every moment",
    icon: "◎",
    tone: "services",
  },
  {
    name: "Bridal & groom fashion",
    detail: "Wedding outfits & styling",
    icon: "◇",
    tone: "fashion",
  },
  {
    name: "Sports & fitness",
    detail: "Move and play",
    icon: "⚽",
    tone: "sports",
  },
  {
    name: "Books & stationery",
    detail: "Read, learn & create",
    icon: "✎",
    tone: "books",
  },
  {
    name: "Automotive",
    detail: "Parts & accessories",
    icon: "⚙",
    tone: "auto",
  },
  {
    name: "Kids & toys",
    detail: "Little things they love",
    icon: "☆",
    tone: "kids",
  },
  {
    name: "Health & wellness",
    detail: "Everyday wellbeing",
    icon: "✚",
    tone: "health",
  },
  {
    name: "Services",
    detail: "Skilled local professionals",
    icon: "⌘",
    tone: "services",
  },
  {
    name: "Jewellery",
    detail: "Finishing touches",
    icon: "◇",
    tone: "jewellery",
  },
  { name: "Gifts", detail: "Something thoughtful", icon: "♧", tone: "gifts" },
  {
    name: "Other",
    detail: "Find something not listed",
    icon: "＋",
    tone: "other",
  },
];

const quickLinks = [
  {
    icon: ShoppingBag,
    title: "Shop local",
    text: "Discover products from Kaduna businesses.",
  },
  {
    icon: ShieldCheck,
    title: "Buy with confidence",
    text: "Check seller profiles and customer reviews.",
  },
  {
    icon: MessageCircle,
    title: "Talk to sellers",
    text: "Ask questions before making a decision.",
  },
];

const HOME_ADVERTISEMENTS_CACHE_KEY =
  "kaduna-marketplace-home-advertisements-cache-v1";
const HOME_MOOD_CATEGORIES_CACHE_KEY =
  "kaduna-marketplace-home-mood-categories-cache-v1";
const HOME_ADVERT_SLIDE_KEY = "kaduna-marketplace-home-advert-slide-v2";
const HOME_ADVERT_SLIDE_ID_KEY = "kaduna-marketplace-home-advert-slide-id-v1";
const HOME_ADVERT_SLIDE_COOKIE = "ke_marketplace_home_advert_slide";
const HOME_ADVERTISEMENTS_CACHE_MAX_AGE = 24 * 60 * 60 * 1000;
const HOME_MOOD_CACHE_MAX_AGE = 24 * 60 * 60 * 1000;

function getSafeMarketplaceImage(image) {
  if (!image || typeof image !== "object") return null;
  const url = typeof image.url === "string" ? image.url.trim() : "";
  if (!url || url.startsWith("data:")) return null;
  return {
    url,
    alt: typeof image.alt === "string" ? image.alt : "",
    ...(image.publicId ? { publicId: String(image.publicId) } : {}),
  };
}

function compactMarketplaceHomeItems(key, items) {
  if (key === HOME_MOOD_CATEGORIES_CACHE_KEY) {
    return items
      .filter((item) => item && typeof item.name === "string")
      .map((item) => ({
        name: item.name,
        icon: item.icon || "",
        detail: item.detail || "",
        tone: item.tone || "",
        image: getSafeMarketplaceImage(item.image),
      }));
  }

  return items
    .filter((item) => item && typeof item === "object")
    .map((advert) => {
      const images = (Array.isArray(advert.images) ? advert.images : [])
        .slice(0, 3)
        .map(getSafeMarketplaceImage)
        .filter(Boolean);
      const image = getSafeMarketplaceImage(advert.image);
      const palette = advert.palette || {};
      return {
        _id: advert._id ? String(advert._id) : "",
        title: advert.title || "",
        eyebrow: advert.eyebrow || "",
        description: advert.description || "",
        buttonText: advert.buttonText || "",
        targetUrl: advert.targetUrl || "/marketplace/products",
        openInNewTab: Boolean(advert.openInNewTab),
        palette: {
          background: palette.background || "",
          secondary: palette.secondary || "",
          foreground: palette.foreground || "",
          accent: palette.accent || "",
          accentForeground: palette.accentForeground || "",
        },
        images,
        ...(image ? { image } : {}),
        eventStartDate: advert.eventStartDate || "",
        eventEndDate: advert.eventEndDate || "",
        eventDate: advert.eventDate || "",
        eventStartTime: advert.eventStartTime || "",
        eventEndTime: advert.eventEndTime || "",
        eventVenue: advert.eventVenue || "",
        showEventDetails: advert.showEventDetails !== false,
      };
    });
}

function readMarketplaceHomeCache(key, maxAge) {
  try {
    const raw =
      window.localStorage.getItem(key) || window.sessionStorage.getItem(key);
    const cached = JSON.parse(raw || "null");
    if (
      !cached ||
      !Array.isArray(cached.items) ||
      !Number.isFinite(cached.savedAt) ||
      Date.now() - cached.savedAt > maxAge
    ) {
      return null;
    }
    return cached.items;
  } catch {
    return null;
  }
}

function writeMarketplaceHomeCache(key, items) {
  if (!Array.isArray(items)) return;
  const payload = JSON.stringify({
    savedAt: Date.now(),
    items: compactMarketplaceHomeItems(key, items),
  });

  try {
    window.localStorage.setItem(key, payload);
    try {
      window.sessionStorage.setItem(key, payload);
    } catch {}
    return;
  } catch {
    // Retry after evicting old Marketplace product snapshots. Product cache
    // entries are keyed by filter and can otherwise exhaust localStorage.
  }

  try {
    const productPrefix = "kaduna-marketplace-products-cache-v1:";
    const oldKeys = [];
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const storedKey = window.localStorage.key(index);
      if (storedKey?.startsWith(productPrefix)) oldKeys.push(storedKey);
    }
    oldKeys.forEach((storedKey) => window.localStorage.removeItem(storedKey));
    window.localStorage.setItem(key, payload);
    try {
      window.sessionStorage.setItem(key, payload);
    } catch {}
  } catch {
    try {
      window.sessionStorage.setItem(key, payload);
    } catch {
      // The live API response still renders when browser storage is unavailable.
    }
  }
}

function getSavedAdvertIndex(advertList) {
  const items = Array.isArray(advertList) ? advertList : [];
  try {
    const savedId = window.localStorage.getItem(HOME_ADVERT_SLIDE_ID_KEY);
    if (savedId === "__house__") return items.length;
    if (savedId) {
      const matchingIndex = items.findIndex(
        (advert) => String(advert?._id || "") === savedId,
      );
      if (matchingIndex >= 0) return matchingIndex;
    }

    const currentSaved = window.localStorage.getItem(HOME_ADVERT_SLIDE_KEY);
    if (currentSaved !== null) {
      const parsedIndex = Number(currentSaved);
      if (Number.isInteger(parsedIndex) && parsedIndex >= 0) {
        return Math.min(parsedIndex, items.length);
      }
    }

    const legacySaved = window.localStorage.getItem(
      "kaduna-marketplace-home-advert-slide-v1",
    );
    if (legacySaved !== null) {
      const legacyIndex = Number(legacySaved);
      if (Number.isInteger(legacyIndex) && legacyIndex >= 0) {
        const migratedIndex =
          legacyIndex === 0
            ? 0
            : items.length > 0
              ? Math.min(legacyIndex - 1, items.length - 1)
              : 0;
        window.localStorage.setItem(
          HOME_ADVERT_SLIDE_KEY,
          String(migratedIndex),
        );
        return migratedIndex;
      }
    }
  } catch {}
  return 0;
}

function getAdvertSelectionKey(advertList, index) {
  const items = Array.isArray(advertList) ? advertList : [];
  if (index >= items.length) return "__house__";
  const advertId = items[index]?._id;
  return advertId ? String(advertId) : "";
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

export default function MarketplacePage({
  initialAdvertisements = [],
  initialMoodCategories = [],
  initialAdvertisementsLoaded = false,
  initialMoodCategoriesLoaded = false,
  initialActiveAdvertIndex = 0,
  initialAdvertSelectionLoaded = false,
}) {
  const { user, authStatus } = useAuth();
  const [authPromptOpen, setAuthPromptOpen] = useState(false);
  const [sellerApplication, setSellerApplication] = useState(null);
  const [sellerApplicationStatus, setSellerApplicationStatus] =
    useState("loading");
  const [advertisements, setAdvertisements] = useState(initialAdvertisements);
  const [isAdvertDataLoaded, setIsAdvertDataLoaded] = useState(
    initialAdvertisementsLoaded,
  );
  const [moodCategories, setMoodCategories] = useState(initialMoodCategories);
  const [activeMoodDot, setActiveMoodDot] = useState(0);
  const [activeAdvertIndex, setActiveAdvertIndex] = useState(
    initialActiveAdvertIndex,
  );
  const [isAdvertStateRestored, setIsAdvertStateRestored] = useState(
    initialAdvertisementsLoaded,
  );
  const [isAdvertPaused, setIsAdvertPaused] = useState(false);
  const [isAdvertHovered, setIsAdvertHovered] = useState(false);
  const touchStartX = useRef(null);
  const moodRailRef = useRef(null);
  const advertTimerDeadline = useRef(0);
  const selectedAdvertKeyRef = useRef(null);
  const hasAdvertRestoredRef = useRef(false);

  // Keep the mobile hero's seller action available from the page's first render.
  // It must not wait for MarketplaceHeader's post-hydration portal lookup.
  useEffect(() => {
    let cancelled = false;

    if (authStatus === "checking") {
      setSellerApplicationStatus("loading");
      return () => {
        cancelled = true;
      };
    }

    if (authStatus !== "authenticated" || !user) {
      setSellerApplication(null);
      setSellerApplicationStatus("ready");
      return () => {
        cancelled = true;
      };
    }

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

  // The server sends the homepage artwork URLs in the initial HTML. Reuse
  // that data immediately; local cache is only a fallback when server data
  // could not be loaded. The client refresh path remains available as backup.
  useIsomorphicLayoutEffect(() => {
    let cancelled = false;

    const cachedAds = initialAdvertisementsLoaded
      ? null
      : readMarketplaceHomeCache(
          HOME_ADVERTISEMENTS_CACHE_KEY,
          HOME_ADVERTISEMENTS_CACHE_MAX_AGE,
        );
    const cachedMoods = initialMoodCategoriesLoaded
      ? null
      : readMarketplaceHomeCache(
          HOME_MOOD_CATEGORIES_CACHE_KEY,
          HOME_MOOD_CACHE_MAX_AGE,
        );

    const startingAds = initialAdvertisementsLoaded
      ? initialAdvertisements
      : cachedAds;
    const startingMoods = initialMoodCategoriesLoaded
      ? initialMoodCategories
      : cachedMoods;

    if (Array.isArray(startingMoods)) {
      setMoodCategories(startingMoods);
      writeMarketplaceHomeCache(HOME_MOOD_CATEGORIES_CACHE_KEY, startingMoods);
    }

    if (Array.isArray(startingAds)) {
      if (!initialAdvertisementsLoaded) setAdvertisements(startingAds);
      setIsAdvertDataLoaded(true);

      const startingAdvertIndex = initialAdvertSelectionLoaded
        ? Math.max(0, Math.min(initialActiveAdvertIndex, startingAds.length))
        : getSavedAdvertIndex(startingAds);
      advertTimerDeadline.current = Date.now() + 5000;
      selectedAdvertKeyRef.current = getAdvertSelectionKey(
        startingAds,
        startingAdvertIndex,
      );
      setActiveAdvertIndex(startingAdvertIndex);
      setIsAdvertStateRestored(true);
      hasAdvertRestoredRef.current = true;
      writeMarketplaceHomeCache(HOME_ADVERTISEMENTS_CACHE_KEY, startingAds);
      try {
        const selectedCookieKey = getAdvertSelectionKey(
          startingAds,
          startingAdvertIndex,
        );
        document.cookie = `${HOME_ADVERT_SLIDE_COOKIE}=${encodeURIComponent(
          selectedCookieKey,
        )}; Path=/marketplace; Max-Age=86400; SameSite=Lax`;
      } catch {}
    }

    // If server rendering returned public data, it already used Next's
    // server cache and there is no reason to issue a duplicate browser request.
    // Otherwise, keep the previous client-side API recovery path.
    if (!initialAdvertisementsLoaded) {
      apiRequest("marketplace-advertisements?placement=homepage")
        .then((response) => {
          if (cancelled) return;
          const freshAds = Array.isArray(response.data?.advertisements)
            ? response.data.advertisements
            : [];
          writeMarketplaceHomeCache(HOME_ADVERTISEMENTS_CACHE_KEY, freshAds);
          setAdvertisements(freshAds);
          setIsAdvertDataLoaded(true);

          const selectedKey = selectedAdvertKeyRef.current;
          if (selectedKey === "__house__") {
            setActiveAdvertIndex(freshAds.length);
          } else if (selectedKey) {
            const matchingIndex = freshAds.findIndex(
              (advert) => String(advert?._id || "") === selectedKey,
            );
            if (matchingIndex >= 0) setActiveAdvertIndex(matchingIndex);
          }
        })
        .catch(() => {
          if (!cancelled) setIsAdvertDataLoaded(true);
        });
    }

    if (!initialMoodCategoriesLoaded) {
      apiRequest("marketplace-mood-categories", { cache: "no-store" })
        .then((response) => {
          if (cancelled) return;
          const freshMoods = Array.isArray(response.data?.categories)
            ? response.data.categories
            : [];
          writeMarketplaceHomeCache(HOME_MOOD_CATEGORIES_CACHE_KEY, freshMoods);
          setMoodCategories(freshMoods);
        })
        .catch(() => {});
    }

    return () => {
      cancelled = true;
    };
  }, []);

  // Sponsored seller advertisements lead the carousel. Kaduna Explorer's
  // own seller invitation remains available as the final slide.
  const categoryArtworkByName = new Map(
    moodCategories
      .filter((item) => item?.name && item?.image?.url)
      .map((item) => [normalizeMarketplaceCategoryName(item.name), item.image]),
  );

  // Keep the curated category grid in the same order as the admin-managed
  // Explore by Mood categories. The grid intentionally retains its existing
  // curated set of tiles; only their order follows the saved public API order.
  const moodCategoryPositionByName = new Map(
    moodCategories.map((item, index) => [
      normalizeMarketplaceCategoryName(item?.name),
      index,
    ]),
  );
  const orderedCategoryGrid = [...categories].sort((left, right) => {
    const leftPosition = moodCategoryPositionByName.get(
      normalizeMarketplaceCategoryName(left.name),
    );
    const rightPosition = moodCategoryPositionByName.get(
      normalizeMarketplaceCategoryName(right.name),
    );

    if (leftPosition === undefined && rightPosition === undefined) return 0;
    if (leftPosition === undefined) return 1;
    if (rightPosition === undefined) return -1;
    return leftPosition - rightPosition;
  });

  const advertSlideCount = advertisements.length + 1;

  const selectAdvertSlide = (nextIndex) => {
    const resolvedIndex =
      typeof nextIndex === "function"
        ? nextIndex(activeAdvertIndex)
        : nextIndex;
    const safeIndex = Math.max(
      0,
      Math.min(Number(resolvedIndex) || 0, advertSlideCount - 1),
    );
    advertTimerDeadline.current = Date.now() + 5000;
    selectedAdvertKeyRef.current = getAdvertSelectionKey(
      advertisements,
      safeIndex,
    );
    setActiveAdvertIndex(safeIndex);
  };

  // Restore the exact previously viewed advert once data is available.
  // Prefer the saved advert ID; use the prior index for older saved sessions.
  useEffect(() => {
    if (!isAdvertDataLoaded || hasAdvertRestoredRef.current) return;

    const restoredIndex = getSavedAdvertIndex(advertisements);
    advertTimerDeadline.current = Date.now() + 5000;
    selectedAdvertKeyRef.current = getAdvertSelectionKey(
      advertisements,
      restoredIndex,
    );
    setActiveAdvertIndex(restoredIndex);
    setIsAdvertStateRestored(true);
    hasAdvertRestoredRef.current = true;
  }, [isAdvertDataLoaded, advertisements, advertSlideCount]);

  useEffect(() => {
    if (!isAdvertStateRestored) return;
    const selectedKey = getAdvertSelectionKey(
      advertisements,
      activeAdvertIndex,
    );
    selectedAdvertKeyRef.current = selectedKey;
    try {
      window.localStorage.setItem(
        HOME_ADVERT_SLIDE_KEY,
        String(activeAdvertIndex),
      );
      window.localStorage.setItem(HOME_ADVERT_SLIDE_ID_KEY, selectedKey);
      document.cookie = `${HOME_ADVERT_SLIDE_COOKIE}=${encodeURIComponent(
        selectedKey,
      )}; Path=/marketplace; Max-Age=86400; SameSite=Lax`;
    } catch {}
  }, [activeAdvertIndex, advertisements, isAdvertStateRestored]);

  useEffect(() => {
    if (!isAdvertDataLoaded || activeAdvertIndex < advertSlideCount) return;
    selectAdvertSlide(advertSlideCount - 1);
  }, [activeAdvertIndex, advertSlideCount, isAdvertDataLoaded]);

  useEffect(() => {
    if (!isAdvertStateRestored) return undefined;
    if (
      isAdvertPaused ||
      isAdvertHovered ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      // Resume with a fresh 5-second viewing period after pause/hover.
      advertTimerDeadline.current = Date.now() + 5000;
      return undefined;
    }
    if (advertSlideCount < 2) return undefined;

    // Start counting from route entry, even while advertisements are loading.
    const remaining = Math.max(0, advertTimerDeadline.current - Date.now());
    const timer = window.setTimeout(() => {
      if (document.hidden) {
        advertTimerDeadline.current = Date.now() + 5000;
        return;
      }
      selectAdvertSlide((index) => (index + 1) % advertSlideCount);
    }, remaining);
    return () => window.clearTimeout(timer);
  }, [
    advertSlideCount,
    activeAdvertIndex,
    isAdvertPaused,
    isAdvertHovered,
    isAdvertStateRestored,
  ]);

  useEffect(() => {
    // Sponsored advertisements occupy the first carousel positions; the
    // platform's own seller invitation is the final slide and is not tracked.
    const advert =
      activeAdvertIndex < advertisements.length
        ? advertisements[activeAdvertIndex]
        : null;
    if (!isAdvertStateRestored || !advert?._id) return;
    apiRequest(`marketplace-advertisements/${advert._id}/track`, {
      method: "POST",
      body: { event: "impression" },
    }).catch(() => {});
  }, [advertisements, activeAdvertIndex, isAdvertStateRestored]);

  const firstName = user?.name?.trim()?.split(/\s+/)[0];
  const isAuthenticated = authStatus === "authenticated" && Boolean(user);
  const mobileSellerEntry = getSellerEntry(sellerApplication);
  const mobileSellerStatusUnavailable =
    isAuthenticated && sellerApplicationStatus === "error";

  // On mobile and tablet, advance the mood rail by exactly one category.
  // Keep the existing desktop 360px scroll distance unchanged.
  const scrollMoodRail = (direction) => {
    const rail = moodRailRef.current;
    if (!rail) return;

    if (window.matchMedia("(max-width: 1023px)").matches) {
      const firstItem = rail.firstElementChild;
      if (!firstItem) return;
      const railStyles = window.getComputedStyle(rail);
      const gap =
        Number.parseFloat(railStyles.columnGap || railStyles.gap) || 0;
      const distance = firstItem.getBoundingClientRect().width + gap;
      rail.scrollBy({ left: direction * distance, behavior: "smooth" });
      return;
    }

    rail.scrollBy({ left: direction * 360, behavior: "smooth" });
  };

  const handleMoodRailScroll = () => {
    const rail = moodRailRef.current;
    const firstItem = rail?.firstElementChild;
    if (!rail || !firstItem || window.matchMedia("(min-width: 1024px)").matches)
      return;

    const railStyles = window.getComputedStyle(rail);
    const gap = Number.parseFloat(railStyles.columnGap || railStyles.gap) || 0;
    const itemStep = firstItem.getBoundingClientRect().width + gap;
    if (!itemStep) return;

    const visibleStartIndex = Math.round(rail.scrollLeft / itemStep);
    setActiveMoodDot(visibleStartIndex % 4);
  };

  return (
    <>
      <MarketplaceRevealController />
      <main className={styles.marketplace} data-marketplace-reveal-root>
        <div className={styles.ambient} aria-hidden="true" />
        <div className={styles.homeShell}>
          <section
            className={styles.moodSection}
            data-reveal
            aria-label="Explore categories"
          >
            <div className={styles.moodIntro}>
              <div className={styles.moodIntroCopy}>
                <span className={styles.sectionKicker}>
                  YOUR NEXT GOOD FIND
                </span>
                <h2>Explore by mood</h2>
              </div>
              <div
                id="marketplace-home-intro-actions-desktop"
                className={styles.moodIntroActionsTarget}
                aria-label="Marketplace seller and advertising actions"
              />
            </div>
            <div className={styles.moodRailWrap}>
              <button
                type="button"
                className={styles.moodArrow}
                aria-label="Scroll categories left"
                onClick={() => scrollMoodRail(-1)}
              >
                <ChevronLeft size={18} />
              </button>
              <div
                className={styles.moodRail}
                ref={moodRailRef}
                onScroll={handleMoodRailScroll}
                tabIndex={0}
                aria-label="Marketplace categories"
              >
                {(moodCategories.length ? moodCategories : categories).map(
                  (category, index) => (
                    <Link
                      key={category.name}
                      href={`/marketplace/products?category=${encodeURIComponent(category.name)}`}
                      className={styles.moodItem}
                    >
                      <span className={styles.moodCircle}>
                        <span className={styles.moodCircleGap}>
                          <span className={styles.moodCirclePhoto}>
                            {category.image?.url ? (
                              <OptimizedImage
                                src={category.image.url}
                                alt={category.image.alt || category.name}
                                fill
                                sizes="(max-width: 767px) 80px, (max-width: 1023px) 128px, 76px"
                                quality={78}
                                priority={index < 4}
                                decoding={index < 4 ? "sync" : "async"}
                              />
                            ) : (
                              <span className={styles.moodFallback}>
                                {category.icon ||
                                  category.name
                                    ?.trim()
                                    ?.charAt(0)
                                    ?.toUpperCase() ||
                                  "✦"}
                              </span>
                            )}
                          </span>
                        </span>
                      </span>
                      <span>{category.name}</span>
                    </Link>
                  ),
                )}
              </div>
              <button
                type="button"
                className={styles.moodArrow}
                aria-label="Scroll categories right"
                onClick={() => scrollMoodRail(1)}
              >
                <ChevronRight size={18} />
              </button>
            </div>
            <div className={styles.moodPagination} aria-hidden="true">
              {Array.from({ length: 4 }, (_, index) => (
                <span
                  key={index}
                  className={
                    index === activeMoodDot
                      ? styles.moodPaginationActive
                      : styles.moodPaginationDot
                  }
                />
              ))}
            </div>
          </section>

          <section
            className={styles.homeHero}
            data-reveal
            style={{ "--reveal-delay": "0ms" }}
          >
            <div className={styles.homeHeroCopy}>
              <div className={styles.homeHeroHeading}>
                <span className={styles.homeEyebrow}>
                  <Sparkles size={14} /> KADUNA MARKETPLACE{" "}
                  <span className={styles.eyebrowDivider} /> LOCAL FINDS, REAL
                  CONNECTIONS
                </span>
                <span className={styles.homeEyebrowMobile}>
                  KADUNA MARKETPLACE&nbsp; | &nbsp;LOCAL FINDS. REAL
                  CONNECTIONS.
                </span>
                <h1>
                  Shop local.
                  <br />
                  <span className={styles.heroUnderlined}>
                    Discover more.
                    <svg
                      viewBox="0 0 330 18"
                      aria-hidden="true"
                      focusable="false"
                    >
                      <path d="M4 12.5C72 4 143 5 207 9.5c45 3.2 83 2.5 119-3" />
                    </svg>
                  </span>
                </h1>
                <div
                  id="marketplace-home-intro-actions-mobile"
                  className={styles.homeHeroIntroActionsTarget}
                  aria-label="Marketplace seller and advertising actions"
                >
                  <div className="marketplace-home-intro-actions">
                    {isAuthenticated &&
                    sellerApplicationStatus !== "loading" ? (
                      <Link
                        href={
                          mobileSellerStatusUnavailable
                            ? "/marketplace/seller"
                            : mobileSellerEntry.href
                        }
                        className={`marketplace-mobile-home-seller ${mobileSellerStatusUnavailable ? "is-pending" : mobileSellerEntry.tone ? `is-${mobileSellerEntry.tone}` : "is-become-seller"}`}
                      >
                        <Store size={14} strokeWidth={2.1} aria-hidden="true" />
                        <span>
                          {mobileSellerEntry.label === "Become a Seller" ? (
                            <>
                              <span className="marketplace-home-seller-label-desktop">
                                Become a<br />
                                Seller
                              </span>
                              <span className="marketplace-home-seller-label-mobile">
                                Become
                                <br />a Seller
                              </span>
                            </>
                          ) : mobileSellerStatusUnavailable ? (
                            "Seller status"
                          ) : (
                            mobileSellerEntry.label
                          )}
                        </span>
                      </Link>
                    ) : isAuthenticated ? (
                      <span
                        className="marketplace-mobile-home-seller is-become-seller"
                        role="status"
                        aria-label="Checking seller status"
                        aria-busy="true"
                      >
                        <Store size={14} strokeWidth={2.1} aria-hidden="true" />
                        <span>
                          <span className="marketplace-home-seller-label-desktop">
                            Become a<br />
                            Seller
                          </span>
                          <span className="marketplace-home-seller-label-mobile">
                            Become
                            <br />a Seller
                          </span>
                        </span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setAuthPromptOpen(true)}
                        className="marketplace-mobile-home-seller is-become-seller"
                      >
                        <Store size={14} strokeWidth={2.1} aria-hidden="true" />
                        <span>
                          <span className="marketplace-home-seller-label-desktop">
                            Become a<br />
                            Seller
                          </span>
                          <span className="marketplace-home-seller-label-mobile">
                            Become
                            <br />a Seller
                          </span>
                        </span>
                      </button>
                    )}
                    <Link
                      href="/marketplace/advertise"
                      className="marketplace-mobile-home-advertising"
                    >
                      <Megaphone size={15} strokeWidth={2} aria-hidden="true" />
                      <span>
                        Apply for
                        <br />
                        Advertising
                      </span>
                    </Link>
                  </div>
                </div>
              </div>
              <p>
                Find products, meet trusted businesses and connect with sellers
                across Kaduna, all in one place.
              </p>
              <div className={styles.homeHeroUtilityRow}>
                <div className={styles.homeHeroActions}>
                  <Link
                    href="/marketplace/products"
                    className={styles.homePrimaryButton}
                  >
                    <ShoppingCart
                      className={styles.mobileShoppingCartIcon}
                      size={15}
                      aria-hidden="true"
                    />
                    Start shopping
                    <ArrowRight
                      className={styles.desktopShoppingArrow}
                      size={17}
                    />
                  </Link>
                  <Link
                    href="/marketplace/stores"
                    className={styles.homeSecondaryButton}
                  >
                    Explore stores <Store size={17} />
                  </Link>
                </div>
                <div className={styles.homeTrust}>
                  <span>
                    <ShieldCheck size={15} /> Shop with confidence
                  </span>
                  <i />
                  <span>
                    <MapPin size={15} /> Made for Kaduna
                  </span>
                </div>
              </div>
            </div>
            <div className={styles.homeHeroVisual}>
              <div
                className={styles.advertCarousel}
                data-advert-ready={isAdvertStateRestored ? "true" : "false"}
                aria-label="Marketplace advertisements"
                aria-roledescription="carousel"
                onMouseEnter={() => {
                  advertTimerDeadline.current = Date.now() + 5000;
                  setIsAdvertHovered(true);
                }}
                onMouseLeave={() => {
                  advertTimerDeadline.current = Date.now() + 5000;
                  setIsAdvertHovered(false);
                }}
                onFocusCapture={() => {
                  advertTimerDeadline.current = Date.now() + 5000;
                  setIsAdvertHovered(true);
                }}
                onBlurCapture={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget)) {
                    advertTimerDeadline.current = Date.now() + 5000;
                    setIsAdvertHovered(false);
                  }
                }}
                onTouchStart={(event) => {
                  touchStartX.current = event.touches[0]?.clientX ?? null;
                }}
                onTouchEnd={(event) => {
                  if (touchStartX.current === null) return;
                  const delta =
                    (event.changedTouches[0]?.clientX ?? touchStartX.current) -
                    touchStartX.current;
                  if (Math.abs(delta) > 45) {
                    selectAdvertSlide((index) =>
                      delta < 0
                        ? (index + 1) % advertSlideCount
                        : (index - 1 + advertSlideCount) % advertSlideCount,
                    );
                  }
                  touchStartX.current = null;
                }}
              >
                {!isAdvertStateRestored && (
                  <div
                    className={styles.advertLoadingState}
                    role="status"
                    aria-live="polite"
                    aria-label="Loading featured advertisement"
                  >
                    <div className={styles.advertLoadingCopy}>
                      <span className={styles.advertLoadingBadge} />
                      <span className={styles.advertLoadingEyebrow}>
                        Preparing featured advert
                      </span>
                      <span className={styles.advertLoadingTitle}>
                        <i />
                        <i />
                        <i />
                      </span>
                      <span className={styles.advertLoadingDescription}>
                        <i />
                        <i />
                      </span>
                    </div>
                    <div className={styles.advertLoadingArtwork}>
                      <span />
                    </div>
                  </div>
                )}
                <Link
                  href="/marketplace/advertise"
                  className={`${styles.advertSlide} ${styles.advertHouseSlide} ${activeAdvertIndex === advertisements.length ? styles.advertSlideActive : ""}`}
                  aria-hidden={activeAdvertIndex !== advertisements.length}
                  tabIndex={
                    activeAdvertIndex === advertisements.length ? 0 : -1
                  }
                  style={{
                    "--advert-slide-offset": `${(advertisements.length - activeAdvertIndex) * 100}%`,
                  }}
                >
                  <span className={styles.advertHouseContent}>
                    <span className={styles.advertEmptyIcon}>
                      <Megaphone size={24} strokeWidth={1.8} />
                    </span>
                    <span className={styles.advertEmptyEyebrow}>
                      GROW YOUR BUSINESS IN KADUNA
                    </span>
                    <strong>
                      <span>Put your shop in</span>
                      <br />
                      <em>the spotlight.</em>
                      <svg
                        className={styles.advertHouseUnderline}
                        viewBox="0 0 300 18"
                        aria-hidden="true"
                        focusable="false"
                      >
                        <path d="M4 12C72 3 133 5 191 9s78 3 105-3" />
                      </svg>
                    </strong>
                    <span className={styles.advertHouseDescription}>
                      Reach people already exploring local products and
                      businesses.
                    </span>
                    <b>
                      Explore advertising <ArrowUpRight size={17} />
                    </b>
                  </span>
                  <svg
                    className={styles.advertHouseArt}
                    viewBox="0 0 360 280"
                    fill="none"
                    aria-hidden="true"
                    focusable="false"
                  >
                    <path
                      d="M43 113 178 39l137 74"
                      stroke="#E9CB58"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M65 112h226v119H65z"
                      stroke="#A8C4A7"
                      strokeWidth="3"
                    />
                    <path
                      d="M54 113h248l-17 43H71l-17-43Z"
                      stroke="#E9CB58"
                      strokeWidth="3"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M71 156h220M91 114l-9 42m57-42-3 42m59-42 4 42m51-42 10 42"
                      stroke="#A8C4A7"
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                    <path
                      d="M151 231v-69h53v69M164 181h26v50"
                      stroke="#E9CB58"
                      strokeWidth="3"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M83 181h42v34H83zM230 181h42v34h-42z"
                      stroke="#A8C4A7"
                      strokeWidth="3"
                    />
                    <path
                      d="M34 244h294M42 254h276"
                      stroke="#E9CB58"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      opacity=".8"
                    />
                    <path
                      d="M304 80c15-24 34-27 43-27-1 20-12 36-37 39m-7-12c-4-22 4-38 18-48 10 17 7 34-11 53"
                      stroke="#A8C4A7"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M24 66h19m-9-9v18M316 20h19m-9-9v18"
                      stroke="#E9CB58"
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                    <circle cx="44" cy="36" r="5" fill="#E9CB58" />
                  </svg>
                  <small className={styles.advertHouseFootnote}>
                    MADE FOR KADUNA BUSINESSES
                  </small>
                </Link>

                {advertisements.map((advert, index) => {
                  const slideIndex = index;
                  const advertImages = advert.images?.length
                    ? advert.images.slice(0, 3)
                    : advert.image?.url
                      ? [advert.image]
                      : [];
                  const isActive = slideIndex === activeAdvertIndex;
                  // Event schedule is distinct from campaign activation/expiry.
                  // Support the legacy single eventDate while newer admin fields are deployed.
                  const eventStartDate =
                    advert.eventStartDate || advert.eventDate || "";
                  const eventEndDate =
                    advert.eventEndDate ||
                    advert.eventStartDate ||
                    advert.eventDate ||
                    "";
                  const eventDateLabel = formatAdvertEventDateRange(
                    eventStartDate,
                    eventEndDate,
                  );
                  const eventTimeLabel = formatAdvertEventTimeRange(
                    advert.eventStartTime,
                    advert.eventEndTime,
                  );
                  const eventVenue = String(advert.eventVenue || "").trim();
                  const hasEventDetails =
                    advert.showEventDetails !== false &&
                    Boolean(eventDateLabel || eventTimeLabel || eventVenue);
                  return (
                    <a
                      key={advert._id}
                      href={advert.targetUrl || "/marketplace/products"}
                      target={
                        advert.openInNewTab ||
                        /^https?:\/\//i.test(advert.targetUrl || "")
                          ? "_blank"
                          : undefined
                      }
                      rel={
                        advert.openInNewTab ||
                        /^https?:\/\//i.test(advert.targetUrl || "")
                          ? "noopener noreferrer"
                          : undefined
                      }
                      className={`${styles.advertSlide} ${isActive ? styles.advertSlideActive : ""}`}
                      style={{
                        background: `linear-gradient(125deg, ${advert.palette?.background || "#1D3D2D"}, ${advert.palette?.secondary || "#31543D"})`,
                        color: advert.palette?.foreground || "#FFFFFF",
                        "--advert-accent": advert.palette?.accent || "#E8C95A",
                        "--advert-button-text":
                          advert.palette?.accentForeground || "#17251E",
                        "--advert-slide-offset": `${(slideIndex - activeAdvertIndex) * 100}%`,
                      }}
                      aria-hidden={!isActive}
                      tabIndex={isActive ? 0 : -1}
                      onClick={() =>
                        apiRequest(
                          `marketplace-advertisements/${advert._id}/track`,
                          { method: "POST", body: { event: "click" } },
                        ).catch(() => {})
                      }
                    >
                      <span className={styles.advertCopy}>
                        <small>
                          {advert.eyebrow || "FEATURED ON KADUNA EXPLORER"}
                        </small>
                        <div className={styles.advertTextGroup}>
                          <strong>{advert.title}</strong>

                          {advert.description ? (
                            <span>{advert.description}</span>
                          ) : null}
                        </div>
                        {hasEventDetails ? (
                          <div
                            className={styles.advertEventMeta}
                            aria-label="Event details"
                          >
                            {eventDateLabel ? (
                              <span className={styles.advertEventMetaItem}>
                                <CalendarDays size={12} aria-hidden="true" />
                                <span>{eventDateLabel}</span>
                              </span>
                            ) : null}
                            {eventTimeLabel ? (
                              <span className={styles.advertEventMetaItem}>
                                <Clock3 size={12} aria-hidden="true" />
                                <span>{eventTimeLabel}</span>
                              </span>
                            ) : null}
                            {eventVenue ? (
                              <span className={styles.advertEventMetaItem}>
                                <MapPin size={12} aria-hidden="true" />
                                <span>{eventVenue}</span>
                              </span>
                            ) : null}
                          </div>
                        ) : null}
                        <b>
                          {advert.buttonText || "Discover more"}{" "}
                          <ArrowUpRight size={16} />
                        </b>
                      </span>
                      <span
                        className={styles.advertArtwork}
                        data-count={advertImages.length || 1}
                      >
                        {advertImages.map((image, imageIndex) => (
                          <span
                            className={styles.advertArtworkItem}
                            data-count={advertImages.length}
                            data-index={imageIndex}
                            key={`${image.publicId || image.url}-${imageIndex}`}
                          >
                            <MarketplaceArtworkImage
                              src={image.url}
                              alt={
                                image.alt ||
                                advert.title ||
                                "Marketplace advertisement"
                              }
                              priority={
                                isActive ||
                                (imageIndex === 0 &&
                                  slideIndex ===
                                    (activeAdvertIndex + 1) % advertSlideCount)
                              }
                              sizes="(max-width: 800px) 90vw, 48vw"
                            />
                          </span>
                        ))}
                      </span>
                      <span className={styles.advertSponsored}>SPONSORED</span>
                    </a>
                  );
                })}

                {advertSlideCount > 1 && (
                  <div
                    className={styles.advertControls}
                    aria-label="Advertisement carousel controls"
                  >
                    <div
                      className={styles.advertDots}
                      aria-label="Choose advertisement"
                    >
                      {Array.from({ length: advertSlideCount }).map(
                        (_, index) => (
                          <button
                            key={index}
                            type="button"
                            className={
                              index === activeAdvertIndex
                                ? styles.advertDotActive
                                : ""
                            }
                            aria-label={`Show advertisement ${index + 1}`}
                            aria-current={
                              index === activeAdvertIndex ? "true" : undefined
                            }
                            onClick={() => selectAdvertSlide(index)}
                          />
                        ),
                      )}
                    </div>
                    <div className={styles.advertActions}>
                      <button
                        type="button"
                        aria-label="Previous advertisement"
                        onClick={() =>
                          selectAdvertSlide(
                            (index) =>
                              (index - 1 + advertSlideCount) % advertSlideCount,
                          )
                        }
                      >
                        <ChevronLeft size={17} />
                      </button>
                      <button
                        type="button"
                        aria-label="Next advertisement"
                        onClick={() =>
                          selectAdvertSlide(
                            (index) => (index + 1) % advertSlideCount,
                          )
                        }
                      >
                        <ChevronRight size={17} />
                      </button>
                      <button
                        type="button"
                        aria-label={
                          isAdvertPaused
                            ? "Play advertisements"
                            : "Pause advertisements"
                        }
                        aria-pressed={isAdvertPaused}
                        onClick={() => {
                          advertTimerDeadline.current = Date.now() + 5000;
                          setIsAdvertPaused((paused) => !paused);
                        }}
                      >
                        {isAdvertPaused ? (
                          <Play size={15} />
                        ) : (
                          <Pause size={15} />
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>

          <section
            className={styles.homeSection}
            data-reveal
            style={{ "--reveal-delay": "120ms" }}
          >
            <div className={styles.sectionHeading}>
              <div>
                <span className={styles.sectionKicker}>
                  A LITTLE INSPIRATION
                </span>
                <h2>Find something you’ll love</h2>
                <p>
                  From everyday essentials to special finds, explore products
                  and services from businesses across Kaduna.
                </p>
              </div>
              <Link href="/marketplace/products" className={styles.textLink}>
                Explore marketplace <ArrowUpRight size={16} />
              </Link>
            </div>
            <div className={styles.categoryGrid} data-reveal>
              {orderedCategoryGrid.map((category, index) => {
                const artwork = categoryArtworkByName.get(
                  normalizeMarketplaceCategoryName(category.name),
                );

                return (
                  <Link
                    key={category.name}
                    href={`/marketplace/products?category=${encodeURIComponent(category.name)}`}
                    className={`${styles.categoryTile} ${styles[category.tone] || ""}`}
                  >
                    <span className={styles.categoryVisual} aria-hidden="true">
                      <span className={styles.categoryVisualBackdrop} />
                      {artwork?.url ? (
                        <OptimizedImage
                          src={artwork.url}
                          alt=""
                          fill
                          sizes="(max-width: 767px) 64px, (max-width: 1024px) 88px, (max-width: 1440px) 132px, 156px"
                          quality={88}
                          priority={index < 8}
                          className={styles.categoryVisualImage}
                        />
                      ) : (
                        <span className={styles.categoryVisualFallback}>
                          {category.icon}
                        </span>
                      )}
                    </span>
                    <span className={styles.categoryLabelOutside}>
                      {category.name}
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>

          <section
            className={styles.publicSafetyNotice}
            aria-label="Marketplace shopping safety"
            data-reveal
          >
            <ShieldCheck size={21} aria-hidden="true" />
            <div>
              <strong>Shop thoughtfully and verify before you pay.</strong>
              <p>
                Contact sellers directly, check their business details and visit
                their shop where possible. Product purchases are arranged
                privately between buyers and sellers; Kaduna Explorer does not
                process product payments.
              </p>
            </div>
            <Link href="/marketplace/safety">
              Safety tips <ArrowUpRight size={15} />
            </Link>
          </section>

          <section className={styles.sellerCta} data-reveal>
            <span className={styles.sellerCtaIcon} aria-hidden="true">
              <Store size={25} />
            </span>
            <div>
              <span className={styles.sectionKicker}>
                ARE YOU A LOCAL BUSINESS?
              </span>
              <h2>Bring your shop to Kaduna Explorer</h2>
              <p>
                Create your storefront, showcase your products and help more
                people discover what your business has to offer.
              </p>
            </div>
            <Link
              href="/marketplace/seller/apply"
              className={styles.sellerCtaButton}
            >
              Become a seller <ArrowRight size={16} />
            </Link>
          </section>

          <div className={styles.homeWelcome} aria-live="polite">
            {authStatus === "authenticated" && firstName ? (
              <>
                Welcome back, <strong>{firstName}</strong>. Your buyer account
                is ready.
              </>
            ) : (
              "Discover local products and connect with Kaduna businesses."
            )}
          </div>
        </div>
        <MarketplaceAuthPrompt
          open={authPromptOpen}
          onClose={() => setAuthPromptOpen(false)}
          intent="continue"
          returnTo="/marketplace/seller/apply"
        />
      </main>
    </>
  );
}
