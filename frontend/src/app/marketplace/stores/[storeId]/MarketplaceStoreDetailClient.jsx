"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpRight,
  BadgeCheck,
  Clock3,
  MapPin,
  Navigation,
  Phone,
  Store,
  Star,
  Footprints,
  Car,
  X,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { apiRequest } from "@/lib/api";
import OptimizedImage from "@/components/OptimizedImage";
import MarketplaceRevealController from "@/components/marketplace/MarketplaceRevealController";
import MarketplaceProductEngagement from "@/components/marketplace/MarketplaceProductEngagement";
import MarketplaceReportDialog from "@/components/marketplace/MarketplaceReportDialog";
import MarketplaceSafetyNotice from "@/components/marketplace/MarketplaceSafetyNotice";
import { useAuth } from "@/components/AuthProvider";
import styles from "./storefront.module.css";

const money = (value) => `₦${Number(value || 0).toLocaleString("en-NG")}`;

function SocialPlatformLogo({ platform }) {
  const name = String(platform || "").toLowerCase();
  const common = {
    viewBox: "0 0 24 24",
    "aria-hidden": true,
    focusable: "false",
  };

  if (name === "instagram")
    return (
      <svg {...common}>
        <rect
          x="3.2"
          y="3.2"
          width="17.6"
          height="17.6"
          rx="5.2"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        />
        <circle
          cx="12"
          cy="12"
          r="4.1"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        />
        <circle cx="17.7" cy="6.6" r="1.25" fill="currentColor" />
      </svg>
    );
  if (name === "facebook")
    return (
      <svg {...common}>
        <path
          fill="currentColor"
          d="M13.7 21v-8h2.7l.4-3.1h-3.1v-2c0-.9.3-1.5 1.6-1.5H17V3.6c-.7-.1-1.5-.2-2.5-.2-2.5 0-4.2 1.5-4.2 4.3v2.2H7.5V13h2.8v8h3.4Z"
        />
      </svg>
    );
  if (name === "tiktok")
    return (
      <svg {...common}>
        <path
          fill="currentColor"
          d="M14.1 3h3.1c.2 1.8 1.2 3.2 3.1 3.8v3.1a8.2 8.2 0 0 1-3.1-1v6.4a5.8 5.8 0 1 1-5.8-5.8c.4 0 .8 0 1.2.1v3.2a2.7 2.7 0 1 0 1.5 2.5V3Z"
        />
      </svg>
    );
  if (name === "youtube")
    return (
      <svg {...common}>
        <path
          fill="currentColor"
          d="M23 7.1a3 3 0 0 0-2.1-2.2C19 4.4 12 4.4 12 4.4s-7 0-8.9.5A3 3 0 0 0 1 7.1 31 31 0 0 0 .5 12a31 31 0 0 0 .5 4.9 3 3 0 0 0 2.1 2.2c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.2 31 31 0 0 0 .5-4.9 31 31 0 0 0-.5-4.9ZM9.7 15.7V8.3l6.2 3.7-6.2 3.7Z"
        />
      </svg>
    );
  if (name === "linkedin")
    return (
      <svg {...common}>
        <path
          fill="currentColor"
          d="M5.2 8.4a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM3.5 10h3.4v10.5H3.5V10Zm5.5 0h3.2v1.4h.1a3.5 3.5 0 0 1 3.2-1.7c3.4 0 4 2.2 4 5v5.8h-3.4v-5.1c0-1.2 0-2.8-1.7-2.8s-2 1.3-2 2.7v5.2H9V10Z"
        />
      </svg>
    );
  if (name === "x" || name === "twitter")
    return (
      <svg {...common}>
        <path
          fill="currentColor"
          d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3L12 14.9 5.8 22H2.6l7.3-8.4L1.8 2h6.5l4.5 6.7L18.9 2Zm-1.1 17.9h1.7L7.3 4H5.5l12.3 15.9Z"
        />
      </svg>
    );
  return <ArrowUpRight size={20} aria-hidden="true" />;
}

function socialPlatformClass(platform) {
  const name = String(platform || "").toLowerCase();
  return (
    {
      instagram: "instagram",
      facebook: "facebook",
      tiktok: "tiktok",
      youtube: "youtube",
      x: "x",
      twitter: "x",
      linkedin: "linkedin",
    }[name] || "default"
  );
}

function MarketplaceStorefrontContent() {
  const { storeId } = useParams();
  const router = useRouter();
  const { authStatus } = useAuth();
  const [reportOpen, setReportOpen] = useState(false);
  const [store, setStore] = useState(null);
  const [products, setProducts] = useState([]);
  const [reviews, setReviews] = useState(null);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 24,
    total: 0,
    pages: 1,
  });
  const [totalProducts, setTotalProducts] = useState(0);
  const [tab, setTab] = useState("shop");
  const [contactOpen, setContactOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [productsLoading, setProductsLoading] = useState(false);
  const [productsError, setProductsError] = useState("");
  const [loadMoreError, setLoadMoreError] = useState("");
  const [error, setError] = useState("");
  const [travelMode, setTravelMode] = useState("driving");
  const [viewerIndex, setViewerIndex] = useState(-1);
  const touchStartX = useRef(null);
  const loadedStoreIdRef = useRef(null);
  const activeSearchRef = useRef(debouncedSearch);
  activeSearchRef.current = debouncedSearch;

  useEffect(() => {
    const requestedTab = String(window.location.hash || "")
      .replace(/^#/, "")
      .toLowerCase();
    if (["shop", "about", "contact", "reviews"].includes(requestedTab)) {
      if (requestedTab === "contact") {
        setTab("contact");
        setContactOpen(true);
      } else {
        setTab(requestedTab);
      }
    }
  }, [storeId]);

  useEffect(() => {
    if (!contactOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setContactOpen(false);
        setTab("shop");
      }
    };
    window.addEventListener("keydown", handleEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleEscape);
    };
  }, [contactOpen]);

  useEffect(() => {
    const timer = window.setTimeout(
      () => setDebouncedSearch(search.trim()),
      280,
    );
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (!storeId) return;
    let cancelled = false;
    const isInitialLoad = loadedStoreIdRef.current !== String(storeId);
    if (isInitialLoad) setLoading(true);
    else setProductsLoading(true);
    setProductsError("");
    setLoadMoreError("");
    const params = new URLSearchParams({ page: "1", limit: "24" });
    if (debouncedSearch) params.set("q", debouncedSearch);
    apiRequest(`marketplace-sellers/stores/${storeId}?${params.toString()}`)
      .then((response) => {
        if (cancelled) return;
        setStore(response?.data?.store || null);
        loadedStoreIdRef.current = String(storeId);
        setProducts(response?.data?.products || []);
        setReviews(response?.data?.reviews || null);
        setPagination(
          response?.data?.pagination || {
            page: 1,
            limit: 24,
            total: 0,
            pages: 1,
          },
        );
        setTotalProducts(Number(response?.data?.totalProducts || 0));
      })
      .catch((requestError) => {
        if (!cancelled) {
          const message =
            requestError.message || "This storefront could not be loaded.";
          if (isInitialLoad) setError(message);
          else setProductsError(message);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
          setProductsLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [storeId, debouncedSearch]);

  const loadMoreProducts = async () => {
    if (loadingMore || pagination.page >= pagination.pages) return;
    const nextPage = pagination.page + 1;
    const requestedSearch = debouncedSearch;
    setLoadingMore(true);
    setLoadMoreError("");
    const params = new URLSearchParams({
      page: String(nextPage),
      limit: String(pagination.limit || 24),
    });
    if (debouncedSearch) params.set("q", debouncedSearch);
    try {
      const response = await apiRequest(
        `marketplace-sellers/stores/${storeId}?${params.toString()}`,
      );
      if (activeSearchRef.current !== requestedSearch) return;
      const nextProducts = response?.data?.products || [];
      setProducts((current) => {
        const existing = new Set(current.map((product) => String(product._id)));
        return [
          ...current,
          ...nextProducts.filter(
            (product) => !existing.has(String(product._id)),
          ),
        ];
      });
      setPagination(
        response?.data?.pagination || { ...pagination, page: nextPage },
      );
    } catch (requestError) {
      setLoadMoreError(
        requestError.message || "More products could not be loaded.",
      );
    } finally {
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    if (viewerIndex < 0) return;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setViewerIndex(-1);
      if (event.key === "ArrowLeft")
        setViewerIndex((i) => (i - 1 + gallery.length) % gallery.length);
      if (event.key === "ArrowRight")
        setViewerIndex((i) => (i + 1) % gallery.length);
    };
    window.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [viewerIndex]);

  const gallery = useMemo(
    () => (store?.gallery || []).filter((image) => image?.url),
    [store],
  );
  const visibleProducts = products;

  const coordinates = store?.location?.coordinates;
  const hasCoordinates = Array.isArray(coordinates) && coordinates.length === 2;
  const destination = hasCoordinates
    ? `${Number(coordinates[1])},${Number(coordinates[0])}`
    : "";
  const directionsUrl = hasCoordinates
    ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}&travelmode=${travelMode}`
    : "";
  const mapUrl = hasCoordinates
    ? `https://www.google.com/maps?q=${encodeURIComponent(destination)}&z=15&output=embed`
    : "";

  if (loading)
    return (
      <main className={styles.page}>
        <div className={styles.loading}>Opening this Kaduna store…</div>
      </main>
    );
  if (error || !store)
    return (
      <main className={styles.page}>
        <div className={styles.errorState}>
          <Store size={30} />
          <h1>Storefront unavailable</h1>
          <p>
            {error ||
              "This store may have been removed or is temporarily unavailable."}
          </p>
          <Link href="/marketplace/stores">
            <ArrowLeft size={15} /> Back to stores
          </Link>
        </div>
      </main>
    );

  return (
    <>
      <MarketplaceRevealController />
      <main className={styles.page} data-marketplace-reveal-root>
        <div className={styles.shell}>
          <Link href="/marketplace/stores" className={styles.back}>
            <ArrowLeft size={15} /> All stores
          </Link>
          <header className={styles.hero} data-reveal>
            <div className={styles.banner}>
              {store.banner?.url ? (
                <OptimizedImage
                  src={store.banner.url}
                  alt={`${store.name} cover`}
                  fill
                  priority
                  quality={90}
                  sizes="100vw"
                />
              ) : (
                <div className={styles.bannerFallback}>
                  <span className={styles.bannerGlow} />
                  <OptimizedImage
                    className={styles.fallbackBrand}
                    src="/assets/brand/logo-horizontal.png"
                    alt="Kaduna Explorer"
                    width={260}
                    height={78}
                    sizes="260px"
                    quality={80}
                  />
                  <span className={styles.bannerEyebrow}>
                    LOCAL BUSINESS • KADUNA
                  </span>
                  <strong>
                    Good things happen
                    <br />
                    close to home.
                  </strong>
                  <svg viewBox="0 0 300 28" aria-hidden="true">
                    <path d="M4 18C58 3 92 27 148 14s93-6 148-8" />
                  </svg>
                </div>
              )}
            </div>
            <div className={styles.identity}>
              <div className={styles.logo}>
                {store.logo?.url ? (
                  <OptimizedImage
                    src={store.logo.url}
                    alt={`${store.name} logo`}
                    fill
                    quality={95}
                    sizes="110px"
                  />
                ) : (
                  <Store size={34} />
                )}
              </div>
              <div className={styles.identityCopy}>
                <div className={styles.badges}>
                  <span className={styles.category}>{store.category}</span>
                  {store.sellerVerified && (
                    <span className={styles.verified}>
                      <BadgeCheck size={14} aria-hidden="true" /> Verified
                      business
                    </span>
                  )}
                </div>
                <h1>{store.name}</h1>
                <p>
                  <MapPin size={15} /> {store.address}
                  {store.city ? `, ${store.city}` : ""}
                  {store.lga ? `, ${store.lga}` : ""}, Kaduna
                </p>
              </div>
            </div>
            <p className={styles.description}>{store.description}</p>
          </header>

          <nav className={styles.tabs} aria-label="Store sections">
            {[
              ["shop", "Shop"],
              ["contact", "Contact us"],
              ["about", "About"],
              ["reviews", "Reviews"],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={tab === value ? styles.activeTab : ""}
                onClick={() => {
                  if (value === "contact") {
                    setTab("contact");
                    setContactOpen(true);
                  } else {
                    setContactOpen(false);
                    setTab(value);
                  }
                }}
                aria-pressed={tab === value}
              >
                {label}
              </button>
            ))}
          </nav>

          {tab === "shop" && (
            <section className={styles.shopSection} data-reveal>
              <div className={styles.sectionHeading}>
                <div>
                  <span className={styles.eyebrow}>SHOP THIS STORE</span>
                  <h2>Available products</h2>
                </div>
                <span>{pagination.total || 0} listed</span>
              </div>
              <label className={styles.search}>
                <span className="sr-only">Search this store</span>
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder={`Search ${store.name} products…`}
                />
              </label>
              {visibleProducts.length ? (
                <div className={styles.productGrid}>
                  {visibleProducts.map((product, index) => {
                    const image =
                      product.images?.[product.coverImage || 0]?.url ||
                      product.images?.[0]?.url;
                    return (
                      <article
                        key={product._id}
                        className={styles.productCard}
                        data-reveal
                        style={{ "--reveal-delay": `${(index % 4) * 65}ms` }}
                      >
                        <Link
                          href={`/marketplace/products/${product._id}`}
                          className={styles.productLink}
                        >
                          <div className={styles.productImage}>
                            {image ? (
                              <OptimizedImage
                                src={image}
                                alt={product.name}
                                fill
                                sizes="(max-width: 640px) 50vw, 25vw"
                                quality={80}
                                priority={index < 4}
                              />
                            ) : (
                              <Store size={26} />
                            )}
                          </div>
                          <div className={styles.productCopy}>
                            <span>
                              {product.subcategory || product.category}
                            </span>
                            <div className={styles.productNamePrice}>
                              <h3>{product.name}</h3>
                              <strong>
                                {money(product.discountPrice ?? product.price)}
                              </strong>
                            </div>
                          </div>
                        </Link>
                        <MarketplaceProductEngagement
                          productId={product._id}
                          initialLikes={product.likeCount}
                          initialBookmarks={product.bookmarkCount}
                          initialShares={product.shareCount}
                          reviewCount={product.reviewCount || 0}
                          compact
                          onComment={() =>
                            window.location.assign(
                              `/marketplace/products/${product._id}#reviews`,
                            )
                          }
                        />
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className={styles.empty}>
                  <Store size={27} />
                  <h3>
                    {search
                      ? "No matching products"
                      : "This store is getting ready"}
                  </h3>
                  <p>
                    {search
                      ? "Try another product name or clear your search."
                      : "There are no published products here yet. Check back soon."}
                  </p>
                </div>
              )}
              {productsError ? (
                <p className={styles.loadMoreError} role="status">
                  {productsError}
                </p>
              ) : null}
              {productsLoading ? (
                <p className={styles.loadMoreStatus} role="status">
                  Updating products…
                </p>
              ) : null}
              {pagination.page < pagination.pages ? (
                <div className={styles.loadMoreWrap}>
                  {loadMoreError ? (
                    <p className={styles.loadMoreError} role="status">
                      {loadMoreError}
                    </p>
                  ) : null}
                  <button
                    type="button"
                    className={styles.loadMoreButton}
                    onClick={loadMoreProducts}
                    disabled={loadingMore}
                  >
                    {loadingMore ? "Loading products…" : "Load more products"}
                  </button>
                </div>
              ) : null}
            </section>
          )}

          {tab === "about" && (
            <section className={styles.aboutGrid} data-reveal>
              <article className={styles.aboutCard}>
                <span className={styles.eyebrow}>ABOUT THE BUSINESS</span>
                <h2>Get to know the store</h2>
                <p>{store.description}</p>
                <div className={styles.detailLine}>
                  <Store size={17} />
                  <span>{store.category}</span>
                </div>
                <div className={styles.detailLine}>
                  <MapPin size={17} />
                  <span>
                    {store.address}, {store.city}, Kaduna
                  </span>
                </div>
                {store.openingHours?.length > 0 && (
                  <div className={styles.hours}>
                    <h3>
                      <Clock3 size={16} /> Opening hours
                    </h3>
                    {store.openingHours.map((item) => (
                      <div key={item.day}>
                        <span>{item.day}</span>
                        <strong>
                          {item.isClosed
                            ? "Closed"
                            : `${item.open || "—"} – ${item.close || "—"}`}
                        </strong>
                      </div>
                    ))}
                  </div>
                )}
                <button
                  type="button"
                  className={styles.reportStore}
                  onClick={() => setReportOpen(true)}
                >
                  Report this store
                </button>
              </article>
              <article className={styles.locationCard}>
                <span className={styles.eyebrow}>VISIT IN PERSON</span>
                <h2>Find the physical shop</h2>
                {hasCoordinates ? (
                  <>
                    <div className={styles.map}>
                      <iframe
                        title={`${store.name} shop location`}
                        src={mapUrl}
                        loading="lazy"
                        referrerPolicy="no-referrer-when-downgrade"
                      />
                    </div>
                    <div className={styles.travelModes}>
                      <button
                        type="button"
                        className={
                          travelMode === "walking" ? styles.travelActive : ""
                        }
                        onClick={() => setTravelMode("walking")}
                      >
                        <Footprints size={15} /> Walk
                      </button>
                      <button
                        type="button"
                        className={
                          travelMode === "driving" ? styles.travelActive : ""
                        }
                        onClick={() => setTravelMode("driving")}
                      >
                        <Car size={15} /> Drive
                      </button>
                    </div>
                    <a
                      className={styles.directions}
                      href={directionsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Navigation size={15} /> Get directions{" "}
                      <ArrowUpRight size={14} />
                    </a>
                  </>
                ) : (
                  <p>
                    The shop location is being updated. Please check back for
                    directions.
                  </p>
                )}
              </article>
              <MarketplaceSafetyNotice />
            </section>
          )}

          {contactOpen && (
            <div
              className={styles.contactOverlay}
              role="presentation"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                  setContactOpen(false);
                  setTab("shop");
                }
              }}
            >
              <section
                className={styles.contactDialog}
                role="dialog"
                aria-modal="true"
                aria-labelledby="store-contact-title"
              >
                <button
                  type="button"
                  className={styles.contactClose}
                  onClick={() => {
                    setContactOpen(false);
                    setTab("shop");
                  }}
                  aria-label="Close contact options"
                >
                  <X size={19} />
                </button>
                <div className={styles.contactDialogHeading}>
                  <span className={styles.contactDialogIcon}>
                    <Phone size={21} />
                  </span>
                  <span className={styles.eyebrow}>GET IN TOUCH</span>
                  <h2 id="store-contact-title">
                    <span>Contact</span>
                    <strong>{store.name}</strong>
                  </h2>
                  <p>
                    Call the business or connect through its official social
                    profiles.
                  </p>
                </div>
                <div className={styles.contactMethods}>
                  {store.phoneNumber ? (
                    <a
                      className={`${styles.contactMethod} ${styles.phoneContactMethod}`}
                      href={`tel:${String(store.phoneNumber).replace(/[^+0-9]/g, "")}`}
                    >
                      <span className={styles.contactMethodIcon}>
                        <Phone size={20} />
                      </span>
                      <span className={styles.contactMethodCopy}>
                        <small>CALL THE BUSINESS</small>
                        <strong>{store.phoneNumber}</strong>
                      </span>
                      <span className={styles.contactAction}>
                        Call now <ArrowUpRight size={15} />
                      </span>
                    </a>
                  ) : null}
                  {(store.socialLinks || [])
                    .filter((link) => link?.url && link?.platform)
                    .map((link) => {
                      const label =
                        link.platform === "x"
                          ? "X"
                          : link.platform.charAt(0).toUpperCase() +
                            link.platform.slice(1);
                      return (
                        <a
                          key={link.platform}
                          className={styles.contactMethod}
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open ${label} profile in a new tab`}
                        >
                          <span
                            className={`${styles.contactMethodIcon} ${styles[`socialBrand_${socialPlatformClass(link.platform)}`]}`}
                          >
                            <SocialPlatformLogo platform={link.platform} />
                          </span>
                          <span className={styles.contactMethodCopy}>
                            <small>OFFICIAL SOCIAL PROFILE</small>
                            <strong>{label}</strong>
                          </span>
                          <span className={styles.contactAction}>
                            Visit <ArrowUpRight size={15} />
                          </span>
                        </a>
                      );
                    })}
                  {!store.phoneNumber &&
                  !(store.socialLinks || []).some((link) => link?.url) ? (
                    <div className={styles.noContacts}>
                      <Store size={25} />
                      <strong>Contact details not available yet</strong>
                      <span>
                        This business has not added public contact options.
                      </span>
                    </div>
                  ) : null}
                </div>
              </section>
            </div>
          )}

          {tab === "reviews" && (
            <section className={styles.reviewSection} data-reveal>
              <span className={styles.eyebrow}>CUSTOMER FEEDBACK</span>
              <h2>Product reviews from this store</h2>
              <div className={styles.reviewSummary}>
                <strong>
                  {reviews?.averageRating
                    ? reviews.averageRating.toFixed(1)
                    : "—"}
                </strong>
                <span>
                  <Star size={15} fill="currentColor" /> {reviews?.total || 0}{" "}
                  approved reviews across this store's products
                </span>
              </div>
              <div className={styles.ratingBars}>
                {[5, 4, 3, 2, 1].map((star) => {
                  const count = reviews?.ratingBreakdown?.[star] || 0;
                  const total = reviews?.total || 0;
                  return (
                    <div key={star}>
                      <span>{star} star</span>
                      <i>
                        <b
                          style={{
                            width: `${total ? (count / total) * 100 : 0}%`,
                          }}
                        />
                      </i>
                      <small>{count}</small>
                    </div>
                  );
                })}
              </div>
              <p className={styles.reviewNote}>
                Reviews are attached to individual products. Open a product to
                read its feedback and leave your own review.
              </p>
              <button
                type="button"
                className={styles.reviewProductsButton}
                onClick={() => setTab("shop")}
              >
                Browse products <ArrowUpRight size={15} />
              </button>
            </section>
          )}

          {gallery.length > 0 && (
            <section className={styles.gallerySection} data-reveal>
              <div className={styles.sectionHeading}>
                <div>
                  <span className={styles.eyebrow}>A CLOSER LOOK</span>
                  <h2>Store gallery</h2>
                </div>
                <span>{gallery.length} photos</span>
              </div>
              <div className={styles.galleryGrid}>
                {gallery.map((image, index) => (
                  <button
                    key={image.publicId || index}
                    type="button"
                    onClick={() => setViewerIndex(index)}
                    aria-label={`View store image ${index + 1}`}
                  >
                    <OptimizedImage
                      src={image.url}
                      alt={
                        image.alt || `${store.name} store photo ${index + 1}`
                      }
                      fill
                      sizes="(max-width: 640px) 50vw, 25vw"
                      quality={90}
                    />
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      </main>
      {reportOpen && (
        <MarketplaceReportDialog
          targetType="seller"
          targetId={store.sellerId}
          authStatus={authStatus}
          onClose={() => setReportOpen(false)}
          onSubmitted={() => setReportOpen(false)}
          onSignIn={() =>
            router.push(
              `/login?returnTo=${encodeURIComponent(`/marketplace/stores/${storeId}`)}`,
            )
          }
        />
      )}
      {viewerIndex >= 0 && gallery[viewerIndex] && (
        <div
          className={styles.viewer}
          role="dialog"
          aria-modal="true"
          aria-label="Store image gallery"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setViewerIndex(-1);
          }}
          onTouchStart={(event) => {
            touchStartX.current = event.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(event) => {
            if (touchStartX.current == null) return;
            const delta =
              (event.changedTouches[0]?.clientX ?? touchStartX.current) -
              touchStartX.current;
            if (Math.abs(delta) > 45)
              setViewerIndex(
                (index) =>
                  (index + (delta > 0 ? -1 : 1) + gallery.length) %
                  gallery.length,
              );
            touchStartX.current = null;
          }}
        >
          <button
            type="button"
            className={styles.viewerClose}
            onClick={() => setViewerIndex(-1)}
            aria-label="Close gallery"
          >
            <X size={22} />
          </button>
          {gallery.length > 1 && (
            <button
              type="button"
              className={styles.viewerArrow}
              onClick={() =>
                setViewerIndex((i) => (i - 1 + gallery.length) % gallery.length)
              }
              aria-label="Previous image"
            >
              <ChevronLeft size={25} />
            </button>
          )}
          <div className={styles.viewerImage}>
            <OptimizedImage
              src={gallery[viewerIndex].url}
              alt={gallery[viewerIndex].alt || store.name}
              fill
              priority
              quality={95}
              sizes="100vw"
            />
          </div>
          {gallery.length > 1 && (
            <button
              type="button"
              className={styles.viewerArrow}
              onClick={() => setViewerIndex((i) => (i + 1) % gallery.length)}
              aria-label="Next image"
            >
              <ChevronRight size={25} />
            </button>
          )}
          <span className={styles.viewerCount}>
            {viewerIndex + 1} of {gallery.length}
          </span>
        </div>
      )}
    </>
  );
}

export default function MarketplaceStorefrontPage() {
  return (
    <Suspense
      fallback={
        <main className={styles.page}>
          <div className={styles.loading}>Loading store…</div>
        </main>
      }
    >
      <MarketplaceStorefrontContent />
    </Suspense>
  );
}
