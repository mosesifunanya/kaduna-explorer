"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Store,
  Star,
  X,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Pencil,
  Trash2,
} from "lucide-react";
import { apiRequest } from "@/lib/api";
import OptimizedImage from "@/components/OptimizedImage";
import { useAuth } from "@/components/AuthProvider";
import { notify } from "@/lib/notify";
import MarketplaceRevealController from "@/components/marketplace/MarketplaceRevealController";
import MarketplaceReportDialog from "@/components/marketplace/MarketplaceReportDialog";
import MarketplaceProductEngagement from "@/components/marketplace/MarketplaceProductEngagement";
import MarketplaceAuthPrompt from "@/components/marketplace/MarketplaceAuthPrompt";
import MarketplaceReviewBlockedDialog from "@/components/marketplace/MarketplaceReviewBlockedDialog";
import MarketplaceConfirmDialog from "@/components/marketplace/MarketplaceConfirmDialog";
import MarketplaceSafetyNotice from "@/components/marketplace/MarketplaceSafetyNotice";
import { validateMarketplaceReview } from "@/lib/marketplaceReviewModeration";
import { Flag } from "lucide-react";
import styles from "./product-detail.module.css";

const money = (value) => `₦${Number(value || 0).toLocaleString("en-NG")}`;

function getMarketplaceImageUrl(image) {
  if (typeof image === "string") return image.trim();
  if (!image || typeof image !== "object") return "";
  return image.url || image.secure_url || image.src || image.path || "";
}

function MarketplaceProductDetailContent() {
  const params = useParams();
  const { authStatus } = useAuth();
  const productId = params?.id;
  const [product, setProduct] = useState(null);
  const [similarProducts, setSimilarProducts] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [helpfulVotes, setHelpfulVotes] = useState(() => new Set());
  const [summary, setSummary] = useState({
    averageRating: 0,
    totalReviews: 0,
    ratingBreakdown: {},
  });
  const [myReview, setMyReview] = useState(null);
  const [selectedImage, setSelectedImage] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [authPromptOpen, setAuthPromptOpen] = useState(false);
  const [authPromptIntent, setAuthPromptIntent] = useState("review");
  const touchStartX = useRef(null);
  const reviewsSectionRef = useRef(null);
  const reviewFormRef = useRef(null);
  const [deleteReviewOpen, setDeleteReviewOpen] = useState(false);
  const [deletingReview, setDeletingReview] = useState(false);
  const [rating, setRating] = useState(1);
  const [reviewText, setReviewText] = useState("");
  const [loading, setLoading] = useState(true);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reviewBlockedOpen, setReviewBlockedOpen] = useState(false);
  const [reviewBlockedMessage, setReviewBlockedMessage] = useState("");
  const [reportTarget, setReportTarget] = useState(null);
  const reviewValidation = useMemo(
    () => validateMarketplaceReview(reviewText),
    [reviewText],
  );

  const loadReviews = useCallback(async () => {
    if (!productId) return;
    const response = await apiRequest(
      `marketplace-product-reviews/${productId}?limit=20`,
    );
    setReviews(response?.data?.reviews || []);
    setSummary(
      response?.data?.summary || {
        averageRating: 0,
        totalReviews: 0,
        ratingBreakdown: {},
      },
    );
  }, [productId]);

  useEffect(() => {
    if (!productId) return;
    let cancelled = false;
    let hasCachedProduct = false;
    setLoading(true);
    try {
      const cached = window.sessionStorage.getItem(
        `kaduna-marketplace-product-detail-v1:${productId}`,
      );
      const parsed = cached ? JSON.parse(cached) : null;
      if (parsed && typeof parsed === "object") {
        hasCachedProduct = true;
        setProduct(parsed);
        setLoading(false);
      }
    } catch {
      // Continue to the live product request when the cache is unavailable.
    }
    apiRequest(`marketplace-products/${productId}`)
      .then((response) => {
        if (cancelled) return;
        const nextProduct = response?.data?.product || null;
        setProduct(nextProduct);
        if (nextProduct) {
          try {
            window.sessionStorage.setItem(
              `kaduna-marketplace-product-detail-v1:${productId}`,
              JSON.stringify(nextProduct),
            );
          } catch {
            // Live product details remain available without browser storage.
          }
        }
      })
      .catch((requestError) => {
        if (!cancelled && !hasCachedProduct)
          setError(requestError.message || "This product could not be found.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [productId]);

  useEffect(() => {
    if (!product?._id || !product?.category) {
      setSimilarProducts([]);
      return;
    }

    let cancelled = false;
    const query = new URLSearchParams({
      category: String(product.category),
      page: "1",
      limit: "20",
    });

    apiRequest(`marketplace-products?${query.toString()}`)
      .then((response) => {
        if (cancelled) return;
        const currentId = String(product._id);
        const candidates = (response?.data?.products || []).filter(
          (item) => String(item._id) !== currentId,
        );

        // Prefer the same subcategory, then fill the row with other products
        // from the same category. Never show the current item or demo data.
        candidates.sort((a, b) => {
          const aMatch =
            product.subcategory && a.subcategory === product.subcategory
              ? 1
              : 0;
          const bMatch =
            product.subcategory && b.subcategory === product.subcategory
              ? 1
              : 0;
          return bMatch - aMatch;
        });
        setSimilarProducts(candidates.slice(0, 8));
      })
      .catch(() => {
        if (!cancelled) setSimilarProducts([]);
      });

    return () => {
      cancelled = true;
    };
  }, [product?._id, product?.category, product?.subcategory]);

  useEffect(() => {
    if (!productId) return;
    let cancelled = false;
    setReviewLoading(true);
    apiRequest(`marketplace-product-reviews/${productId}?limit=20`)
      .then((response) => {
        if (cancelled) return;
        setReviews(response?.data?.reviews || []);
        setSummary(
          response?.data?.summary || {
            averageRating: 0,
            totalReviews: 0,
            ratingBreakdown: {},
          },
        );
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setReviewLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [productId]);

  const scrollToReviews = useCallback(() => {
    if (typeof window === "undefined") return;
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${window.location.search}#reviews`,
    );
    window.requestAnimationFrame(() => {
      reviewsSectionRef.current?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
        block: "start",
      });
    });
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || window.location.hash !== "#reviews")
      return;
    // A direct return from sign-in should land on the public review section.
    // Wait until the product and its below-the-fold sections have rendered.
    const frame = window.requestAnimationFrame(() => {
      reviewsSectionRef.current?.scrollIntoView({
        behavior: "auto",
        block: "start",
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [productId, product?._id]);

  useEffect(() => {
    if (!productId || authStatus !== "authenticated") return;
    apiRequest(`marketplace-product-reviews/${productId}/mine`)
      .then((response) => {
        const review = response?.data?.review || null;
        setMyReview(review);
        if (review) {
          setRating(review.rating);
          setReviewText(review.text);
          if (
            (review.status === "hidden" || review.status === "rejected") &&
            review.moderationReason
          ) {
            setReviewBlockedMessage(review.moderationReason);
            setReviewBlockedOpen(true);
          } else if (review.status === "pending") {
            setNotice(
              "This is an older review awaiting the one-time moderation update. New compliant reviews publish automatically.",
            );
          }
        }
      })
      .catch(() => {});
  }, [productId, authStatus]);

  useEffect(() => {
    if (!productId || authStatus !== "authenticated") {
      setHelpfulVotes(new Set());
      return;
    }
    apiRequest(`marketplace-product-reviews/helpful/mine/${productId}`)
      .then((response) =>
        setHelpfulVotes(new Set(response?.data?.reviewIds || [])),
      )
      .catch(() => {});
  }, [productId, authStatus]);

  async function toggleHelpful(review) {
    if (authStatus !== "authenticated") {
      setAuthPromptIntent("review");
      setAuthPromptOpen(true);
      return;
    }
    const isHelpful = helpfulVotes.has(review._id);
    setHelpfulVotes((current) => {
      const next = new Set(current);
      if (isHelpful) next.delete(review._id);
      else next.add(review._id);
      return next;
    });
    setReviews((current) =>
      current.map((item) =>
        item._id === review._id
          ? {
              ...item,
              helpfulCount: Math.max(
                0,
                Number(item.helpfulCount || 0) + (isHelpful ? -1 : 1),
              ),
            }
          : item,
      ),
    );
    try {
      const response = await apiRequest(
        `marketplace-product-reviews/${productId}/${review._id}/helpful`,
        { method: isHelpful ? "DELETE" : "POST" },
      );
      if (Number.isFinite(Number(response?.data?.helpfulCount))) {
        setReviews((current) =>
          current.map((item) =>
            item._id === review._id
              ? { ...item, helpfulCount: Number(response.data.helpfulCount) }
              : item,
          ),
        );
      }
    } catch (requestError) {
      setHelpfulVotes((current) => {
        const next = new Set(current);
        if (isHelpful) next.add(review._id);
        else next.delete(review._id);
        return next;
      });
      setReviews((current) =>
        current.map((item) =>
          item._id === review._id
            ? {
                ...item,
                helpfulCount: Math.max(
                  0,
                  Number(item.helpfulCount || 0) + (isHelpful ? 1 : -1),
                ),
              }
            : item,
        ),
      );
      notify.error(
        "Couldn't update helpful vote",
        requestError.message || "Please try again.",
      );
    }
  }

  const images = (Array.isArray(product?.images) ? product.images : [])
    .map((image) => {
      if (typeof image === "string") return { url: image };
      if (!image || typeof image !== "object") return null;
      return { ...image, url: getMarketplaceImageUrl(image) };
    })
    .filter((image) => image?.url);
  const activeImage = images[selectedImage]?.url || images[0]?.url;
  const moveImage = useCallback(
    (direction) => {
      if (!images.length) return;
      setSelectedImage(
        (current) => (current + direction + images.length) % images.length,
      );
    },
    [images.length],
  );

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setLightboxOpen(false);
      if (event.key === "ArrowLeft") moveImage(-1);
      if (event.key === "ArrowRight") moveImage(1);
    };
    window.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [lightboxOpen, moveImage]);

  const displayPrice = useMemo(
    () => product?.discountPrice ?? product?.price,
    [product],
  );

  async function submitReview(event) {
    event.preventDefault();
    if (authStatus !== "authenticated") {
      setAuthPromptIntent("review");
      setAuthPromptOpen(true);
      return;
    }
    if (reviewText.trim().length < 3) {
      setError(
        "Please write at least 3 characters before submitting your review.",
      );
      setNotice("");
      return;
    }

    const moderation = validateMarketplaceReview(reviewText);
    if (!moderation.allowed) {
      setReviewBlockedMessage(moderation.message);
      setReviewBlockedOpen(true);
      setError("");
      return;
    }
    setSubmitting(true);
    setNotice("");
    setError("");
    try {
      const response = myReview
        ? await apiRequest(
            `marketplace-product-reviews/${productId}/${myReview._id}`,
            { method: "PATCH", body: { rating, text: reviewText } },
          )
        : await apiRequest(`marketplace-product-reviews/${productId}`, {
            method: "POST",
            body: { rating, text: reviewText },
          });
      setMyReview(response?.data?.review || myReview);
      setNotice(response.message || "Your review is now published.");
      await loadReviews();
    } catch (requestError) {
      const message = requestError.message || "We couldn't submit your review.";
      if (
        /too many numbers|contact information|phone numbers|private contact/i.test(
          message,
        )
      ) {
        setReviewBlockedMessage(message);
        setReviewBlockedOpen(true);
        setError("");
      } else {
        setError(message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  const editMyReview = () => {
    if (!myReview) return;
    setRating(myReview.rating);
    setReviewText(myReview.text || "");
    reviewFormRef.current?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
      block: "center",
    });
    window.setTimeout(() => {
      document.getElementById("product-review-text")?.focus();
    }, 250);
  };

  const deleteMyReview = async () => {
    if (!myReview?._id || deletingReview) return;
    setDeletingReview(true);
    try {
      const response = await apiRequest(
        `marketplace-product-reviews/${productId}/${myReview._id}`,
        { method: "DELETE" },
      );
      setMyReview(null);
      setHelpfulVotes((current) => {
        const next = new Set(current);
        next.delete(myReview._id);
        return next;
      });
      setRating(1);
      setReviewText("");
      setDeleteReviewOpen(false);
      setNotice(response?.message || "Your review has been deleted.");
      await loadReviews();
    } catch (requestError) {
      notify.error(
        "Couldn't delete your review",
        requestError.message || "Please try again.",
      );
    } finally {
      setDeletingReview(false);
    }
  };

  if (loading)
    return (
      <main className={styles.page}>
        <div className={styles.loading}>Loading product details…</div>
      </main>
    );
  if (!product)
    return (
      <main className={styles.page}>
        <div className={styles.notFound}>
          <h1>Product unavailable</h1>
          <p>
            {error ||
              "This listing may have been removed or is no longer available."}
          </p>
          <Link href="/marketplace/products">
            <ArrowLeft size={15} /> Back to products
          </Link>
        </div>
      </main>
    );

  return (
    <>
      <MarketplaceRevealController />
      <main className={styles.page} data-marketplace-reveal-root>
        <div className={styles.shell}>
          <Link href="/marketplace/products" className={styles.backLink}>
            <ArrowLeft size={15} /> Back to products
          </Link>
          <div className={styles.productLayout}>
            <section className={styles.gallery} data-reveal>
              <button
                type="button"
                className={styles.mainImage}
                onClick={() => setLightboxOpen(true)}
                aria-label="Open product image gallery"
              >
                {activeImage ? (
                  <OptimizedImage
                    src={activeImage}
                    alt={images[selectedImage]?.alt || product.name}
                    fill
                    priority
                    quality={90}
                    sizes="(max-width: 800px) 100vw, 55vw"
                  />
                ) : (
                  <span>KE</span>
                )}
                <span className={styles.expandImage}>
                  <Maximize2 size={16} /> View gallery
                </span>
              </button>
              {images.length > 1 && (
                <div className={styles.thumbnails}>
                  {images.map((image, index) => (
                    <button
                      type="button"
                      key={image._id || image.publicId || index}
                      onClick={() => setSelectedImage(index)}
                      className={
                        selectedImage === index ? styles.thumbnailActive : ""
                      }
                      aria-label={`View product image ${index + 1}`}
                    >
                      <OptimizedImage
                        src={image.url}
                        alt={image.alt || `${product.name} ${index + 1}`}
                        fill
                        sizes="80px"
                      />
                    </button>
                  ))}
                </div>
              )}
            </section>
            <section
              className={styles.productInfo}
              data-reveal
              style={{ "--reveal-delay": "90ms" }}
            >
              <span className={styles.eyebrow}>
                {product.subcategory || product.category}
              </span>
              <h1>{product.name}</h1>
              <div className={styles.ratingLine}>
                <span className={styles.stars}>
                  <Star size={15} fill="currentColor" />{" "}
                  {summary.averageRating
                    ? summary.averageRating.toFixed(1)
                    : "New"}
                </span>
                <span>{summary.totalReviews} customer reviews</span>
              </div>
              <div className={styles.price}>
                {money(displayPrice)}
                {product.discountPrice != null && (
                  <del>{money(product.price)}</del>
                )}
              </div>
              <p className={styles.description}>{product.description}</p>
              <div className={styles.details}>
                <span>
                  {product.condition === "used" ? "Pre-loved" : "New condition"}
                </span>
                <span>
                  {product.availability === "in_stock"
                    ? "Available"
                    : "Ask in store"}
                </span>
              </div>
              {product.variants?.length > 0 && (
                <div className={styles.variants}>
                  {product.variants.map((variant) => (
                    <div key={variant.name}>
                      <strong>{variant.name}</strong>
                      <p>{variant.options.join(" · ")}</p>
                    </div>
                  ))}
                </div>
              )}
              <Link
                href={`/marketplace/stores/${product.storeId || product.seller?.storeProfiles?.[0]?._id || ""}`}
                className={styles.storeCard}
              >
                <div className={styles.storeIcon}>
                  {product.seller?.storeLogo?.url ? (
                    <OptimizedImage
                      src={product.seller.storeLogo.url}
                      alt=""
                      width={44}
                      height={44}
                      quality={90}
                    />
                  ) : (
                    <img
                      src="/assets/brand/k-logo.png"
                      alt="Kaduna Explorer logo"
                    />
                  )}
                </div>
                <div className={styles.storeCopy}>
                  <strong>
                    {product.seller?.storeProfiles?.find(
                      (item) => String(item._id) === String(product.storeId),
                    )?.name ||
                      product.seller?.businessName ||
                      "Local Kaduna business"}
                  </strong>
                  <span>
                    <MapPin size={13} />{" "}
                    {product.seller?.storeProfiles?.find(
                      (item) => String(item._id) === String(product.storeId),
                    )?.address ||
                      product.seller?.address ||
                      product.seller?.city ||
                      "Kaduna, Nigeria"}
                  </span>
                </div>
                <ShieldCheck
                  size={18}
                  className={styles.verified}
                  aria-label="Verified seller"
                />
              </Link>
              <MarketplaceSafetyNotice />
              <p className={styles.visitNote}>
                <CheckCircle2 size={15} /> Visit the store to see the product
                and complete your purchase in person.
              </p>
              <MarketplaceProductEngagement
                productId={product._id}
                initialLikes={product.likeCount}
                initialBookmarks={product.bookmarkCount}
                initialShares={product.shareCount}
                reviewCount={summary.totalReviews}
                onComment={scrollToReviews}
              />
              <button
                type="button"
                onClick={() =>
                  setReportTarget({ type: "product", id: product._id })
                }
                style={{
                  marginTop: 12,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 7,
                  border: 0,
                  background: "transparent",
                  color: "inherit",
                  opacity: 0.75,
                  cursor: "pointer",
                }}
              >
                <Flag size={14} /> Report this product
              </button>
            </section>
          </div>

          <section
            className={styles.similarSection}
            aria-labelledby="similar-products-title"
            data-reveal
          >
            <div className={styles.similarHeading}>
              <div>
                <span className={styles.eyebrow}>MORE TO EXPLORE</span>
                <h2 id="similar-products-title">Similar products</h2>
                <p>
                  More products from this category, available from local
                  sellers.
                </p>
              </div>
              <Link
                href={`/marketplace/products?${new URLSearchParams({ category: String(product.category) }).toString()}`}
                className={styles.similarBrowseLink}
              >
                Browse all <ArrowRight size={15} />
              </Link>
            </div>
            {similarProducts.length > 0 ? (
              <div className={styles.similarGrid}>
                {similarProducts.map((item) => {
                  const itemImage = Array.isArray(item.images)
                    ? getMarketplaceImageUrl(item.images[0])
                    : "";
                  const itemStore = item.seller?.storeProfiles?.find(
                    (store) => String(store._id) === String(item.storeId),
                  );
                  return (
                    <Link
                      href={`/marketplace/products/${item._id}`}
                      className={styles.similarCard}
                      key={item._id}
                    >
                      <div className={styles.similarImage}>
                        {itemImage ? (
                          <OptimizedImage
                            src={itemImage}
                            alt={item.name}
                            fill
                            sizes="(max-width: 700px) 72vw, (max-width: 1000px) 32vw, 250px"
                            quality={70}
                          />
                        ) : (
                          <span>KE</span>
                        )}
                      </div>
                      <div className={styles.similarCardBody}>
                        <span className={styles.similarCategory}>
                          {item.subcategory || item.category}
                        </span>
                        <h3>{item.name}</h3>
                        <strong>
                          {money(item.discountPrice ?? item.price)}
                        </strong>
                        <small>
                          {itemStore?.name ||
                            item.seller?.businessName ||
                            "Kaduna seller"}
                        </small>
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className={styles.similarEmptyState}>
                <span className={styles.similarEmptyIcon} aria-hidden="true">
                  <Store size={22} />
                </span>
                <div>
                  <h3>No similar products yet</h3>
                  <p>
                    When other sellers publish products in this category,
                    they’ll appear here automatically.
                  </p>
                </div>
              </div>
            )}
          </section>

          <section
            className={styles.reviewsSection}
            id="reviews"
            ref={reviewsSectionRef}
            aria-labelledby="reviews-title"
            aria-label="Customer reviews and review form"
            tabIndex={-1}
          >
            <div className={styles.reviewLayout}>
              <div className={styles.reviewMainColumn}>
                <div className={styles.reviewOverview}>
                  <div className={styles.sectionHeading}>
                    <div className={styles.reviewTitleBlock}>
                      <span className={styles.eyebrow}>
                        THE COMMUNITY'S TAKE
                      </span>
                      <h2 id="reviews-title">
                        Customer reviews{" "}
                        <svg viewBox="0 0 190 13" aria-hidden="true">
                          <path d="M3 9C43 1 78 13 112 7s49-3 75-4" />
                        </svg>
                      </h2>
                      <p>
                        Honest feedback from people who have explored this
                        product.
                      </p>
                    </div>
                    <div
                      className={styles.reviewScore}
                      aria-label={`${Number(summary.averageRating || 0).toFixed(1)} out of 5 from ${summary.totalReviews || 0} reviews`}
                    >
                      <strong>
                        {Number(summary.averageRating || 0).toFixed(1)}
                      </strong>
                      <div className={styles.averageStars} aria-hidden="true">
                        {Array.from({ length: 5 }, (_, index) => {
                          const fill =
                            Math.max(
                              0,
                              Math.min(
                                1,
                                Number(summary.averageRating || 0) - index,
                              ),
                            ) * 100;
                          return (
                            <span className={styles.averageStar} key={index}>
                              <Star
                                className={styles.averageStarBase}
                                size={19}
                              />
                              <span
                                className={styles.averageStarFill}
                                style={{ width: `${fill}%` }}
                              >
                                <Star size={19} />
                              </span>
                            </span>
                          );
                        })}
                      </div>
                      <span>
                        {summary.totalReviews === 1
                          ? "1 review"
                          : `${Number(summary.totalReviews || 0).toLocaleString("en-NG")} reviews`}
                      </span>
                    </div>
                  </div>
                  <div className={styles.ratingDistribution}>
                    {[5, 4, 3, 2, 1].map((star) => {
                      const count = Number(
                        summary.ratingBreakdown?.[star] || 0,
                      );
                      const total = Number(summary.totalReviews || 0);
                      return (
                        <div key={star}>
                          <span>{star} stars</span>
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
                </div>

                <div className={styles.reviewList}>
                  {reviewLoading ? (
                    <p className={styles.muted}>Loading reviews…</p>
                  ) : reviews.length ? (
                    reviews.map((review) => (
                      <article className={styles.reviewCard} key={review._id}>
                        <div className={styles.reviewTop}>
                          <div className={styles.avatar}>
                            {review.user?.photo ? (
                              <OptimizedImage
                                src={review.user.photo}
                                alt={`${review.user?.name || "Customer"} profile photo`}
                                width={36}
                                height={36}
                                sizes="36px"
                                quality={70}
                              />
                            ) : (
                              review.user?.name?.charAt(0)?.toUpperCase() || "K"
                            )}
                          </div>
                          <div className={styles.reviewer}>
                            <strong>
                              {review.user?.name || "Kaduna Explorer customer"}
                            </strong>
                            <span>
                              {new Date(review.createdAt).toLocaleDateString(
                                "en-NG",
                                {
                                  day: "numeric",
                                  month: "short",
                                  year: "numeric",
                                },
                              )}
                            </span>
                          </div>
                          <div className={styles.reviewStars}>
                            {Array.from({ length: 5 }, (_, index) => (
                              <Star
                                key={index}
                                size={13}
                                fill={
                                  index < review.rating
                                    ? "currentColor"
                                    : "none"
                                }
                              />
                            ))}
                          </div>
                        </div>
                        <p>{review.text}</p>
                        {authStatus === "authenticated" &&
                          myReview?._id === review._id && (
                            <div className={styles.reviewOwnerActions}>
                              <button
                                type="button"
                                className={styles.editOwnReviewButton}
                                onClick={editMyReview}
                              >
                                <Pencil size={13} /> Edit your review
                              </button>
                              <button
                                type="button"
                                className={styles.deleteOwnReviewButton}
                                onClick={() => setDeleteReviewOpen(true)}
                              >
                                <Trash2 size={13} /> Delete
                              </button>
                            </div>
                          )}
                        <button
                          type="button"
                          onClick={() =>
                            setReportTarget({ type: "review", id: review._id })
                          }
                          style={{
                            marginTop: 8,
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 6,
                            border: 0,
                            background: "transparent",
                            color: "inherit",
                            opacity: 0.7,
                            cursor: "pointer",
                            fontSize: 12,
                          }}
                        >
                          <Flag size={13} /> Report review
                        </button>
                        <button
                          type="button"
                          className={styles.helpfulButton}
                          onClick={() => toggleHelpful(review)}
                          aria-pressed={helpfulVotes.has(review._id)}
                        >
                          <CheckCircle2 size={13} />
                          {helpfulVotes.has(review._id)
                            ? "Helpful"
                            : "Was this helpful?"}
                          <span>{review.helpfulCount || 0}</span>
                        </button>
                      </article>
                    ))
                  ) : (
                    <div className={styles.noReviews}>
                      <MessageCircle size={23} />
                      <strong>Be the first to share your experience.</strong>
                      <span>
                        Your helpful feedback can guide someone else's choice.
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <form
                className={styles.reviewForm}
                noValidate
                onSubmit={submitReview}
                ref={reviewFormRef}
              >
                <MarketplaceSafetyNotice compact />
                <span className={styles.eyebrow}>YOUR EXPERIENCE MATTERS</span>
                <h3>{myReview ? "Update your review" : "Leave a review"}</h3>
                <p>
                  Keep it helpful and focused on the product. Reviews that
                  follow the community guidelines are published automatically.
                </p>
                <div
                  className={styles.ratingPicker}
                  aria-label="Choose your rating"
                >
                  {Array.from({ length: 5 }, (_, index) => (
                    <button
                      type="button"
                      key={index}
                      onClick={() => setRating(index + 1)}
                      aria-label={`${index + 1} stars`}
                    >
                      <Star
                        size={23}
                        fill={index < rating ? "currentColor" : "none"}
                      />
                    </button>
                  ))}
                </div>
                <label htmlFor="product-review-text">Your review</label>
                <textarea
                  id="product-review-text"
                  value={reviewText}
                  onChange={(event) => {
                    setReviewText(event.target.value);
                    setError("");
                  }}
                  aria-invalid={
                    reviewText.trim().length > 0 &&
                    (reviewText.trim().length < 3 || !reviewValidation.allowed)
                  }
                  minLength={3}
                  maxLength={2000}
                  placeholder="What did you think about this product?"
                  required
                />
                {!reviewValidation.allowed && reviewText.trim().length > 0 && (
                  <p className={styles.formError} role="status">
                    {reviewValidation.message}
                  </p>
                )}
                {error && <p className={styles.formError}>{error}</p>}
                {notice && <p className={styles.formNotice}>{notice}</p>}
                <button
                  className={styles.submitReview}
                  type="submit"
                  disabled={submitting || deletingReview}
                >
                  {submitting
                    ? "Publishing…"
                    : myReview
                      ? "Update review"
                      : "Submit review"}
                  <ArrowRight size={15} />
                </button>
                {myReview && (
                  <button
                    className={styles.deleteReviewFromForm}
                    type="button"
                    onClick={() => setDeleteReviewOpen(true)}
                    disabled={submitting || deletingReview}
                  >
                    <Trash2 size={14} /> Delete my review
                  </button>
                )}
              </form>
            </div>
          </section>
        </div>
      </main>
      {lightboxOpen && activeImage && (
        <div
          className={styles.lightbox}
          role="dialog"
          aria-modal="true"
          aria-label="Product image gallery"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setLightboxOpen(false);
          }}
          onTouchStart={(event) => {
            touchStartX.current = event.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(event) => {
            if (touchStartX.current == null) return;
            const delta =
              (event.changedTouches[0]?.clientX ?? touchStartX.current) -
              touchStartX.current;
            if (Math.abs(delta) > 45) moveImage(delta > 0 ? -1 : 1);
            touchStartX.current = null;
          }}
        >
          <button
            type="button"
            className={styles.lightboxClose}
            onClick={() => setLightboxOpen(false)}
            aria-label="Close gallery"
          >
            <X size={22} />
          </button>
          {images.length > 1 && (
            <button
              type="button"
              className={`${styles.lightboxArrow} ${styles.lightboxPrev}`}
              onClick={() => moveImage(-1)}
              aria-label="Previous image"
            >
              <ChevronLeft size={26} />
            </button>
          )}
          <div className={styles.lightboxImage}>
            <OptimizedImage
              src={activeImage}
              alt={images[selectedImage]?.alt || product.name}
              fill
              priority
              quality={95}
              sizes="100vw"
            />
          </div>
          {images.length > 1 && (
            <button
              type="button"
              className={`${styles.lightboxArrow} ${styles.lightboxNext}`}
              onClick={() => moveImage(1)}
              aria-label="Next image"
            >
              <ChevronRight size={26} />
            </button>
          )}
          <div className={styles.lightboxCounter}>
            {selectedImage + 1} of {images.length}
          </div>
        </div>
      )}
      <MarketplaceConfirmDialog
        open={deleteReviewOpen}
        title="Delete your review?"
        description="Your review and its rating will be removed from this product. You can write a new review later. This cannot be undone."
        confirmLabel="Delete review"
        destructive
        busy={deletingReview}
        onCancel={() => {
          if (!deletingReview) setDeleteReviewOpen(false);
        }}
        onConfirm={deleteMyReview}
      />
      <MarketplaceAuthPrompt
        open={authPromptOpen}
        onClose={() => setAuthPromptOpen(false)}
        intent={authPromptIntent}
        returnTo={`/marketplace/products/${productId}#reviews`}
      />
      <MarketplaceReviewBlockedDialog
        open={reviewBlockedOpen}
        message={reviewBlockedMessage}
        onEdit={() => setReviewBlockedOpen(false)}
      />
      {reportTarget && (
        <MarketplaceReportDialog
          targetType={reportTarget.type}
          targetId={reportTarget.id}
          authStatus={authStatus}
          onClose={() => setReportTarget(null)}
          onSubmitted={setNotice}
          onSignIn={() => {
            setAuthPromptIntent("continue");
            setAuthPromptOpen(true);
          }}
        />
      )}
    </>
  );
}

export default function MarketplaceProductDetailPage() {
  return (
    <Suspense
      fallback={
        <main className={styles.page}>
          <div className={styles.loading}>Loading product details…</div>
        </main>
      }
    >
      <MarketplaceProductDetailContent />
    </Suspense>
  );
}
