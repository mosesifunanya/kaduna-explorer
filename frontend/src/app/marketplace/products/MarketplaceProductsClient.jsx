"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Grid2X2,
  LayoutGrid,
  MapPin,
  Search,
  Star,
  Store,
  X,
} from "lucide-react";
import styles from "./products.module.css";
import { apiRequest } from "@/lib/api";
import OptimizedImage from "@/components/OptimizedImage";
import MarketplaceRevealController from "@/components/marketplace/MarketplaceRevealController";
import MarketplaceProductEngagement from "@/components/marketplace/MarketplaceProductEngagement";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

const MARKETPLACE_PRODUCTS_CACHE_PREFIX =
  "kaduna-marketplace-products-cache-v1";
const MARKETPLACE_PRODUCTS_CACHE_MAX_AGE = 24 * 60 * 60 * 1000;

function getMarketplaceProductsCacheKey(filters, sort) {
  const key = JSON.stringify({
    category: filters?.category || "",
    subcategory: filters?.subcategory || "",
    q: filters?.q || "",
    sort: sort || "newest",
    limit: 40,
  });
  return `${MARKETPLACE_PRODUCTS_CACHE_PREFIX}:${key}`;
}

function readMarketplaceProductsCache(filters, sort) {
  try {
    const key = getMarketplaceProductsCacheKey(filters, sort);
    const raw =
      window.localStorage.getItem(key) || window.sessionStorage.getItem(key);
    const cached = JSON.parse(raw || "null");
    if (
      !cached ||
      !Array.isArray(cached.products) ||
      !Number.isFinite(cached.savedAt) ||
      Date.now() - cached.savedAt > MARKETPLACE_PRODUCTS_CACHE_MAX_AGE
    ) {
      return null;
    }
    return cached.products;
  } catch {
    return null;
  }
}

function compactMarketplaceProductsForCache(products) {
  return products
    .filter((product) => product && typeof product === "object")
    .map((product) => {
      const sourceImages = Array.isArray(product.images) ? product.images : [];
      const coverIndex = Number.isInteger(Number(product.coverImage))
        ? Number(product.coverImage)
        : 0;
      const cover = sourceImages[coverIndex] || sourceImages[0] || null;
      const imageUrl = typeof cover?.url === "string" ? cover.url.trim() : "";
      const storeProfiles = Array.isArray(product.seller?.storeProfiles)
        ? product.seller.storeProfiles
            .filter(
              (store) =>
                String(store?._id || "") === String(product.storeId || ""),
            )
            .slice(0, 1)
            .map((store) => ({
              _id: store._id,
              name: store.name || "",
              city: store.city || "",
            }))
        : [];

      return {
        _id: product._id,
        name: product.name || "",
        category: product.category || "",
        subcategory: product.subcategory || "",
        price: product.price ?? 0,
        discountPrice: product.discountPrice ?? null,
        condition: product.condition || "",
        coverImage: 0,
        images:
          imageUrl && !imageUrl.startsWith("data:")
            ? [
                {
                  url: imageUrl,
                  alt: cover?.alt || product.name || "",
                  ...(cover?.publicId
                    ? { publicId: String(cover.publicId) }
                    : {}),
                },
              ]
            : [],
        storeId: product.storeId || "",
        reviewCount: product.reviewCount ?? product.totalReviews ?? 0,
        totalReviews: product.totalReviews ?? product.reviewCount ?? 0,
        averageRating:
          product.averageRating ??
          product.reviewSummary?.averageRating ??
          product.ratingAverage ??
          0,
        likeCount: product.likeCount ?? 0,
        bookmarkCount: product.bookmarkCount ?? 0,
        shareCount: product.shareCount ?? 0,
        seller: product.seller
          ? {
              businessName: product.seller.businessName || "",
              city: product.seller.city || "",
              storeProfiles,
            }
          : null,
      };
    });
}

function writeMarketplaceProductsCache(filters, sort, products) {
  const key = getMarketplaceProductsCacheKey(filters, sort);
  const payload = JSON.stringify({
    savedAt: Date.now(),
    products: compactMarketplaceProductsForCache(products),
  });

  try {
    window.localStorage.setItem(key, payload);
    try {
      window.sessionStorage.setItem(key, payload);
    } catch {}
    return;
  } catch {
    // Remove older filter snapshots and retry with the compact cover-image data.
  }

  try {
    const prefix = `${MARKETPLACE_PRODUCTS_CACHE_PREFIX}:`;
    const oldKeys = [];
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const storedKey = window.localStorage.key(index);
      if (storedKey?.startsWith(prefix) && storedKey !== key) {
        oldKeys.push(storedKey);
      }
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

const CATEGORY_GROUPS = [
  {
    name: "Fashion",
    subcategories: [
      "Men's clothing",
      "Women's clothing",
      "Children's clothing",
      "Traditional wear",
      "Shoes & sneakers",
      "Bags",
      "Watches & jewellery",
      "Fabrics",
      "Bridal & groom fashion",
      "Tailoring",
    ],
  },
  {
    name: "Electronics",
    subcategories: [
      "Phones & tablets",
      "Laptops & computers",
      "Televisions",
      "Cameras",
      "Phone accessories",
      "Audio & headphones",
      "Gaming",
      "Appliances",
      "Power & solar",
    ],
  },
  {
    name: "Home & living",
    subcategories: [
      "Furniture",
      "Home decor",
      "Kitchen & dining",
      "Bedding",
      "Lighting",
      "Home appliances",
    ],
  },
  {
    name: "Beauty",
    subcategories: [
      "Skincare",
      "Makeup",
      "Haircare",
      "Fragrance",
      "Beauty services",
    ],
  },
  {
    name: "Food & groceries",
    subcategories: [
      "Farm produce",
      "Groceries",
      "Organic products",
      "Baking & cakes",
      "Catering",
      "Food delivery",
    ],
  },
  {
    name: "Arts & crafts",
    subcategories: [
      "Artwork",
      "Crafts",
      "Pottery",
      "Woodwork",
      "Graphic design",
      "Printing",
      "Custom gifts",
    ],
  },
  {
    name: "Weddings & events",
    subcategories: [
      "Wedding planners",
      "Reception venues",
      "Event halls",
      "Live bands",
      "DJs & MCs",
      "Catering",
      "Decorators",
      "Photography & video",
    ],
  },
  {
    name: "Sports & fitness",
    subcategories: ["Sports equipment", "Fitness gear", "Gym services"],
  },
  {
    name: "Books & stationery",
    subcategories: [
      "Books",
      "School supplies",
      "Office supplies",
      "Stationery",
    ],
  },
  {
    name: "Automotive",
    subcategories: ["Vehicle parts", "Car accessories", "Car services"],
  },
  {
    name: "Kids & toys",
    subcategories: ["Toys", "Baby products", "Children's essentials"],
  },
  {
    name: "Health & wellness",
    subcategories: ["Wellness products", "Fitness services", "Personal care"],
  },
  {
    name: "Jewellery",
    subcategories: ["Fine jewellery", "Fashion jewellery", "Watches"],
  },
  {
    name: "Gifts",
    subcategories: ["Gift sets", "Personalised gifts", "Souvenirs"],
  },
  {
    name: "Services",
    subcategories: ["Professional services", "Repairs", "Local services"],
  },
  { name: "Other", subcategories: ["Other products", "Other services"] },
];

const SORT_OPTIONS = [
  { value: "newest", label: "Recently added" },
  { value: "price-low", label: "Price: low to high" },
  { value: "price-high", label: "Price: high to low" },
];

function readFilters() {
  if (typeof window === "undefined")
    return { category: "", subcategory: "", q: "" };
  const params = new URLSearchParams(window.location.search);
  const requestedCategory = params.get("category") || "";
  const requestedSubcategory = params.get("subcategory") || "";
  const parentCategory = CATEGORY_GROUPS.find(
    (item) => item.name.toLowerCase() === requestedCategory.toLowerCase(),
  );
  const matchingSubcategory = CATEGORY_GROUPS.find((item) =>
    item.subcategories.some(
      (subcategory) =>
        subcategory.toLowerCase() === requestedCategory.toLowerCase(),
    ),
  );

  return {
    category:
      parentCategory?.name || matchingSubcategory?.name || requestedCategory,
    subcategory:
      requestedSubcategory || (matchingSubcategory ? requestedCategory : ""),
    q: params.get("q") || "",
    sort: params.get("sort") || "newest",
  };
}

function MarketplaceProductsContent({
  initialProducts = [],
  initialFilters = { category: "", subcategory: "", q: "" },
  initialSort = "newest",
  initialProductsLoaded = false,
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [filters, setFilters] = useState(initialFilters);
  const [searchInput, setSearchInput] = useState(initialFilters.q || "");
  const [sort, setSort] = useState(initialSort || "newest");
  const [products, setProducts] = useState(initialProducts);
  const [productsLoading, setProductsLoading] = useState(
    !initialProductsLoaded,
  );
  const [productsError, setProductsError] = useState("");
  const initialServerProductsPendingRef = useRef(
    Boolean(initialProductsLoaded),
  );
  const skipInitialCacheRestoreRef = useRef(Boolean(initialProductsLoaded));
  const skipInitialProductsFetchRef = useRef(Boolean(initialProductsLoaded));

  useIsomorphicLayoutEffect(() => {
    const next = readFilters();
    setFilters(next);
    setSearchInput(next.q);
    setSort(next.sort);

    if (initialServerProductsPendingRef.current) {
      initialServerProductsPendingRef.current = false;
      writeMarketplaceProductsCache(
        initialFilters,
        initialSort,
        initialProducts,
      );
      return;
    }

    const cachedProducts = readMarketplaceProductsCache(next, next.sort);
    if (Array.isArray(cachedProducts)) {
      setProducts(cachedProducts);
      setProductsLoading(false);
      setProductsError("");
    } else {
      setProductsLoading(true);
    }
  }, [searchParams]);

  // Also restore from cache when filters change through in-page controls.
  // This runs before paint so previously viewed product photos remain present.
  useIsomorphicLayoutEffect(() => {
    if (skipInitialCacheRestoreRef.current) {
      skipInitialCacheRestoreRef.current = false;
      return;
    }
    const cachedProducts = readMarketplaceProductsCache(filters, sort);
    if (Array.isArray(cachedProducts)) {
      setProducts(cachedProducts);
      setProductsLoading(false);
      setProductsError("");
    }
  }, [filters.category, filters.subcategory, filters.q, sort]);

  useEffect(() => {
    if (skipInitialProductsFetchRef.current) {
      skipInitialProductsFetchRef.current = false;
      return undefined;
    }

    let cancelled = false;
    const cachedProducts = readMarketplaceProductsCache(filters, sort);
    if (Array.isArray(cachedProducts)) {
      setProducts(cachedProducts);
      setProductsLoading(false);
    } else {
      setProductsLoading(true);
    }
    setProductsError("");
    const params = new URLSearchParams({ limit: "40" });
    if (filters.category) params.set("category", filters.category);
    if (filters.q) params.set("q", filters.q);
    apiRequest(`marketplace-products?${params.toString()}`)
      .then((response) => {
        if (cancelled) return;
        let items = response?.data?.products || [];
        if (filters.subcategory)
          items = items.filter(
            (item) => item.subcategory === filters.subcategory,
          );
        if (sort === "price-low")
          items = [...items].sort(
            (a, b) =>
              (a.discountPrice ?? a.price) - (b.discountPrice ?? b.price),
          );
        if (sort === "price-high")
          items = [...items].sort(
            (a, b) =>
              (b.discountPrice ?? b.price) - (a.discountPrice ?? a.price),
          );
        writeMarketplaceProductsCache(filters, sort, items);
        setProducts(items);
      })
      .catch((error) => {
        if (!cancelled && !Array.isArray(cachedProducts))
          setProductsError(
            error.message || "We couldn't load products right now.",
          );
      })
      .finally(() => {
        if (!cancelled) setProductsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [filters.category, filters.subcategory, filters.q, sort]);

  const pageTitle = filters.subcategory || filters.category || "All products";
  const hasActiveFilters = Boolean(
    filters.category || filters.subcategory || filters.q,
  );

  function navigate(nextFilters, nextSort = sort) {
    const params = new URLSearchParams();
    if (nextFilters.category) params.set("category", nextFilters.category);
    if (nextFilters.subcategory)
      params.set("subcategory", nextFilters.subcategory);
    if (nextFilters.q) params.set("q", nextFilters.q);
    if (nextSort !== "newest") params.set("sort", nextSort);
    const query = params.toString();
    router.push(`/marketplace/products${query ? `?${query}` : ""}`);
    setFilters(nextFilters);
    setSearchInput(nextFilters.q);
  }

  function submitSearch(event) {
    event.preventDefault();
    navigate({ ...filters, q: searchInput.trim() });
  }

  function clearFilters() {
    navigate({ category: "", subcategory: "", q: "" });
    setSort("newest");
  }

  function changeSort(value) {
    setSort(value);
    const params = new URLSearchParams();
    if (filters.category) params.set("category", filters.category);
    if (filters.subcategory) params.set("subcategory", filters.subcategory);
    if (filters.q) params.set("q", filters.q);
    if (value !== "newest") params.set("sort", value);
    const query = params.toString();
    router.push(`/marketplace/products${query ? `?${query}` : ""}`);
  }

  return (
    <>
      <MarketplaceRevealController />
      <main className={styles.page} data-marketplace-reveal-root>
        <div className={styles.shell}>
          <nav className={styles.breadcrumb} aria-label="Breadcrumb">
            <Link href="/marketplace">Marketplace</Link>
            <span>/</span>
            <Link href="/marketplace/products">Products</Link>
            {filters.category && (
              <>
                <span>/</span>
                <span>{filters.category}</span>
              </>
            )}
            {filters.subcategory && (
              <>
                <span>/</span>
                <span aria-current="page">{filters.subcategory}</span>
              </>
            )}
            {!filters.category && !filters.subcategory && (
              <>
                <span>/</span>
                <span aria-current="page">All products</span>
              </>
            )}
          </nav>

          <header className={styles.hero} data-reveal>
            <div className={styles.heroCopy}>
              <span className={styles.eyebrow}>KADUNA MARKETPLACE</span>
              <h1>{pageTitle}</h1>
              <p>
                Discover products and services from businesses across Kaduna.
                Browse by category or search for something specific.
              </p>
              <Link href="/marketplace/stores" className={styles.sellerLink}>
                <Store size={16} /> Discover local sellers{" "}
                <ArrowUpRight size={15} />
              </Link>
            </div>
            <div className={styles.heroArtwork} aria-hidden="true">
              <svg viewBox="0 0 340 230" role="presentation" focusable="false">
                <defs>
                  <linearGradient id="basketGold" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#f3dc91" />
                    <stop offset="1" stopColor="#b99643" />
                  </linearGradient>
                  <linearGradient id="basketFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#f0d78b" stopOpacity=".18" />
                    <stop offset="1" stopColor="#f0d78b" stopOpacity=".035" />
                  </linearGradient>
                </defs>
                <path
                  className={styles.artOrbit}
                  d="M187 24c67-18 126 17 133 72 7 52-34 91-87 101"
                />
                <path
                  className={styles.artOrbit}
                  d="M205 38c48-11 91 15 97 55 5 35-19 65-53 77"
                />
                <path
                  className={styles.artFineLine}
                  d="M28 190c45-19 83-20 118-8 37 13 70 12 111-4"
                />
                <g
                  className={styles.artSparkles}
                  fill="none"
                  stroke="url(#basketGold)"
                  strokeLinecap="round"
                >
                  <path d="M72 48v17M63.5 56.5h17" />
                  <path d="M280 42v12M274 48h12" />
                  <path d="M48 126v9M43.5 130.5h9" />
                  <path d="M295 151v8M291 155h8" />
                </g>
                <g
                  className={styles.artLeaf}
                  fill="none"
                  stroke="#b9c99b"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                >
                  <path d="M74 174c-3-29 8-48 31-59 1 25-8 45-31 59Z" />
                  <path d="M76 170c8-15 15-25 26-34" />
                  <path d="M83 181c8-19 21-29 39-31-6 19-19 30-39 31Z" />
                  <path d="M85 178c12-11 22-18 34-24" />
                </g>
                <g
                  stroke="url(#basketGold)"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path
                    d="M119 91h104l-12 83c-1 8-7 13-15 13h-53c-8 0-14-5-15-13l-9-83Z"
                    fill="url(#basketFill)"
                  />
                  <path d="M137 92c5-30 21-47 35-47s30 17 35 47" fill="none" />
                  <path
                    d="M132 112h84M135 135h78M138 157h72"
                    fill="none"
                    opacity=".65"
                  />
                  <path
                    d="m151 96 8 76M176 96v78M200 96l-7 76"
                    fill="none"
                    opacity=".5"
                  />
                  <path d="M112 91h118" fill="none" strokeWidth="3.2" />
                </g>
                <g stroke="#f1dfaa" strokeWidth="1.8" strokeLinejoin="round">
                  <path
                    d="M143 88V62l15-13 16 13v26Z"
                    fill="#d7b968"
                    fillOpacity=".18"
                  />
                  <path
                    d="M151 66h15M151 72h15"
                    strokeLinecap="round"
                    opacity=".8"
                  />
                  <path
                    d="M181 88V58c0-7 5-12 12-12s12 5 12 12v30Z"
                    fill="#d7b968"
                    fillOpacity=".14"
                  />
                  <path
                    d="M188 56h10M188 63h10"
                    strokeLinecap="round"
                    opacity=".8"
                  />
                  <path d="M190 45v-8M185 41h10" strokeLinecap="round" />
                </g>
                <g fill="#f0d88f">
                  <circle cx="112" cy="84" r="2.4" />
                  <circle cx="228" cy="78" r="2.4" />
                  <circle cx="242" cy="179" r="2" />
                </g>
                <text
                  x="170"
                  y="218"
                  textAnchor="middle"
                  className={styles.artCaption}
                >
                  LOCAL FINDS · KADUNA
                </text>
              </svg>
            </div>
          </header>

          <form
            className={styles.searchBar}
            data-reveal
            onSubmit={submitSearch}
            role="search"
          >
            <Search size={19} aria-hidden="true" />
            <input
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search products, categories or sellers..."
              aria-label="Search products, categories or sellers"
            />
            {searchInput && (
              <button
                type="button"
                className={styles.clearSearch}
                onClick={() => setSearchInput("")}
                aria-label="Clear search"
              >
                <X size={16} />
              </button>
            )}
            <button className={styles.searchButton} type="submit">
              Search <ArrowRight size={16} />
            </button>
          </form>

          <div className={styles.contentLayout}>
            <section
              className={styles.results}
              data-reveal
              style={{ "--reveal-delay": "150ms" }}
              aria-labelledby="results-heading"
            >
              <div className={styles.resultsTopline}>
                <div>
                  <span className={styles.eyebrow}>
                    SHOP LOCAL, FIND SOMETHING GOOD
                  </span>
                  <h2 id="results-heading">{pageTitle}</h2>
                  <p>
                    {filters.q
                      ? `Showing matches for “${filters.q}”`
                      : "Browse what local businesses have to offer."}
                  </p>
                </div>
                <div className={styles.resultActions}>
                  <label className={styles.sortControl}>
                    <span>Sort by</span>
                    <select
                      value={sort}
                      onChange={(event) => changeSort(event.target.value)}
                      aria-label="Sort products"
                    >
                      {SORT_OPTIONS.map((option) => (
                        <option value={option.value} key={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={15} aria-hidden="true" />
                  </label>
                </div>
              </div>

              {(filters.category || filters.subcategory || filters.q) && (
                <div className={styles.activeFilters}>
                  {filters.category && (
                    <button
                      type="button"
                      onClick={() =>
                        navigate({
                          category: "",
                          subcategory: "",
                          q: filters.q,
                        })
                      }
                    >
                      {filters.category} <X size={13} />
                    </button>
                  )}
                  {filters.subcategory && (
                    <button
                      type="button"
                      onClick={() => navigate({ ...filters, subcategory: "" })}
                    >
                      {filters.subcategory} <X size={13} />
                    </button>
                  )}
                  {filters.q && (
                    <button
                      type="button"
                      onClick={() => navigate({ ...filters, q: "" })}
                    >
                      “{filters.q}” <X size={13} />
                    </button>
                  )}
                  <button
                    type="button"
                    className={styles.clearInline}
                    onClick={clearFilters}
                  >
                    Clear all
                  </button>
                </div>
              )}

              {productsLoading ? (
                <div className={styles.loadingState} role="status">
                  <span className={styles.loadingMark} />
                  <p>Finding lovely local picks for you…</p>
                </div>
              ) : productsError ? (
                <div className={styles.emptyState}>
                  <span className={styles.eyebrow}>A SMALL PAUSE</span>
                  <h3>We couldn't load the products.</h3>
                  <p>{productsError}</p>
                  <button
                    type="button"
                    className={styles.primaryButton}
                    onClick={() => window.location.reload()}
                  >
                    Try again <ArrowRight size={16} />
                  </button>
                </div>
              ) : products.length ? (
                <div className={styles.productGrid}>
                  {products.map((product, index) => {
                    const image =
                      product.images?.[product.coverImage || 0]?.url ||
                      product.images?.[0]?.url;
                    const price = product.discountPrice ?? product.price;
                    const reviewCount = Number(
                      product.reviewCount ?? product.totalReviews ?? 0,
                    );
                    const averageRating = Number(
                      product.averageRating ??
                        product.reviewSummary?.averageRating ??
                        product.ratingAverage ??
                        0,
                    );
                    const store = product.seller?.storeProfiles?.find(
                      (item) => String(item._id) === String(product.storeId),
                    );
                    return (
                      <article
                        className={styles.productCard}
                        key={product._id}
                        data-reveal
                        style={{
                          "--reveal-delay": `${Math.min(index % 4, 3) * 65}ms`,
                        }}
                      >
                        <Link
                          href={`/marketplace/products/${product._id}`}
                          className={styles.productCardLink}
                        >
                          <div className={styles.productImage}>
                            {image ? (
                              <OptimizedImage
                                src={image}
                                alt={product.name}
                                fill
                                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                                quality={80}
                                priority={index < 4}
                                decoding={index < 4 ? "sync" : "async"}
                              />
                            ) : (
                              <span>KE</span>
                            )}
                            {product.condition === "used" && (
                              <span className={styles.conditionTag}>
                                Pre-loved
                              </span>
                            )}
                          </div>
                          <div className={styles.productCardBody}>
                            <span className={styles.productCategory}>
                              {product.subcategory || product.category}
                            </span>
                            <h3>{product.name}</h3>
                          </div>
                        </Link>
                        <div className={styles.productCardInfo}>
                          <Link
                            href={`/marketplace/stores/${product.storeId || ""}`}
                            className={styles.productSeller}
                          >
                            <span className={styles.productSellerLine}>
                              <Store size={13} aria-hidden="true" />
                              <span>
                                {store?.name ||
                                  product.seller?.businessName ||
                                  "Kaduna seller"}
                              </span>
                            </span>
                            <span className={styles.productSellerLine}>
                              <MapPin size={13} aria-hidden="true" />
                              <span>
                                {store?.city ||
                                  product.seller?.city ||
                                  "Kaduna"}
                              </span>
                            </span>
                          </Link>
                          <div className={styles.productMetaLine}>
                            <strong className={styles.productPrice}>
                              ₦{Number(price || 0).toLocaleString("en-NG")}
                            </strong>
                            <div
                              className={styles.productRating}
                              aria-label={`${averageRating > 0 ? `${averageRating.toFixed(1)} out of 5, ` : ""}${reviewCount} reviews`}
                            >
                              <Star
                                size={14}
                                fill="currentColor"
                                aria-hidden="true"
                              />
                              {averageRating > 0 && (
                                <strong>{averageRating.toFixed(1)}</strong>
                              )}
                              <span>
                                ({reviewCount.toLocaleString("en-NG")} reviews)
                              </span>
                            </div>
                          </div>
                          <MarketplaceProductEngagement
                            productId={product._id}
                            initialLikes={product.likeCount}
                            initialBookmarks={product.bookmarkCount}
                            initialShares={product.shareCount}
                            reviewCount={reviewCount}
                            listingCard
                            horizontalListing
                            viewDetailsHref={`/marketplace/products/${product._id}`}
                            onComment={() =>
                              window.location.assign(
                                `/marketplace/products/${product._id}#reviews`,
                              )
                            }
                          />
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className={styles.emptyState}>
                  <div className={styles.emptyIcon}>
                    <Grid2X2 size={25} strokeWidth={1.6} />
                  </div>
                  <span className={styles.eyebrow}>A LITTLE PATIENCE</span>
                  <h3>We're making room for something special.</h3>
                  <p>
                    There are currently no products available here. Check back
                    soon as local businesses bring their products to Kaduna
                    Explorer.
                  </p>
                  <div className={styles.emptyActions}>
                    <button
                      type="button"
                      className={styles.primaryButton}
                      onClick={clearFilters}
                    >
                      Explore all products <ArrowRight size={16} />
                    </button>
                    <Link
                      href="/marketplace/stores"
                      className={styles.secondaryButton}
                    >
                      Discover local stores <Store size={16} />
                    </Link>
                  </div>
                </div>
              )}
            </section>
          </div>

          <div className={styles.backHome}>
            <Link href="/marketplace">
              <ArrowLeft size={15} /> Back to Marketplace home
            </Link>
          </div>
        </div>
      </main>
    </>
  );
}

export default function MarketplaceProductsClient(props) {
  return <MarketplaceProductsContent {...props} />;
}
