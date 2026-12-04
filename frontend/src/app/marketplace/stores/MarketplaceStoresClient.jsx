"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  MapPin,
  Home,
  CalendarDays,
  Clock3,
  Store,
  Star,
  CheckCircle2,
  ArrowUpRight,
  RefreshCw,
  Car,
  Footprints,
  Navigation,
  ChevronLeft,
  ChevronRight,
  X,
  Pause,
  Play,
  Megaphone,
} from "lucide-react";
import { apiRequest } from "@/lib/api";
import styles from "./stores.module.css";
import MarketplaceRevealController from "@/components/marketplace/MarketplaceRevealController";
import MarketplaceArtworkImage from "@/components/marketplace/MarketplaceArtworkImage";
import OptimizedImage from "@/components/OptimizedImage";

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

const CATEGORIES = [
  "Fashion",
  "Phones & Electronics",
  "Home & Furniture",
  "Beauty & Personal Care",
  "Food & Groceries",
  "Building & Hardware",
  "Automotive",
  "Kids & Family",
  "Arts, Crafts & Gifts",
];

function StorefrontIllustration() {
  return (
    <svg
      className={styles.storeIllustration}
      viewBox="0 0 440 300"
      role="img"
      aria-label="Illustration of a local Kaduna shop"
    >
      <defs>
        <linearGradient id="store-awning" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f2d64d" />
          <stop offset="1" stopColor="#e8bd2f" />
        </linearGradient>
      </defs>
      <circle cx="224" cy="146" r="128" className={styles.illustrationHalo} />
      <path
        d="M45 263c73-15 123-12 180-2 55 10 108 9 170-7"
        className={styles.illustrationGround}
      />
      <path
        d="M104 246V126h231v120M88 126h263l-18-49H107z"
        className={styles.illustrationWall}
      />
      <path
        d="M91 126h258l-12 31H103z"
        fill="url(#store-awning)"
        stroke="#244f3b"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="M112 126l8 31m40-31 3 31m42-31v31m42-31-3 31m43-31-8 31m44-31-12 31"
        className={styles.illustrationAwningSeam}
      />
      <path d="M133 157v89m174-89v89" className={styles.illustrationWall} />
      <path
        d="M145 177h66v69h-66zM228 177h65v69h-65z"
        className={styles.illustrationWindow}
      />
      <path
        d="M178 177v69m-33-35h66m50-35v69m-33-35h65"
        className={styles.illustrationWindowDetail}
      />
      <path d="M215 194h-18v52h36v-52z" className={styles.illustrationDoor} />
      <circle cx="225" cy="222" r="2.8" fill="#c69e2d" />
      <path d="M168 78h134M181 66h108" className={styles.illustrationSign} />
      <path d="M193 57h84l11 9H182z" className={styles.illustrationSign} />
      <text
        x="235"
        y="75"
        textAnchor="middle"
        className={styles.illustrationSignText}
      >
        KADUNA
      </text>
      <path
        d="M66 242c-1-26 10-43 30-49 7 24-3 42-30 49Zm4-4c10-14 18-24 28-33m272 36c0-24 12-39 31-44 5 22-5 39-31 44Zm5-3c9-13 17-21 27-29"
        className={styles.illustrationPlant}
      />
      <path
        d="M75 244h30l-5 18H80zM368 245h30l-5 17h-20z"
        className={styles.illustrationPot}
      />
      <path
        d="M58 67v19m-9-10h18m302-32v17m-8-8h16"
        className={styles.illustrationSpark}
      />
      <circle cx="355" cy="102" r="4" className={styles.illustrationDot} />
    </svg>
  );
}

function StoreLocationAction({ shop, className }) {
  const coordinates = shop.location?.coordinates;
  if (!Array.isArray(coordinates) || coordinates.length !== 2) return null;
  const [longitude, latitude] = coordinates.map(Number);
  const valid =
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180;
  if (!valid) return null;

  const destination = `${latitude},${longitude}`;
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}&travelmode=driving`;

  return (
    <a
      className={className || styles.mobileLocationLink}
      href={directions}
      target="_blank"
      rel="noopener noreferrer"
    >
      <MapPin size={15} /> Shop location
    </a>
  );
}

function StoreLocationPreview({ shop, mode, onModeChange }) {
  const coordinates = shop.location?.coordinates;
  if (!Array.isArray(coordinates) || coordinates.length !== 2) return null;
  const [longitude, latitude] = coordinates.map(Number);
  const valid =
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180;
  if (!valid) return null;

  const destination = `${latitude},${longitude}`;
  const mapPreview = `https://www.google.com/maps?q=${encodeURIComponent(destination)}&z=15&output=embed`;
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}&travelmode=${mode}`;

  return (
    <div className={styles.storeMapPanel}>
      <div className={styles.storeMapHeading}>
        <span>
          <MapPin size={13} /> Shop location
        </span>
        <div className={styles.travelModes} aria-label="Choose travel mode">
          <button
            type="button"
            className={mode === "walking" ? styles.activeTravelMode : ""}
            onClick={() => onModeChange("walking")}
            aria-pressed={mode === "walking"}
            title="Walking directions"
          >
            <Footprints size={14} />
            <span>Walk</span>
          </button>
          <button
            type="button"
            className={mode === "driving" ? styles.activeTravelMode : ""}
            onClick={() => onModeChange("driving")}
            aria-pressed={mode === "driving"}
            title="Driving directions"
          >
            <Car size={14} />
            <span>Drive</span>
          </button>
        </div>
      </div>
      <a
        className={styles.storeMapPreview}
        href={directions}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Open ${shop.businessName} directions in Google Maps`}
      >
        <iframe
          title={`Map preview for ${shop.businessName}`}
          src={mapPreview}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          tabIndex={-1}
        />
        <span className={styles.mapPreviewHint}>
          Open map <ArrowUpRight size={13} />
        </span>
      </a>
      <a
        className={styles.directionsButton}
        href={directions}
        target="_blank"
        rel="noopener noreferrer"
      >
        <Navigation size={14} /> Get{" "}
        {mode === "walking" ? "walking" : "driving"} directions
      </a>
    </div>
  );
}

function StoreGalleryPreview({ shop, onOpen, onReviewSummary }) {
  const rootRef = useRef(null);
  const [images, setImages] = useState(
    Array.isArray(shop.gallery) ? shop.gallery.slice(0, 3) : [],
  );
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (loaded) return undefined;
    const root = rootRef.current;
    if (!root) return undefined;

    let cancelled = false;
    let requested = false;
    const loadGallery = async () => {
      if (requested) return;
      requested = true;
      try {
        const storeId = shop.storeId || shop._id;
        const response = await apiRequest(
          `marketplace-sellers/stores/${storeId}`,
        );
        const gallery = response.data?.store?.gallery;
        const reviewSummary = response.data?.reviews;
        const storeProducts = Array.isArray(response.data?.products)
          ? response.data.products
          : [];
        const productWithReviews =
          storeProducts.find(
            (product) => Number(product.reviewCount || 0) > 0,
          ) ||
          storeProducts[0] ||
          null;
        if (!cancelled) {
          if (Array.isArray(gallery)) setImages(gallery.slice(0, 3));
          onReviewSummary?.({
            total: Number(reviewSummary?.total ?? 0),
            averageRating: Number(reviewSummary?.averageRating ?? 0),
            reviewProductId: productWithReviews?._id
              ? String(productWithReviews._id)
              : null,
            unavailable: false,
          });
          setLoaded(true);
        }
      } catch {
        if (!cancelled) {
          onReviewSummary?.({
            total: null,
            averageRating: 0,
            unavailable: true,
          });
          setLoaded(true);
        }
      }
    };

    if (typeof IntersectionObserver === "undefined") {
      loadGallery();
      return () => {
        cancelled = true;
      };
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          loadGallery();
        }
      },
      { rootMargin: "700px" },
    );
    observer.observe(root);
    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [loaded, shop.storeId, shop._id]);

  return (
    <div className={styles.storeGalleryPreview} ref={rootRef}>
      {images.length ? (
        images.map((image, index) => (
          <button
            className={styles.storeGalleryImage}
            type="button"
            key={image.publicId || image.url || index}
            onClick={() => onOpen(images, index)}
            aria-label={`View ${shop.businessName} gallery image ${index + 1}`}
          >
            <OptimizedImage
              src={image.url}
              alt={
                image.alt || `${shop.businessName} gallery image ${index + 1}`
              }
              fill
              sizes="(max-width: 640px) 30vw, (max-width: 1024px) 28vw, 140px"
              quality={90}
            />
          </button>
        ))
      ) : (
        <div className={styles.storeGalleryEmpty}>
          {loaded ? "No store photos uploaded yet" : "Loading store photos…"}
        </div>
      )}
    </div>
  );
}

function StoreGalleryViewer({
  gallery,
  activeIndex,
  onClose,
  onChange,
  storeName,
}) {
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowLeft")
        onChange((activeIndex - 1 + gallery.length) % gallery.length);
      if (event.key === "ArrowRight")
        onChange((activeIndex + 1) % gallery.length);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeIndex, gallery.length, onChange, onClose]);

  if (!gallery.length) return null;
  const current = gallery[activeIndex] || gallery[0];

  return (
    <div
      className={styles.storeGalleryViewer}
      role="dialog"
      aria-modal="true"
      aria-label={`${storeName} photo gallery`}
      onClick={onClose}
    >
      <div
        className={styles.storeGalleryViewerContent}
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          className={styles.storeGalleryClose}
          onClick={onClose}
          aria-label="Close gallery"
        >
          <X size={22} />
        </button>
        {gallery.length > 1 ? (
          <button
            type="button"
            className={`${styles.storeGalleryNav} ${styles.storeGalleryPrevious}`}
            onClick={() =>
              onChange((activeIndex - 1 + gallery.length) % gallery.length)
            }
            aria-label="Previous image"
          >
            <ChevronLeft size={25} />
          </button>
        ) : null}
        <div className={styles.storeGalleryMainImage}>
          <OptimizedImage
            src={current.url}
            alt={current.alt || `${storeName} gallery image ${activeIndex + 1}`}
            fill
            sizes="90vw"
            quality={95}
          />
        </div>
        {gallery.length > 1 ? (
          <button
            type="button"
            className={`${styles.storeGalleryNav} ${styles.storeGalleryNext}`}
            onClick={() => onChange((activeIndex + 1) % gallery.length)}
            aria-label="Next image"
          >
            <ChevronRight size={25} />
          </button>
        ) : null}
        <div className={styles.storeGalleryCounter}>
          {activeIndex + 1} / {gallery.length}
        </div>
      </div>
    </div>
  );
}

export default function MarketplaceStoresClient({
  initialStores = [],
  initialAdvertisements = [],
  initialStoresLoaded = false,
  initialAdvertisementsLoaded = false,
  initialActiveDirectoryAdvert = 0,
}) {
  const [stores, setStores] = useState(
    Array.isArray(initialStores) ? initialStores : [],
  );
  const storesRef = useRef(Array.isArray(initialStores) ? initialStores : []);
  storesRef.current = stores;
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [loading, setLoading] = useState(!initialStoresLoaded);
  const [error, setError] = useState("");
  const [travelModes, setTravelModes] = useState({});
  const [storeReviewSummaries, setStoreReviewSummaries] = useState({});
  const [activeStoreGallery, setActiveStoreGallery] = useState(null);
  const [directoryAdvertisements, setDirectoryAdvertisements] = useState(
    Array.isArray(initialAdvertisements) ? initialAdvertisements : [],
  );
  const [isDirectoryAdvertDataLoaded, setIsDirectoryAdvertDataLoaded] =
    useState(Boolean(initialAdvertisementsLoaded));
  const [activeDirectoryAdvert, setActiveDirectoryAdvert] = useState(
    Number.isInteger(initialActiveDirectoryAdvert) &&
      initialActiveDirectoryAdvert >= 0
      ? initialActiveDirectoryAdvert
      : 0,
  );
  const [isDirectoryAdvertStateRestored] = useState(true);
  const hasMountedStoreQuery = useRef(false);
  const [isDirectoryAdvertPaused, setIsDirectoryAdvertPaused] = useState(false);
  const [isDirectoryAdvertHovered, setIsDirectoryAdvertHovered] =
    useState(false);
  const directoryTouchStartX = useRef(null);
  const directorySlideCount = directoryAdvertisements.length + 1;

  const loadStores = useCallback(
    async ({ quiet = false } = {}) => {
      if (!quiet) setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams();
        if (search.trim()) params.set("search", search.trim());
        if (category) params.set("category", category);
        const suffix = params.toString();
        const response = await apiRequest(
          `marketplace-sellers${suffix ? `?${suffix}` : ""}`,
        );
        setStores(response.data?.stores || []);
      } catch (requestError) {
        // Keep server-rendered cards visible if a background refresh fails.
        if (!storesRef.current.length) {
          setError(
            requestError.message || "We couldn't load local stores right now.",
          );
          setStores([]);
        }
      } finally {
        setLoading(false);
      }
    },
    [search, category],
  );

  useEffect(() => {
    if (!hasMountedStoreQuery.current) {
      hasMountedStoreQuery.current = true;
      if (initialStoresLoaded) {
        // Server-rendered store cards are already present. Refresh quietly.
        const timer = window.setTimeout(() => loadStores({ quiet: true }), 250);
        return () => window.clearTimeout(timer);
      }
    }

    const timer = window.setTimeout(() => loadStores(), 250);
    return () => window.clearTimeout(timer);
  }, [loadStores, initialStoresLoaded]);

  useEffect(() => {
    let cancelled = false;
    apiRequest("marketplace-advertisements?placement=store_directory")
      .then((response) => {
        if (!cancelled) {
          setDirectoryAdvertisements(response.data?.advertisements || []);
          setIsDirectoryAdvertDataLoaded(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          if (!directoryAdvertisements.length) {
            setDirectoryAdvertisements([]);
          }
          setIsDirectoryAdvertDataLoaded(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const directoryTimerDeadline = useRef(0);

  // Persist the selected directory slide in a cookie so the server can render
  // the same slide on refresh, before client hydration.
  useEffect(() => {
    try {
      const value = String(activeDirectoryAdvert);
      document.cookie = `kaduna-marketplace-stores-advert-slide-v1=${value}; Path=/marketplace/stores; Max-Age=2592000; SameSite=Lax`;
      window.localStorage.setItem(
        "kaduna-marketplace-stores-advert-slide-v1",
        value,
      );
    } catch {}
  }, [activeDirectoryAdvert]);

  // Initialize the autoplay deadline after hydration, not during prerender.
  useEffect(() => {
    directoryTimerDeadline.current = Date.now() + 5000;
  }, []);

  useEffect(() => {
    if (!isDirectoryAdvertStateRestored) return undefined;
    if (
      isDirectoryAdvertPaused ||
      isDirectoryAdvertHovered ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      // Resume with a fresh 5-second viewing period after pause/hover.
      directoryTimerDeadline.current = Date.now() + 5000;
      return undefined;
    }
    if (directorySlideCount < 2) return undefined;

    // Start counting from route entry, even while advertisements are loading.
    const remaining = Math.max(0, directoryTimerDeadline.current - Date.now());
    const timer = window.setTimeout(() => {
      if (document.hidden) {
        directoryTimerDeadline.current = Date.now() + 5000;
        return;
      }
      directoryTimerDeadline.current = Date.now() + 5000;
      setActiveDirectoryAdvert((index) => (index + 1) % directorySlideCount);
    }, remaining);
    return () => window.clearTimeout(timer);
  }, [
    directorySlideCount,
    activeDirectoryAdvert,
    isDirectoryAdvertPaused,
    isDirectoryAdvertHovered,
    isDirectoryAdvertStateRestored,
  ]);

  useEffect(() => {
    if (!isDirectoryAdvertDataLoaded) return;
    if (activeDirectoryAdvert >= directorySlideCount) {
      setActiveDirectoryAdvert(0);
      return;
    }
    const advert =
      activeDirectoryAdvert > 0
        ? directoryAdvertisements[activeDirectoryAdvert - 1]
        : null;
    if (advert?._id) {
      apiRequest(`marketplace-advertisements/${advert._id}/track`, {
        method: "POST",
        body: { event: "impression" },
      }).catch(() => {});
    }
  }, [
    activeDirectoryAdvert,
    directoryAdvertisements,
    directorySlideCount,
    isDirectoryAdvertStateRestored,
    isDirectoryAdvertDataLoaded,
  ]);

  return (
    <>
      <MarketplaceRevealController />
      <main
        className={styles.page}
        data-marketplace-reveal-root
        style={{ position: "relative" }}
      >
        <div
          className={styles.backNavigation}
          style={{
            position: "absolute",
            top: 9,
            left: "50%",
            transform: "translateX(-50%)",
            width: "min(1240px, calc(100% - 44px))",
            zIndex: 3,
            pointerEvents: "none",
          }}
        >
          <Link
            href="/marketplace"
            className={styles.backLink}
            aria-label="Back to Marketplace"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              color: "#a6b3a8",
              fontSize: 13,
              fontWeight: 750,
              lineHeight: 1.4,
              textDecoration: "none",
              pointerEvents: "auto",
              transition: "gap 0.2s ease, color 0.2s ease",
            }}
          >
            <ChevronLeft size={16} strokeWidth={2} />
            Back to Marketplace
          </Link>
          <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
            <Link href="/marketplace" aria-label="Marketplace home">
              <Home size={15} strokeWidth={2.2} />
            </Link>
            <span aria-hidden="true">›</span>
            <Link href="/marketplace">Marketplace</Link>
            <span aria-hidden="true">›</span>
            <span aria-current="page">Stores</span>
          </nav>
        </div>
        <section className={styles.hero} data-reveal>
          <div className={styles.heroCopy}>
            <div className={styles.heroStorefrontArt}>
              <StorefrontIllustration />
            </div>
            <span className={styles.kicker}>MADE FOR KADUNA</span>
            <h1>
              Discover local{" "}
              <span className={styles.titleAccent}>
                stores
                <svg viewBox="0 0 250 20" aria-hidden="true" focusable="false">
                  <path d="M5 12C58 2 91 17 139 10s74-7 106 0" />
                </svg>
              </span>
              .
            </h1>
            <p>
              Meet the approved Kaduna businesses behind the products you love.
            </p>
            <div className={styles.heroNote}>
              <span /> Local businesses. Right here in Kaduna.
            </div>
          </div>
          <div className={styles.heroArtwork}>
            <div
              className={styles.directoryCarousel}
              aria-label="Store Directory features and advertisements"
              aria-roledescription="carousel"
              onMouseEnter={() => setIsDirectoryAdvertHovered(true)}
              onMouseLeave={() => setIsDirectoryAdvertHovered(false)}
              onFocusCapture={() => setIsDirectoryAdvertHovered(true)}
              onBlurCapture={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) {
                  setIsDirectoryAdvertHovered(false);
                }
              }}
              onTouchStart={(event) => {
                directoryTouchStartX.current =
                  event.touches[0]?.clientX ?? null;
              }}
              onTouchEnd={(event) => {
                if (directoryTouchStartX.current === null) return;
                const delta =
                  (event.changedTouches[0]?.clientX ??
                    directoryTouchStartX.current) -
                  directoryTouchStartX.current;
                if (Math.abs(delta) > 45 && directorySlideCount > 1) {
                  setActiveDirectoryAdvert((index) =>
                    delta < 0
                      ? (index + 1) % directorySlideCount
                      : (index - 1 + directorySlideCount) % directorySlideCount,
                  );
                }
                directoryTouchStartX.current = null;
              }}
            >
              <a
                href="/marketplace/advertise"
                className={`${styles.directorySlide} ${styles.directoryIntroSlide} ${
                  activeDirectoryAdvert === 0 ? styles.directorySlideActive : ""
                }`}
                aria-hidden={activeDirectoryAdvert !== 0}
                tabIndex={activeDirectoryAdvert === 0 ? 0 : -1}
                style={{
                  "--directory-slide-offset": `${-activeDirectoryAdvert * 100}%`,
                }}
              >
                <span className={styles.directoryIntroCopy}>
                  <span className={styles.directoryIntroIcon}>
                    <Megaphone size={19} />
                  </span>
                  <small>GROW YOUR BUSINESS IN KADUNA</small>
                  <strong>
                    Put your shop in{" "}
                    <span className={styles.directoryIntroTitleBreak}>
                      the <em>spotlight.</em>
                    </span>
                  </strong>
                  <span>
                    Reach people already exploring local products and
                    businesses.
                  </span>
                  <b>
                    Explore advertising <ArrowUpRight size={15} />
                  </b>
                </span>
                <span className={styles.directoryIntroArt}>
                  <StorefrontIllustration />
                  <small>MADE FOR KADUNA BUSINESSES</small>
                </span>
              </a>

              {directoryAdvertisements.map((advert, index) => {
                const slideIndex = index + 1;
                const advertImages = advert.images?.length
                  ? advert.images.slice(0, 3)
                  : advert.image?.url
                    ? [advert.image]
                    : [];
                const isActive = slideIndex === activeDirectoryAdvert;
                // Public event information is optional and separate from campaign scheduling.
                // Keep legacy single-event dates readable while supporting the newer date range.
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
                    className={`${styles.directorySlide} ${styles.directoryAdvert} ${
                      hasEventDetails ? styles.directoryAdvertHasEvent : ""
                    } ${isActive ? styles.directorySlideActive : ""}`}
                    style={{
                      background: `linear-gradient(125deg, ${advert.palette?.background || "#1D3D2D"}, ${advert.palette?.secondary || "#31543D"})`,
                      color: advert.palette?.foreground || "#FFFFFF",
                      "--directory-slide-offset": `${(slideIndex - activeDirectoryAdvert) * 100}%`,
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
                    <span
                      className={styles.directoryAdvertCopy}
                      style={{
                        background: `linear-gradient(145deg, ${advert.palette?.background || "#243D32"}, ${advert.palette?.secondary || "#3D6650"})`,
                        color: advert.palette?.foreground || "#FFFFFF",
                      }}
                    >
                      <span className={styles.directorySponsored}>
                        SPONSORED
                      </span>
                      <small
                        style={{ color: advert.palette?.accent || "#E8C95A" }}
                      >
                        {advert.eyebrow || "FEATURED ON KADUNA EXPLORER"}
                      </small>
                      <div className={styles.directoryAdvertTextGroup}>
                        <strong
                          style={{
                            color: advert.palette?.foreground || "#FFFFFF",
                          }}
                        >
                          {advert.title}
                        </strong>
                        {advert.description ? (
                          <span
                            style={{
                              color: advert.palette?.foreground || "#FFFFFF",
                            }}
                          >
                            {advert.description}
                          </span>
                        ) : null}
                        {hasEventDetails ? (
                          <div
                            className={styles.directoryAdvertEventMeta}
                            aria-label="Event details"
                            style={{
                              "--directory-event-accent":
                                advert.palette?.accent || "#E8C95A",
                            }}
                          >
                            {eventDateLabel ? (
                              <span
                                className={styles.directoryAdvertEventMetaItem}
                              >
                                <CalendarDays size={11} aria-hidden="true" />
                                <span>{eventDateLabel}</span>
                              </span>
                            ) : null}
                            {eventTimeLabel ? (
                              <span
                                className={styles.directoryAdvertEventMetaItem}
                              >
                                <Clock3 size={11} aria-hidden="true" />
                                <span>{eventTimeLabel}</span>
                              </span>
                            ) : null}
                            {eventVenue ? (
                              <span
                                className={styles.directoryAdvertEventMetaItem}
                              >
                                <MapPin size={11} aria-hidden="true" />
                                <span>{eventVenue}</span>
                              </span>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                      <b
                        style={{
                          color: advert.palette?.accentForeground || "#17251E",
                          background: advert.palette?.accent || "#E8C95A",
                          borderRadius: 999,
                          padding: "7px 11px",
                        }}
                      >
                        {advert.buttonText || "Discover more"}{" "}
                        <ArrowUpRight size={14} />
                      </b>
                    </span>
                    <span
                      className={styles.directoryAdvertImage}
                      data-count={advertImages.length || 1}
                    >
                      {advertImages.map((image, imageIndex) => (
                        <span
                          className={styles.directoryAdvertImageItem}
                          data-count={advertImages.length}
                          data-index={imageIndex}
                          key={`${image.publicId || image.url}-${imageIndex}`}
                        >
                          <MarketplaceArtworkImage
                            src={image.url}
                            alt={image.alt || advert.title}
                            sizes="(max-width: 640px) 90vw, 42vw"
                            priority={
                              isActive ||
                              slideIndex === activeDirectoryAdvert + 1
                            }
                          />
                        </span>
                      ))}
                    </span>
                  </a>
                );
              })}

              {directorySlideCount > 1 ? (
                <div
                  className={styles.directoryAdvertControls}
                  aria-label="Store Directory carousel controls"
                >
                  <div className={styles.directoryAdvertDots}>
                    {Array.from({ length: directorySlideCount }).map(
                      (_, index) => (
                        <button
                          key={index}
                          type="button"
                          className={
                            index === activeDirectoryAdvert
                              ? styles.directoryAdvertDotActive
                              : ""
                          }
                          aria-label={`Show slide ${index + 1}`}
                          aria-current={
                            index === activeDirectoryAdvert ? "true" : undefined
                          }
                          onClick={() => setActiveDirectoryAdvert(index)}
                        />
                      ),
                    )}
                  </div>
                  <div className={styles.directoryAdvertActions}>
                    <button
                      type="button"
                      aria-label="Previous slide"
                      onClick={() =>
                        setActiveDirectoryAdvert(
                          (index) =>
                            (index - 1 + directorySlideCount) %
                            directorySlideCount,
                        )
                      }
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <button
                      type="button"
                      aria-label="Next slide"
                      onClick={() =>
                        setActiveDirectoryAdvert(
                          (index) => (index + 1) % directorySlideCount,
                        )
                      }
                    >
                      <ChevronRight size={16} />
                    </button>
                    <button
                      type="button"
                      aria-label={
                        isDirectoryAdvertPaused ? "Play slides" : "Pause slides"
                      }
                      aria-pressed={isDirectoryAdvertPaused}
                      onClick={() =>
                        setIsDirectoryAdvertPaused((paused) => !paused)
                      }
                    >
                      {isDirectoryAdvertPaused ? (
                        <Play size={14} />
                      ) : (
                        <Pause size={14} />
                      )}
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </section>

        <section
          className={styles.content}
          data-reveal
          aria-label="Approved Kaduna stores"
        >
          <div className={styles.sectionHead}>
            <div>
              <span className={styles.kicker}>THE LOCAL DIRECTORY</span>
              <h2>Stores across Kaduna</h2>
            </div>
            <span className={styles.count}>
              {loading
                ? "Loading…"
                : `${stores.length} ${stores.length === 1 ? "store" : "stores"}`}
            </span>
          </div>
          <div
            className={styles.filters}
            aria-label="Filter stores by category"
          >
            <button
              className={!category ? styles.selectedFilter : ""}
              onClick={() => setCategory("")}
              type="button"
            >
              All stores
            </button>
            {CATEGORIES.map((item) => (
              <button
                key={item}
                className={category === item ? styles.selectedFilter : ""}
                onClick={() => setCategory(item)}
                type="button"
              >
                {item}
              </button>
            ))}
          </div>

          {error ? (
            <div className={styles.empty}>
              <p>{error}</p>
              <button onClick={loadStores} type="button">
                <RefreshCw size={15} /> Try again
              </button>
            </div>
          ) : loading ? (
            <div className={styles.loading}>
              Finding approved Kaduna businesses…
            </div>
          ) : stores.length ? (
            <div className={styles.grid}>
              {stores.map((shop, index) => {
                const storeKey = String(shop.storeId || shop._id);
                const fetchedReviewSummary = storeReviewSummaries[storeKey];
                const hasDirectoryReviewSummary =
                  shop.reviewCount != null ||
                  shop.totalReviews != null ||
                  shop.reviewsCount != null ||
                  shop.reviewStats?.totalReviews != null;
                const reviewCount = fetchedReviewSummary
                  ? fetchedReviewSummary.total
                  : hasDirectoryReviewSummary
                    ? Number(
                        shop.reviewCount ??
                          shop.totalReviews ??
                          shop.reviewsCount ??
                          shop.reviewStats?.totalReviews ??
                          0,
                      )
                    : null;
                const averageRating = fetchedReviewSummary
                  ? Number(fetchedReviewSummary.averageRating || 0)
                  : Number(
                      shop.averageRating ??
                        shop.ratingAverage ??
                        shop.reviewStats?.averageRating ??
                        shop.rating?.average ??
                        0,
                    );
                return (
                  <article
                    className={`${styles.card} ${shop.subscriptionStatus === "expired" ? styles.subscriptionExpired : ""}`}
                    data-reveal
                    style={{ "--reveal-delay": `${(index % 3) * 90}ms` }}
                    key={shop.storeId || shop._id}
                  >
                    {shop.subscriptionStatus === "expired" ? (
                      <div
                        className={styles.subscriptionUnavailable}
                        aria-label="Seller subscription expired; temporarily unavailable"
                      >
                        <span>TEMPORARILY UNAVAILABLE</span>
                      </div>
                    ) : null}
                    <div className={styles.cardIdentity}>
                      <div className={styles.cardTop}>
                        <span className={styles.storeMark}>
                          {shop.logo?.url ? (
                            <OptimizedImage
                              src={shop.logo.url}
                              alt={`${shop.businessName} logo`}
                              width={54}
                              height={54}
                              quality={90}
                              priority={index < 6}
                            />
                          ) : (
                            <OptimizedImage
                              src="/assets/brand/k-logo.png"
                              alt="Kaduna Explorer logo"
                              width={54}
                              height={54}
                              sizes="54px"
                              quality={80}
                            />
                          )}
                        </span>
                        <span className={styles.approved}>
                          {shop.isVerifiedSeller
                            ? "✓ Verified business"
                            : "Local business"}
                        </span>
                      </div>
                      <div className={styles.cardDetails}>
                        <span className={styles.category}>{shop.category}</span>
                        <h3>
                          <Link
                            href={`/marketplace/stores/${shop.storeId || shop._id}`}
                          >
                            {shop.businessName}
                          </Link>
                        </h3>
                        <p>{shop.businessDescription}</p>
                        <div className={styles.location}>
                          <MapPin size={15} /> {shop.city}
                          {shop.lga ? `, ${shop.lga}` : ""}, Kaduna
                        </div>
                      </div>
                    </div>
                    <div className={styles.storeMeta}>
                      <Link
                        href={`/marketplace/stores/${shop.storeId || shop._id}`}
                        className={styles.desktopViewLink}
                      >
                        <Store size={14} /> View Store
                      </Link>
                      <span className={styles.mobileApproved}>
                        {shop.isVerifiedSeller ? (
                          <>
                            <span className={styles.mobileApprovedCheck}>
                              <CheckCircle2 size={15} strokeWidth={2.8} />
                            </span>
                            <span>Verified Store</span>
                          </>
                        ) : (
                          <span>Local Store</span>
                        )}
                      </span>
                      <span
                        className={styles.storeMetaDivider}
                        aria-hidden="true"
                      />
                      <Link
                        href={`/marketplace/stores/${storeKey}#shop`}
                        className={styles.storeProductCount}
                        aria-label={`View ${shop.productCount || 0} products at ${shop.businessName}`}
                      >
                        <Store size={14} />
                        {shop.productCount || 0}{" "}
                        {shop.productCount === 1 ? "product" : "products"}
                      </Link>
                      <span
                        className={styles.storeMetaDivider}
                        aria-hidden="true"
                      />
                      <Link
                        href={
                          fetchedReviewSummary?.reviewProductId
                            ? `/marketplace/products/${fetchedReviewSummary.reviewProductId}#reviews`
                            : `/marketplace/stores/${storeKey}#reviews`
                        }
                        className={styles.storeReviewMeta}
                        aria-label={`View ${reviewCount == null ? "review" : reviewCount} reviews for ${shop.businessName}`}
                        onClick={async (event) => {
                          if (fetchedReviewSummary?.reviewProductId) return;
                          event.preventDefault();
                          try {
                            const response = await apiRequest(
                              `marketplace-sellers/stores/${storeKey}?page=1&limit=24`,
                            );
                            const storeProducts = Array.isArray(
                              response.data?.products,
                            )
                              ? response.data.products
                              : [];
                            const productWithReviews =
                              storeProducts.find(
                                (product) =>
                                  Number(product.reviewCount || 0) > 0,
                              ) || storeProducts[0];
                            if (productWithReviews?._id) {
                              window.location.assign(
                                `/marketplace/products/${productWithReviews._id}#reviews`,
                              );
                            } else {
                              window.location.assign(
                                `/marketplace/stores/${storeKey}#reviews`,
                              );
                            }
                          } catch {
                            window.location.assign(
                              `/marketplace/stores/${storeKey}#reviews`,
                            );
                          }
                        }}
                      >
                        <Star size={12} fill="currentColor" />
                        {fetchedReviewSummary?.unavailable
                          ? "Reviews unavailable"
                          : reviewCount == null
                            ? "Loading reviews…"
                            : reviewCount > 0
                              ? `${Number.isFinite(averageRating) && averageRating > 0 ? `${averageRating.toFixed(1)} · ` : ""}${reviewCount} ${reviewCount === 1 ? "review" : "reviews"}`
                              : "No reviews yet"}
                      </Link>
                    </div>
                    <div className={styles.storeProductPreview}>
                      <StoreGalleryPreview
                        shop={shop}
                        onReviewSummary={(summary) =>
                          setStoreReviewSummaries((current) => ({
                            ...current,
                            [storeKey]: summary,
                          }))
                        }
                        onOpen={(gallery, imageIndex) =>
                          setActiveStoreGallery({
                            storeName: shop.businessName,
                            gallery,
                            activeIndex: imageIndex,
                          })
                        }
                      />
                    </div>
                    <div className={styles.desktopGallerySection}>
                      <StoreLocationAction
                        shop={shop}
                        className={styles.desktopGalleryLocationLink}
                      />
                      <StoreGalleryPreview
                        shop={shop}
                        onReviewSummary={(summary) =>
                          setStoreReviewSummaries((current) => ({
                            ...current,
                            [storeKey]: summary,
                          }))
                        }
                        onOpen={(gallery, imageIndex) =>
                          setActiveStoreGallery({
                            storeName: shop.businessName,
                            gallery,
                            activeIndex: imageIndex,
                          })
                        }
                      />
                    </div>
                    <div className={styles.storeActions}>
                      <StoreLocationAction shop={shop} />
                      <Link
                        href={`/marketplace/stores/${shop.storeId || shop._id}`}
                        className={styles.viewLink}
                      >
                        <Store size={15} /> View Store
                      </Link>
                    </div>
                    <StoreLocationPreview
                      shop={shop}
                      mode={travelModes[shop._id] || "driving"}
                      onModeChange={(mode) =>
                        setTravelModes((current) => ({
                          ...current,
                          [shop._id]: mode,
                        }))
                      }
                    />
                  </article>
                );
              })}
            </div>
          ) : (
            <div className={styles.empty}>
              <span className={styles.emptyIcon}>
                <Store size={25} />
              </span>
              <h3>No approved stores found</h3>
              <p>
                {search || category
                  ? "Try another search or category."
                  : "Approved Kaduna businesses will appear here as applications are reviewed."}
              </p>
              {(search || category) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setCategory("");
                  }}
                >
                  Clear filters
                </button>
              )}
            </div>
          )}
        </section>
      </main>
      {activeStoreGallery ? (
        <StoreGalleryViewer
          gallery={activeStoreGallery.gallery}
          activeIndex={activeStoreGallery.activeIndex}
          storeName={activeStoreGallery.storeName}
          onClose={() => setActiveStoreGallery(null)}
          onChange={(nextIndex) =>
            setActiveStoreGallery((current) =>
              current ? { ...current, activeIndex: nextIndex } : current,
            )
          }
        />
      ) : null}
    </>
  );
}
