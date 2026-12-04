"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { ArrowLeft, Bell, CheckCheck, Compass, Store } from "lucide-react";
import Header from "@/components/Header";
import MarketplaceHeader from "@/components/marketplace/MarketplaceHeader";
import styles from "./notifications.module.css";
import Footer from "@/components/Footer";
import { useAuth } from "@/components/AuthProvider";
import { apiRequest } from "@/lib/api";

export default function NotificationsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[70vh] items-center justify-center bg-[#F7F8F3] text-sm text-[#78857B]">
          Loading notifications…
        </div>
      }
    >
      <NotificationsContent />
    </Suspense>
  );
}

function NotificationsContent() {
  const { authStatus } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const fromMarketplace = searchParams.get("source") === "marketplace";
  const notificationsPath = fromMarketplace
    ? "/dashboard/notifications?source=marketplace"
    : "/dashboard/notifications";
  const reduceMotion = useReducedMotion();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadNotifications = useCallback(async () => {
    try {
      setError("");
      const response = await apiRequest("notifications?page=1&limit=50");
      setNotifications(response?.data?.notifications || []);
      setUnreadCount(Number(response?.data?.unreadCount || 0));
    } catch (requestError) {
      setError(requestError.message || "Could not load notifications.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authStatus === "unauthenticated") {
      router.replace(
        `/login?returnTo=${encodeURIComponent(notificationsPath)}`,
      );
    }
  }, [authStatus, router, notificationsPath]);

  useEffect(() => {
    if (authStatus === "authenticated") loadNotifications();
  }, [authStatus, loadNotifications]);

  async function markRead(notification) {
    if (notification.readAt) return;
    try {
      await apiRequest(`notifications/${notification._id}/read`, {
        method: "PATCH",
      });
      setNotifications((items) =>
        items.map((item) =>
          item._id === notification._id
            ? { ...item, readAt: new Date().toISOString() }
            : item,
        ),
      );
      setUnreadCount((count) => Math.max(0, count - 1));
    } catch (requestError) {
      setError(requestError.message || "Could not update notification.");
    }
  }

  async function markAllRead() {
    try {
      await apiRequest("notifications/read-all", { method: "PATCH" });
      setNotifications((items) =>
        items.map((item) => ({
          ...item,
          readAt: item.readAt || new Date().toISOString(),
        })),
      );
      setUnreadCount(0);
    } catch (requestError) {
      setError(requestError.message || "Could not mark notifications as read.");
    }
  }

  const reveal = reduceMotion
    ? { initial: false, animate: { opacity: 1 } }
    : { initial: { opacity: 0, y: 16 }, animate: { opacity: 1, y: 0 } };

  return (
    <>
      {fromMarketplace ? <MarketplaceHeader /> : <Header />}
      <main
        className={`${styles.notificationsPage} min-h-[70vh] bg-[#F7F8F3] px-4 py-10 text-[#20372D] sm:px-6 sm:py-14`}
      >
        <div
          className={`mx-auto w-full ${fromMarketplace ? "max-w-[1240px]" : "max-w-5xl"}`}
        >
          <Link
            href="/dashboard"
            className="mb-7 inline-flex items-center gap-2 text-sm font-semibold text-[#55705F] transition hover:text-[#B28B25]"
          >
            <ArrowLeft size={16} /> Back to your account
          </Link>

          <motion.section
            {...reveal}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden rounded-[28px] border border-[#E5E9DF] bg-white shadow-[0_18px_55px_rgba(26,57,40,.06)]"
          >
            <div className="relative border-b border-[#E9EDE5] bg-[radial-gradient(circle_at_90%_0%,rgba(224,194,66,.18),transparent_34%),linear-gradient(120deg,#F5F5E9,#FFFFFF_68%)] px-6 py-8 sm:px-10 sm:py-10">
              <span className="mb-5 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E8C936] text-[#1F382C] shadow-[0_8px_18px_rgba(194,160,32,.2)]">
                <Bell size={21} />
              </span>
              <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#A1872C]">
                Your Kaduna Explorer account
              </p>
              <h1 className="mt-2 text-3xl font-black tracking-[-.045em] sm:text-4xl">
                Notifications
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-6 text-[#718076]">
                Important updates from your travel and Marketplace activity will
                be collected here.
              </p>
              <svg
                aria-hidden="true"
                viewBox="0 0 190 18"
                className="mt-2 h-3 w-40 text-[#D5B52C]"
                fill="none"
              >
                <path
                  d="M3 12C44 2 103 4 187 8"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              </svg>
            </div>

            <div className="px-5 py-7 sm:px-10 sm:py-9">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs font-semibold text-[#78857B]">
                  {unreadCount} unread notification
                  {unreadCount === 1 ? "" : "s"}
                </p>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllRead}
                    className="rounded-full border border-[#DDE5D9] px-4 py-2 text-xs font-bold text-[#315440] transition hover:bg-[#F6F8F2]"
                  >
                    Mark all as read
                  </button>
                )}
              </div>
              {error && (
                <p
                  role="alert"
                  className="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700"
                >
                  {error}
                </p>
              )}
              {loading ? (
                <div className="py-12 text-center text-sm text-[#78857B]">
                  Loading notifications…
                </div>
              ) : notifications.length ? (
                <div className="space-y-2">
                  {notifications.map((notification) => (
                    <article
                      key={notification._id}
                      className={`rounded-2xl border p-4 transition ${notification.readAt ? "border-[#E9EDE5] bg-white" : "border-[#D7E4D5] bg-[#F6F9F2]"}`}
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${notification.readAt ? "bg-transparent" : "bg-[#C6A72D]"}`}
                        />
                        <div className="min-w-0 flex-1">
                          <h2 className="text-sm font-extrabold text-[#294635]">
                            {notification.title}
                          </h2>
                          <p className="mt-1 text-sm leading-6 text-[#718076]">
                            {notification.message}
                          </p>
                          <p className="mt-2 text-[11px] text-[#9AA49B]">
                            {new Date(notification.createdAt).toLocaleString(
                              "en-NG",
                            )}
                          </p>
                          <div className="mt-3 flex flex-wrap gap-3">
                            {notification.href && (
                              <Link
                                href={notification.href}
                                onClick={() => markRead(notification)}
                                className="text-xs font-bold text-[#315440] hover:text-[#A18121]"
                              >
                                View update
                              </Link>
                            )}
                            {!notification.readAt && (
                              <button
                                type="button"
                                onClick={() => markRead(notification)}
                                className="text-xs font-semibold text-[#87938A] hover:text-[#315440]"
                              >
                                Mark as read
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="py-12 text-center">
                  <motion.div
                    initial={reduceMotion ? false : { scale: 0.88, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ duration: 0.45, delay: 0.08 }}
                    className="mx-auto flex h-20 w-20 items-center justify-center rounded-[26px] bg-[#EEF3EA] text-[#376347]"
                  >
                    <CheckCheck size={31} strokeWidth={1.7} />
                  </motion.div>
                  <h2 className="mt-6 text-xl font-extrabold tracking-tight">
                    You’re all caught up
                  </h2>
                  <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#78857B]">
                    Important updates from your Kaduna Explorer account and
                    Marketplace activity will appear here.
                  </p>
                </div>
              )}
              <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
                <Link
                  href={fromMarketplace ? "/marketplace" : "/dashboard"}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-[#244B38] px-6 py-3 text-sm font-bold text-white transition hover:-translate-y-0.5 hover:bg-[#193A2A]"
                >
                  <Compass size={16} />{" "}
                  {fromMarketplace ? "Back to Marketplace" : "Go to dashboard"}
                </Link>
                <Link
                  href="/marketplace/seller"
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-[#DDE5D9] bg-white px-6 py-3 text-sm font-bold text-[#315440] transition hover:-translate-y-0.5 hover:border-[#D6BE5A] hover:bg-[#FBFAF3]"
                >
                  <Store size={16} /> Seller workspace
                </Link>
              </div>
            </div>
          </motion.section>
        </div>
      </main>
      <Footer />
    </>
  );
}
