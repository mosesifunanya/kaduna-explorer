"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  Compass,
  LoaderCircle,
  MessageSquareText,
  RefreshCw,
  Star,
  Store,
} from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { useAuth } from "@/components/AuthProvider";
import { apiRequest } from "@/lib/api";

const reveal = {
  hidden: { opacity: 0, y: 18 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] },
  },
};

function Rating({ value = 0 }) {
  return (
    <span
      className="inline-flex items-center gap-1 text-[#B58A20]"
      aria-label={`${value} out of 5 stars`}
    >
      {Array.from({ length: 5 }, (_, index) => (
        <Star
          key={index}
          size={13}
          fill={index < value ? "currentColor" : "none"}
        />
      ))}
      <span className="ml-1 text-xs font-bold text-[#68776C]">{value}/5</span>
    </span>
  );
}

function ReviewCard({ review, kind }) {
  const target = kind === "event" ? review.event : review.destination;
  const title =
    target?.title ||
    target?.name ||
    (kind === "event" ? "Event" : "Destination");
  const date = review.createdAt
    ? new Date(review.createdAt).toLocaleDateString("en-NG", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "Date unavailable";
  return (
    <article className="rounded-2xl border border-[#E6EAE2] bg-white p-4 shadow-[0_8px_24px_rgba(24,59,42,.035)] transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_14px_32px_rgba(24,59,42,.075)] sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EDF3EA] text-[#376347]">
            {kind === "event" ? (
              <CalendarDays size={18} />
            ) : (
              <Compass size={18} />
            )}
          </span>
          <div className="min-w-0">
            <p className="text-[10px] font-extrabold uppercase tracking-[.16em] text-[#9A842F]">
              {kind === "event" ? "Event review" : "Destination review"}
            </p>
            <h3 className="mt-1 truncate text-base font-bold text-[#183B2A]">
              {title}
            </h3>
            <p className="mt-1 text-[11px] text-[#8A968D]">Posted {date}</p>
          </div>
        </div>
        {review.status ? (
          <span className="rounded-full bg-[#F4F5EF] px-2.5 py-1 text-[10px] font-bold capitalize text-[#627166]">
            {review.status}
          </span>
        ) : null}
      </div>
      <div className="mt-4">
        <Rating value={review.rating} />
      </div>
      <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-[#627166]">
        {review.review}
      </p>
      {target?._id ? (
        <Link
          href={
            kind === "event"
              ? `/events/${target._id}`
              : `/explore/${target.slug || target._id}`
          }
          className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#376347] hover:text-[#A27A35]"
        >
          View {kind === "event" ? "event" : "destination"}{" "}
          <ArrowUpRight size={14} />
        </Link>
      ) : null}
    </article>
  );
}

export default function MyReviewsPage() {
  const { authStatus } = useAuth();
  const router = useRouter();
  const [destinationReviews, setDestinationReviews] = useState([]);
  const [eventReviews, setEventReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadReviews = useCallback(async () => {
    if (authStatus === "checking") return;
    if (authStatus !== "authenticated") {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    const [destinations, events] = await Promise.allSettled([
      apiRequest("/reviews/me"),
      apiRequest("/event-reviews/me"),
    ]);
    if (destinations.status === "fulfilled")
      setDestinationReviews(destinations.value?.data?.reviews || []);
    if (events.status === "fulfilled")
      setEventReviews(events.value?.data?.reviews || []);
    if (destinations.status === "rejected" && events.status === "rejected")
      setError("We couldn't load your reviews. Please try again.");
    setLoading(false);
  }, [authStatus]);

  useEffect(() => {
    if (authStatus === "unauthenticated") {
      router.replace(
        `/login?returnTo=${encodeURIComponent("/dashboard/reviews")}`,
      );
      return;
    }
    loadReviews();
  }, [authStatus, loadReviews, router]);

  const total = destinationReviews.length + eventReviews.length;

  return (
    <>
      <Header />
      <main className="min-h-[70vh] bg-[#F7F8F3] px-4 pb-20 pt-8 sm:px-6 sm:pt-12">
        <div className="mx-auto max-w-6xl">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 text-xs font-bold text-[#55705D] transition hover:text-[#A27A35]"
          >
            <ArrowLeft size={15} /> Back to your account
          </Link>
          <motion.header
            initial="hidden"
            animate="visible"
            variants={reveal}
            className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
          >
            <div>
              <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#9A842F]">
                YOUR KADUNA EXPLORER ACCOUNT
              </p>
              <h1 className="mt-2 font-serif text-3xl tracking-tight text-[#183B2A] sm:text-4xl">
                My reviews<span className="text-[#B58A20]">.</span>
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-6 text-[#829087]">
                Your feedback across the places and events you have experienced.
              </p>
            </div>
            <div className="flex items-center gap-3 rounded-2xl border border-[#E5EAE2] bg-white px-4 py-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EDF3EA] text-[#376347]">
                <MessageSquareText size={19} />
              </span>
              <span>
                <strong className="block text-xl text-[#183B2A]">
                  {loading ? "—" : total}
                </strong>
                <small className="text-[10px] text-[#829087]">
                  Your reviews
                </small>
              </span>
            </div>
          </motion.header>

          {error ? (
            <div
              role="alert"
              className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
            >
              <span>{error}</span>
              <button
                onClick={loadReviews}
                className="inline-flex items-center gap-2 font-bold"
              >
                <RefreshCw size={14} /> Try again
              </button>
            </div>
          ) : null}

          <section className="mt-8 grid gap-5 lg:grid-cols-2">
            <div>
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[.16em] text-[#9A842F]">
                    EXPLORE KADUNA
                  </p>
                  <h2 className="mt-1 font-serif text-2xl text-[#183B2A]">
                    Destination reviews
                  </h2>
                </div>
                <span className="rounded-full bg-[#EAF1E8] px-3 py-1 text-xs font-bold text-[#376347]">
                  {destinationReviews.length}
                </span>
              </div>
              {loading ? (
                <div className="flex min-h-40 items-center justify-center gap-2 rounded-2xl border border-[#E6EAE2] bg-white text-sm text-[#829087]">
                  <LoaderCircle className="animate-spin" size={18} /> Loading
                  reviews
                </div>
              ) : destinationReviews.length ? (
                <div className="grid gap-3">
                  {destinationReviews.map((review) => (
                    <ReviewCard
                      key={review._id}
                      review={review}
                      kind="destination"
                    />
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-[#D9E2D7] bg-white p-6 text-center">
                  <Compass className="mx-auto text-[#7C987F]" size={24} />
                  <h3 className="mt-3 font-bold text-[#183B2A]">
                    No destination reviews yet
                  </h3>
                  <p className="mt-1 text-xs leading-5 text-[#829087]">
                    Share your experience after exploring a place in Kaduna.
                  </p>
                  <Link
                    href="/explore"
                    className="mt-4 inline-flex text-xs font-bold text-[#376347]"
                  >
                    Explore destinations <ArrowUpRight size={14} />
                  </Link>
                </div>
              )}
            </div>
            <div>
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[.16em] text-[#9A842F]">
                    WHAT'S HAPPENING
                  </p>
                  <h2 className="mt-1 font-serif text-2xl text-[#183B2A]">
                    Event reviews
                  </h2>
                </div>
                <span className="rounded-full bg-[#EAF1E8] px-3 py-1 text-xs font-bold text-[#376347]">
                  {eventReviews.length}
                </span>
              </div>
              {loading ? (
                <div className="flex min-h-40 items-center justify-center gap-2 rounded-2xl border border-[#E6EAE2] bg-white text-sm text-[#829087]">
                  <LoaderCircle className="animate-spin" size={18} /> Loading
                  reviews
                </div>
              ) : eventReviews.length ? (
                <div className="grid gap-3">
                  {eventReviews.map((review) => (
                    <ReviewCard key={review._id} review={review} kind="event" />
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-[#D9E2D7] bg-white p-6 text-center">
                  <CalendarDays className="mx-auto text-[#7C987F]" size={24} />
                  <h3 className="mt-3 font-bold text-[#183B2A]">
                    No event reviews yet
                  </h3>
                  <p className="mt-1 text-xs leading-5 text-[#829087]">
                    Your event feedback will appear here after you post a
                    review.
                  </p>
                  <Link
                    href="/events"
                    className="mt-4 inline-flex text-xs font-bold text-[#376347]"
                  >
                    Explore events <ArrowUpRight size={14} />
                  </Link>
                </div>
              )}
            </div>
          </section>

          <section className="mt-6 rounded-2xl border border-[#E6EAE2] bg-white p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F8F1D9] text-[#A27A24]">
                <Store size={19} />
              </span>
              <div>
                <p className="text-[10px] font-black uppercase tracking-[.16em] text-[#9A842F]">
                  MARKETPLACE
                </p>
                <h2 className="mt-1 font-serif text-xl text-[#183B2A]">
                  Product reviews
                </h2>
                <p className="mt-1 max-w-2xl text-sm leading-6 text-[#829087]">
                  Marketplace product reviews will have their own review system
                  and moderation rules. They will appear here as a separate
                  section when product reviews are implemented; they are not
                  mixed with destination or event reviews.
                </p>
              </div>
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
