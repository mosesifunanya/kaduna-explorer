"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ThumbsUp, MessageCircle, Share2, Bookmark } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { notify } from "@/lib/notify";
import { useAuth } from "@/components/AuthProvider";
import MarketplaceAuthPrompt from "@/components/marketplace/MarketplaceAuthPrompt";
import styles from "./MarketplaceProductEngagement.module.css";

export default function MarketplaceProductEngagement({
  productId,
  initialLikes = 0,
  initialBookmarks = 0,
  initialShares = 0,
  reviewCount = 0,
  onComment,
  compact = false,
  listingCard = false,
  horizontalListing = false,
  viewDetailsHref,
}) {
  const [authPromptOpen, setAuthPromptOpen] = useState(false);
  const [authIntent, setAuthIntent] = useState("like");
  const [authReturnTo, setAuthReturnTo] = useState(
    `/marketplace/products/${productId}`,
  );
  const { authStatus } = useAuth();
  const [liked, setLiked] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);
  const [likes, setLikes] = useState(Number(initialLikes) || 0);
  const [bookmarks, setBookmarks] = useState(Number(initialBookmarks) || 0);
  const [shares, setShares] = useState(Number(initialShares) || 0);
  const [busy, setBusy] = useState({
    like: false,
    bookmark: false,
    share: false,
  });

  useEffect(() => {
    setLikes(Number(initialLikes) || 0);
    setBookmarks(Number(initialBookmarks) || 0);
    setShares(Number(initialShares) || 0);
  }, [initialLikes, initialBookmarks, initialShares]);

  useEffect(() => {
    if (!productId || authStatus !== "authenticated") return;
    let cancelled = false;
    apiRequest(`marketplace-products/${productId}/engagement`)
      .then((response) => {
        if (cancelled) return;
        setLiked(Boolean(response?.data?.liked));
        setBookmarked(Boolean(response?.data?.bookmarked));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [productId, authStatus]);

  const requireAccount = useCallback(
    (intent) => {
      if (authStatus === "authenticated") return true;
      setAuthIntent(intent);
      const currentPage = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      setAuthReturnTo(currentPage || `/marketplace/products/${productId}`);
      setAuthPromptOpen(true);
      return false;
    },
    [authStatus, productId],
  );

  const toggle = async (type) => {
    if (!requireAccount(type) || busy[type]) return;
    const isLike = type === "like";
    const current = isLike ? liked : bookmarked;
    const setter = isLike ? setLiked : setBookmarked;
    const countSetter = isLike ? setLikes : setBookmarks;
    const endpoint = `marketplace-products/${productId}/${isLike ? "like" : "bookmark"}`;
    setter(!current);
    countSetter((value) => Math.max(0, value + (current ? -1 : 1)));
    setBusy((value) => ({ ...value, [type]: true }));
    try {
      await apiRequest(endpoint, { method: current ? "DELETE" : "POST" });
    } catch (error) {
      setter(current);
      countSetter((value) => Math.max(0, value + (current ? 1 : -1)));
      notify.error(
        "Couldn't update this product",
        error.message || "Please try again.",
      );
    } finally {
      setBusy((value) => ({ ...value, [type]: false }));
    }
  };

  const share = async () => {
    if (busy.share) return;
    setBusy((value) => ({ ...value, share: true }));
    const url = `${window.location.origin}/marketplace/products/${productId}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "Kaduna Explorer Marketplace", url });
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        notify.success(
          "Product link copied",
          "Share this link with someone who may find the product useful.",
        );
      } else {
        const temporary = document.createElement("textarea");
        temporary.value = url;
        temporary.style.position = "fixed";
        temporary.style.opacity = "0";
        document.body.appendChild(temporary);
        temporary.select();
        document.execCommand("copy");
        temporary.remove();
        notify.success(
          "Product link copied",
          "The product link is ready to share.",
        );
      }
      const response = await apiRequest(
        `marketplace-products/${productId}/share`,
        { method: "POST" },
      );
      setShares(Number(response?.data?.shareCount ?? shares + 1));
    } catch (error) {
      if (error?.name !== "AbortError")
        notify.error(
          "Share unavailable",
          error.message || "The link could not be shared.",
        );
    } finally {
      setBusy((value) => ({ ...value, share: false }));
    }
  };

  if (listingCard) {
    return (
      <div
        className={`${styles.listingCardEngagement} ${horizontalListing ? styles.horizontalListing : ""}`}
        aria-label="Product actions"
      >
        <div className={styles.listingTopActions}>
          <button
            type="button"
            className={bookmarked ? styles.listingActionActive : ""}
            onClick={() => toggle("bookmark")}
            disabled={busy.bookmark}
            aria-pressed={bookmarked}
            aria-label={bookmarked ? "Remove bookmark" : "Save product"}
            title={bookmarked ? "Saved" : "Save product"}
          >
            <Bookmark
              size={18}
              strokeWidth={2}
              fill={bookmarked ? "currentColor" : "none"}
            />
          </button>
          <button
            type="button"
            onClick={share}
            disabled={busy.share}
            aria-label="Share product"
            title="Share product"
          >
            <Share2 size={18} strokeWidth={2} />
          </button>
        </div>

        <div className={styles.listingBottomRow}>
          <div className={styles.listingActivity}>
            <button
              type="button"
              className={liked ? styles.listingActionActive : ""}
              onClick={() => toggle("like")}
              disabled={busy.like}
              aria-pressed={liked}
              aria-label={liked ? "Unlike product" : "Like product"}
              title={liked ? "Liked" : "Like product"}
            >
              <ThumbsUp
                size={17}
                strokeWidth={2}
                fill={liked ? "currentColor" : "none"}
              />
              <span>{likes.toLocaleString("en-NG")}</span>
            </button>
            <button
              type="button"
              onClick={() => onComment?.()}
              aria-label={`Read or write product reviews (${Number(reviewCount || 0)})`}
              title="Read or write reviews"
            >
              <MessageCircle size={17} strokeWidth={2} />
              <span>{Number(reviewCount || 0).toLocaleString("en-NG")}</span>
            </button>
          </div>

          <Link
            href={viewDetailsHref || `/marketplace/products/${productId}`}
            className={styles.listingViewDetails}
          >
            View Details
          </Link>
        </div>

        <MarketplaceAuthPrompt
          open={authPromptOpen}
          onClose={() => setAuthPromptOpen(false)}
          intent={authIntent}
          returnTo={authReturnTo}
        />
      </div>
    );
  }

  return (
    <div
      className={`${styles.row} ${compact ? styles.compact : ""}`}
      aria-label="Product engagement"
    >
      <button
        type="button"
        className={liked ? styles.active : ""}
        onClick={() => toggle("like")}
        disabled={busy.like}
        aria-pressed={liked}
        aria-label={liked ? "Unlike product" : "Like product"}
      >
        <ThumbsUp
          size={compact ? 19 : 23}
          strokeWidth={1.9}
          fill={liked ? "currentColor" : "none"}
        />
        <span>{likes.toLocaleString("en-NG")}</span>
      </button>
      <button
        type="button"
        onClick={() => onComment?.()}
        aria-label="Read or write product reviews"
      >
        <MessageCircle size={compact ? 19 : 23} strokeWidth={1.9} />
        <span>{Number(reviewCount || 0).toLocaleString("en-NG")}</span>
      </button>
      <button
        type="button"
        onClick={share}
        disabled={busy.share}
        aria-label="Share product"
      >
        <Share2 size={compact ? 19 : 23} strokeWidth={1.9} />
        <span>{shares.toLocaleString("en-NG")}</span>
      </button>
      <button
        type="button"
        className={bookmarked ? styles.active : ""}
        onClick={() => toggle("bookmark")}
        disabled={busy.bookmark}
        aria-pressed={bookmarked}
        aria-label={bookmarked ? "Remove bookmark" : "Bookmark product"}
      >
        <Bookmark
          size={compact ? 19 : 23}
          strokeWidth={1.9}
          fill={bookmarked ? "currentColor" : "none"}
        />
        <span>{bookmarks.toLocaleString("en-NG")}</span>
      </button>
      <MarketplaceAuthPrompt
        open={authPromptOpen}
        onClose={() => setAuthPromptOpen(false)}
        intent={authIntent}
        returnTo={authReturnTo}
      />
    </div>
  );
}
