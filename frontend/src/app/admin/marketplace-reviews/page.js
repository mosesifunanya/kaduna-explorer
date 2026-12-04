"use client";

import { useCallback, useEffect, useState } from "react";
import {
  RefreshCw,
  Star,
  ShieldCheck,
  EyeOff,
  CheckCircle2,
} from "lucide-react";
import { apiRequest } from "@/lib/api";
import { notify } from "@/lib/notify";
import themeStyles from "../marketplace-admin.module.css";

export default function MarketplaceReviewsAdminPage() {
  const [reviews, setReviews] = useState([]);
  const [status, setStatus] = useState("hidden");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await apiRequest(
        `marketplace-product-reviews/admin?page=1&limit=50&status=${encodeURIComponent(status)}`,
      );
      setReviews(response?.data?.reviews || []);
    } catch (requestError) {
      setError(requestError.message || "Product reviews could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    load();
  }, [load]);

  const moderate = async (review, nextStatus) => {
    setBusyId(review._id);
    try {
      await apiRequest(
        `marketplace-product-reviews/admin/${review._id}/moderate`,
        {
          method: "PATCH",
          body: {
            status: nextStatus,
            reason:
              nextStatus === "approved"
                ? ""
                : `Admin moderation: ${nextStatus}.`,
          },
        },
      );
      notify.success("Review moderated", `Review marked ${nextStatus}.`);
      await load();
    } catch (requestError) {
      notify.error(
        "Couldn't moderate review",
        requestError.message || "Please try again.",
      );
    } finally {
      setBusyId("");
    }
  };

  return (
    <main
      className={`${themeStyles.adminMarketplace} min-h-screen bg-slate-50 px-4 py-7 text-slate-800 sm:px-6 lg:px-8`}
    >
      <div className="mx-auto max-w-6xl">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[.18em] text-amber-700">
              Customer feedback moderation
            </p>
            <h1 className="mt-2 text-2xl font-black tracking-tight text-[#18352A] sm:text-3xl">
              Marketplace product reviews
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
              Compliant customer reviews publish automatically. You do not need
              to approve routine submissions. This area is for optional review
              management, restoring content you previously hid and checking
              legacy submissions. Multiple independent reports automatically
              hide a review and ask its author to edit it. Sellers can read
              feedback about their own products, but cannot edit or reply.
            </p>
          </div>
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2.5 text-xs font-extrabold text-slate-700 shadow-sm hover:bg-slate-100"
          >
            <RefreshCw size={14} /> Refresh
          </button>
        </header>
        <section className="mt-6 flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
          {["hidden", "approved", "rejected", "pending"].map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setStatus(item)}
              className={`rounded-full px-4 py-2 text-[10px] font-extrabold capitalize ${status === item ? "bg-[#244B35] text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
            >
              {item === "pending" ? "Legacy pending" : item.replace("_", " ")}
            </button>
          ))}
          <span className="ml-auto text-[11px] font-bold text-slate-400">
            {reviews.length} reviews loaded
          </span>
        </section>
        {error && (
          <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
            {error}
            <button
              type="button"
              onClick={load}
              className="ml-3 font-bold underline"
            >
              Retry
            </button>
          </div>
        )}
        {loading ? (
          <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
            Loading product reviews…
          </div>
        ) : reviews.length ? (
          <div className="mt-5 grid gap-4">
            {reviews.map((review) => (
              <article
                key={review._id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[9px] font-black uppercase tracking-wide text-amber-800">
                      {review.status}
                    </span>
                    <h2 className="mt-3 text-base font-extrabold text-[#18352A]">
                      {review.product?.name || "Marketplace product"}
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      By {review.user?.name || "Kaduna Explorer customer"} ·{" "}
                      {review.seller?.businessName || "Seller"} ·{" "}
                      {new Date(review.createdAt).toLocaleString("en-NG")}
                    </p>
                  </div>
                  <div
                    className="flex items-center gap-1 text-amber-600"
                    aria-label={`${review.rating} out of 5 stars`}
                  >
                    {Array.from({ length: 5 }, (_, i) => (
                      <Star
                        key={i}
                        size={15}
                        fill={i < review.rating ? "currentColor" : "none"}
                      />
                    ))}
                  </div>
                </div>
                <p className="mt-4 whitespace-pre-wrap rounded-xl bg-slate-50 p-4 text-sm leading-7 text-slate-700">
                  {review.text}
                </p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400">
                  <span>{review.helpfulCount || 0} helpful votes</span>
                  {review.moderationReason && (
                    <span>Moderation note: {review.moderationReason}</span>
                  )}
                </div>
                <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                  {review.status !== "approved" && (
                    <button
                      type="button"
                      disabled={!!busyId}
                      onClick={() => moderate(review, "approved")}
                      className="rounded-full bg-[#244B35] px-4 py-2 text-[10px] font-extrabold text-white disabled:opacity-50"
                    >
                      <CheckCircle2 size={13} className="mr-1 inline" /> Approve
                    </button>
                  )}
                  {review.status !== "hidden" && (
                    <button
                      type="button"
                      disabled={!!busyId}
                      onClick={() => moderate(review, "hidden")}
                      className="rounded-full border border-amber-200 bg-amber-50 px-4 py-2 text-[10px] font-extrabold text-amber-800 disabled:opacity-50"
                    >
                      <EyeOff size={13} className="mr-1 inline" /> Hide
                    </button>
                  )}
                  {review.status !== "rejected" && (
                    <button
                      type="button"
                      disabled={!!busyId}
                      onClick={() => moderate(review, "rejected")}
                      className="rounded-full border border-rose-200 bg-rose-50 px-4 py-2 text-[10px] font-extrabold text-rose-700 disabled:opacity-50"
                    >
                      Reject
                    </button>
                  )}
                  {busyId === review._id && (
                    <span className="self-center text-[10px] text-slate-400">
                      Saving moderation decision…
                    </span>
                  )}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <ShieldCheck className="mx-auto text-slate-300" size={28} />
            <h2 className="mt-3 font-extrabold text-slate-700">
              No {status} reviews
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Product reviews matching this status will appear here.
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
