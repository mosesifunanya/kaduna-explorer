"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  BadgeCheck,
  Building2,
  CheckCircle2,
  CreditCard,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  LoaderCircle,
  MapPin,
  RefreshCw,
  Store,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { apiRequest } from "@/lib/api";
import { notify } from "@/lib/notify";

const statuses = [
  "all",
  "pending",
  "approved",
  "rejected",
  "suspended",
  "deleted",
];

function timeRemaining(value) {
  const remaining = Math.max(0, new Date(value).getTime() - Date.now());
  const hours = Math.floor(remaining / 3600000);
  const minutes = Math.floor((remaining % 3600000) / 60000);
  const seconds = Math.floor((remaining % 60000) / 1000);
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function getSubscriptionUsage(seller) {
  const dayMs = 24 * 60 * 60 * 1000;
  const start = seller?.subscriptionStartedAt
    ? new Date(seller.subscriptionStartedAt).getTime()
    : 0;
  const end = seller?.subscriptionExpiresAt
    ? new Date(seller.subscriptionExpiresAt).getTime()
    : 0;
  const storedDuration = Number(seller?.subscriptionDurationMs) || 0;
  const totalMs =
    storedDuration > 0
      ? storedDuration
      : start && end > start
        ? end - start
        : 0;
  if (!totalMs) return null;

  const remainingMs =
    seller.subscriptionStatus === "paused"
      ? Math.max(0, Number(seller.subscriptionPausedRemainingMs) || 0)
      : seller.subscriptionStatus === "expired"
        ? 0
        : Math.max(0, end - Date.now());
  const totalDays = Math.max(1, Math.ceil(totalMs / dayMs));
  const daysRemaining = Math.min(totalDays, Math.ceil(remainingMs / dayMs));
  const daysUsed = Math.min(totalDays, Math.max(0, totalDays - daysRemaining));
  const percentUsed = Math.min(100, Math.max(0, (daysUsed / totalDays) * 100));
  return { totalDays, daysRemaining, daysUsed, percentUsed };
}

function isSellerPubliclyVisible(seller) {
  const now = Date.now();
  const activeSubscription =
    seller?.subscriptionStatus === "active" &&
    seller?.subscriptionExpiresAt &&
    new Date(seller.subscriptionExpiresAt).getTime() > now;
  const transitionVisible =
    seller?.subscriptionStatus === "expired" &&
    seller?.subscriptionTransitionEndsAt &&
    new Date(seller.subscriptionTransitionEndsAt).getTime() > now;
  return Boolean(
    seller?.status === "approved" &&
    seller?.isStoreVisible !== false &&
    (activeSubscription || transitionVisible),
  );
}

function coordinatesOf(seller) {
  const coordinates = seller?.location?.coordinates;
  if (!Array.isArray(coordinates) || coordinates.length !== 2) return null;
  const longitude = Number(coordinates[0]);
  const latitude = Number(coordinates[1]);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  return { latitude, longitude };
}

export default function AdminMarketplaceSellersPage() {
  const [sellers, setSellers] = useState([]);
  const [sellerAnalytics, setSellerAnalytics] = useState(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reviewTarget, setReviewTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [adminNote, setAdminNote] = useState("");
  const [subscriptionPlans, setSubscriptionPlans] = useState([]);
  const [selectedPlans, setSelectedPlans] = useState({});
  const [amountReceived, setAmountReceived] = useState({});
  const [renewalPrepared, setRenewalPrepared] = useState({});
  const [subscriptionBusyId, setSubscriptionBusyId] = useState("");
  const [subscriptionEditTarget, setSubscriptionEditTarget] = useState(null);
  const [subscriptionEditDraft, setSubscriptionEditDraft] = useState({});
  const [actionConfirm, setActionConfirm] = useState(null);
  const [sellerEvidenceViews, setSellerEvidenceViews] = useState({});
  const [photoViewer, setPhotoViewer] = useState(null);
  const [, setClock] = useState(0);
  useEffect(() => {
    if (!photoViewer) return undefined;
    const handleGalleryKey = (event) => {
      if (event.key === "Escape") setPhotoViewer(null);
      if (event.key === "ArrowLeft" && photoViewer.photos.length > 1) {
        setPhotoViewer((current) => ({
          ...current,
          index:
            (current.index - 1 + current.photos.length) % current.photos.length,
        }));
      }
      if (event.key === "ArrowRight" && photoViewer.photos.length > 1) {
        setPhotoViewer((current) => ({
          ...current,
          index: (current.index + 1) % current.photos.length,
        }));
      }
    };
    window.addEventListener("keydown", handleGalleryKey);
    return () => window.removeEventListener("keydown", handleGalleryKey);
  }, [photoViewer]);
  useEffect(() => {
    if (status !== "deleted") return undefined;
    const timer = window.setInterval(
      () => setClock((value) => value + 1),
      1000,
    );
    return () => window.clearInterval(timer);
  }, [status]);
  const loadSellers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await apiRequest(
        `marketplace-sellers/admin?status=${status}&page=1&limit=50`,
      );
      setSellers(response?.data?.applications || []);
      setAnalyticsLoading(true);
      try {
        const analyticsResponse = await apiRequest(
          "marketplace-sellers/admin/insights",
        );
        setSellerAnalytics(analyticsResponse?.data || null);
      } finally {
        setAnalyticsLoading(false);
      }
      const plansResponse = await apiRequest(
        "marketplace-sellers/admin/subscription-plans",
      );
      const plans = plansResponse?.data?.plans || [];
      setSubscriptionPlans(plans);
      setSelectedPlans((current) => {
        const next = { ...current };
        for (const seller of response?.data?.applications || []) {
          if (!next[seller._id]) {
            next[seller._id] =
              seller.subscriptionPlan?.planId || plans[0]?._id || "";
          }
        }
        return next;
      });
    } catch (requestError) {
      setError(requestError.message || "Could not load seller applications.");
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    loadSellers();
  }, [loadSellers]);

  useEffect(() => {
    if (!reviewTarget) return undefined;
    function handleKeyDown(event) {
      if (event.key === "Escape" && !busyId) closeReview();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [reviewTarget, busyId]);

  function openReview(seller, action) {
    setReviewTarget({ seller, action });
    setAdminNote("");
    setError("");
    setNotice("");
  }

  function closeReview() {
    if (busyId) return;
    setReviewTarget(null);
    setAdminNote("");
  }

  async function submitReview() {
    if (!reviewTarget) return;
    const { seller, action } = reviewTarget;
    if (
      ["reject", "suspend", "request_reapplication"].includes(action) &&
      !adminNote.trim()
    ) {
      setError(
        action === "reject"
          ? "Please provide a clear rejection reason."
          : action === "suspend"
            ? "Please provide a suspension reason."
            : "Please explain what the seller needs to correct.",
      );
      return;
    }
    setBusyId(seller._id);
    setError("");
    setNotice("");
    try {
      await apiRequest(`marketplace-sellers/admin/${seller._id}/review`, {
        method: "PATCH",
        body: { action, adminNote: adminNote.trim() },
      });
      setReviewTarget(null);
      setAdminNote("");
      const successMessage =
        action === "request_reapplication"
          ? `${seller.businessName} has been returned to Pending. Their remaining paid subscription time is paused while corrections are reviewed.`
          : `${seller.businessName} has been ${action === "approve" ? "approved" : action === "suspend" ? "suspended" : action === "reinstate" ? "reinstated" : "rejected"}.`;
      setNotice(successMessage);
      notify.success("Seller status updated", successMessage);
      await loadSellers();
    } catch (requestError) {
      const message = requestError.message || "Could not update seller status.";
      setError(message);
      notify.error("Could not update seller status", message);
    } finally {
      setBusyId("");
    }
  }

  async function deleteApplication() {
    if (!deleteTarget) return;
    const seller = deleteTarget;

    setBusyId(seller._id);
    setError("");
    setNotice("");
    try {
      await apiRequest(`marketplace-sellers/admin/${seller._id}`, {
        method: "DELETE",
      });
      setDeleteTarget(null);
      notify.success(
        "Application deleted",
        `${seller.businessName}'s application was removed. The seller has been notified and can apply again.`,
      );
      await loadSellers();
    } catch (requestError) {
      notify.error(
        "Could not delete application",
        requestError.message || "Please try again.",
      );
    } finally {
      setBusyId("");
    }
  }

  async function restoreApplication(seller) {
    setBusyId(seller._id);
    try {
      await apiRequest(`marketplace-sellers/admin/${seller._id}/restore`, {
        method: "PATCH",
      });
      notify.success(
        "Application restored",
        `${seller.businessName} has been restored.`,
      );
      await loadSellers();
    } catch (requestError) {
      notify.error(
        "Could not restore application",
        requestError.message || "Please try again.",
      );
    } finally {
      setBusyId("");
    }
  }

  async function updateSubscription(seller, action) {
    const planId =
      action === "activate"
        ? seller.subscriptionPlan?.planId
        : selectedPlans[seller._id] || seller.subscriptionPlan?.planId;
    if (["activate", "renew"].includes(action) && !planId) {
      setError("Create or select a subscription package first.");
      return;
    }
    if (["activate", "renew"].includes(action)) {
      const expectedAmount =
        action === "activate"
          ? Number(seller.subscriptionPlan?.amount)
          : Number(
              subscriptionPlans.find(
                (plan) => String(plan._id) === String(planId),
              )?.amount,
            );
      const enteredAmount = amountReceived[seller._id];
      if (
        enteredAmount === undefined ||
        String(enteredAmount).trim() === "" ||
        !Number.isFinite(Number(enteredAmount)) ||
        Number(enteredAmount) !== expectedAmount
      ) {
        setError(
          `Payment amount must exactly match the expected ₦${expectedAmount.toLocaleString("en-NG")}.`,
        );
        return;
      }
    }
    setSubscriptionBusyId(seller._id);
    setError("");
    setNotice("");
    try {
      await apiRequest(`marketplace-sellers/admin/${seller._id}/subscription`, {
        method: "PATCH",
        body: {
          action,
          planId,
          amountReceived: ["activate", "renew"].includes(action)
            ? Number(amountReceived[seller._id])
            : undefined,
          note:
            action === "deactivate"
              ? "Store visibility manually deactivated by administrator."
              : action === "reactivate_visibility"
                ? "Store visibility manually restored by administrator."
                : "Manual payment confirmed by administrator.",
        },
      });
      const successMessage =
        action === "deactivate"
          ? `${seller.businessName}'s store is now hidden from customers. Its subscription continues normally.`
          : action === "reactivate_visibility"
            ? `${seller.businessName}'s store is visible to customers again.`
            : `${seller.businessName} subscription payment has been confirmed.`;
      setNotice(successMessage);
      notify.success("Seller updated successfully", successMessage);
      setRenewalPrepared((current) => ({ ...current, [seller._id]: false }));
      setAmountReceived((current) => ({ ...current, [seller._id]: "" }));
      await loadSellers();
    } catch (requestError) {
      const message =
        requestError.message || "Could not update seller subscription.";
      setError(message);
      notify.error("Could not update seller", message);
    } finally {
      setSubscriptionBusyId("");
    }
  }

  function editSellerSubscription(seller) {
    const current = seller.subscriptionPlan || {};
    setSubscriptionEditTarget(seller);
    setSubscriptionEditDraft({
      productListingLimit: String(current.productListingLimit ?? 1),
      imagesPerProduct: String(current.imagesPerProduct ?? 4),
      totalMarketplaceImages: String(current.totalMarketplaceImages ?? 100),
      businessSocialLinks: String(current.businessSocialLinks ?? 1),
      storeImages: String(current.storeImages ?? 1),
      productListingsEnabled: current.productListingsEnabled !== false,
      imagesPerProductEnabled: current.imagesPerProductEnabled !== false,
      storeImagesEnabled: current.storeImagesEnabled !== false,
      totalMarketplaceImagesEnabled:
        current.totalMarketplaceImagesEnabled !== false,
      businessSocialLinksEnabled: current.businessSocialLinksEnabled !== false,
      addDays: "0",
      addMonths: "0",
      note: "Individual seller subscription adjustment by administrator.",
    });
    setError("");
  }

  async function saveSellerSubscriptionEdit() {
    if (!subscriptionEditTarget) return;
    const d = subscriptionEditDraft;
    const numeric = [
      "productListingLimit",
      "imagesPerProduct",
      "totalMarketplaceImages",
      "businessSocialLinks",
      "storeImages",
      "addDays",
      "addMonths",
    ];
    if (
      numeric.some(
        (key) => !Number.isFinite(Number(d[key])) || Number(d[key]) < 0,
      )
    ) {
      setError(
        "Enter valid non-negative numbers for all subscription limits and extensions.",
      );
      return;
    }
    if (
      [
        "productListingLimit",
        "imagesPerProduct",
        "totalMarketplaceImages",
        "storeImages",
      ]
        .filter((key) => key !== "storeImages")
        .some((key) => Number(d[key]) < 1)
    ) {
      setError(
        "Product and total image limits must be at least 1. Store gallery images may be 0.",
      );
      return;
    }
    setSubscriptionBusyId(subscriptionEditTarget._id);
    setError("");
    setNotice("");
    try {
      await apiRequest(
        `marketplace-sellers/admin/${subscriptionEditTarget._id}/subscription`,
        {
          method: "PATCH",
          body: {
            action: "edit",
            ...Object.fromEntries(numeric.map((key) => [key, Number(d[key])])),
            productListingsEnabled: d.productListingsEnabled,
            imagesPerProductEnabled: d.imagesPerProductEnabled,
            storeImagesEnabled: d.storeImagesEnabled,
            totalMarketplaceImagesEnabled: d.totalMarketplaceImagesEnabled,
            businessSocialLinksEnabled: d.businessSocialLinksEnabled,
            note: d.note,
          },
        },
      );
      const successMessage = `${subscriptionEditTarget.businessName} subscription updated.`;
      setNotice(successMessage);
      notify.success("Subscription updated", successMessage);
      setSubscriptionEditTarget(null);
      await loadSellers();
    } catch (e) {
      const message = e.message || "Could not edit seller subscription.";
      setError(message);
      notify.error("Could not edit subscription", message);
    } finally {
      setSubscriptionBusyId("");
    }
  }

  async function confirmAdminAction() {
    if (!actionConfirm) return;
    const { type, seller } = actionConfirm;
    setActionConfirm(null);
    if (
      ["renew", "activate", "deactivate", "reactivate_visibility"].includes(
        type,
      )
    ) {
      await updateSubscription(seller, type);
    } else if (type === "restore") {
      await restoreApplication(seller);
    } else if (type === "save_edit") {
      await saveSellerSubscriptionEdit();
    }
  }

  const confirmationCopy = actionConfirm
    ? {
        renew: {
          title: "Confirm subscription renewal?",
          body: `You are about to renew ${actionConfirm.seller.businessName}'s subscription. Check the selected package and payment amount before continuing.`,
          button: "Confirm renewal",
          danger: false,
        },
        activate: {
          title: "Confirm payment and activate?",
          body: `This will activate ${actionConfirm.seller.businessName}'s seller subscription and make the approved shop visible on Kaduna Explorer after payment validation.`,
          button: "Confirm and activate",
          danger: false,
        },
        deactivate: {
          title: "Deactivate seller visibility?",
          body: `${actionConfirm.seller.businessName}'s shop will be hidden from Marketplace visitors. The seller can still use their dashboard and the paid subscription countdown will continue.`,
          button: "Deactivate visibility",
          danger: true,
        },
        reactivate_visibility: {
          title: "Reactivate seller visibility?",
          body: `${actionConfirm.seller.businessName}'s shop will become visible to Marketplace visitors again. The existing subscription dates will remain unchanged.`,
          button: "Reactivate visibility",
          danger: false,
        },
        restore: {
          title: "Restore this application?",
          body: `This will restore ${actionConfirm.seller.businessName}'s deleted seller application.`,
          button: "Restore application",
          danger: false,
        },
        save_edit: {
          title: "Save subscription changes?",
          body: `You are about to update the subscription allowances or duration for ${actionConfirm.seller?.businessName || "this seller"}. This change will be recorded in the seller's subscription history.`,
          button: "Save changes",
          danger: false,
        },
      }[actionConfirm.type]
    : null;

  return (
    <main className="mx-auto w-full max-w-none space-y-5 px-3 py-4 sm:px-6 sm:py-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[.18em] text-[#9A7624]">
            Marketplace management
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#18352A]">
            Seller applications
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Review Kaduna businesses, verify their details and check their
            pinned shop locations.
          </p>
        </div>
        <button
          type="button"
          onClick={loadSellers}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700"
        >
          <RefreshCw size={15} /> Refresh
        </button>
      </header>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        {[
          ["Total sellers", sellerAnalytics?.summary?.totalSellers ?? "—"],
          ["Approved", sellerAnalytics?.summary?.approvedSellers ?? "—"],
          ["Suspended", sellerAnalytics?.summary?.suspendedSellers ?? "—"],
          ["Stores", sellerAnalytics?.summary?.totalStores ?? "—"],
          ["Products", sellerAnalytics?.summary?.totalProducts ?? "—"],
          ["Reviews", sellerAnalytics?.summary?.totalReviews ?? "—"],
          ["Open reports", sellerAnalytics?.summary?.openReports ?? "—"],
        ].map(([label, value]) => (
          <div
            key={label}
            className="rounded-2xl border border-[#E8EDE8] bg-white p-4 shadow-sm"
          >
            <p className="text-xs font-semibold text-slate-500">{label}</p>
            <p className="mt-2 text-2xl font-black text-[#204B37]">
              {analyticsLoading ? "…" : value}
            </p>
          </div>
        ))}
      </section>

      {sellerAnalytics?.sellers?.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-[#E8EDE8] bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-4">
            <div>
              <h2 className="font-extrabold text-[#18352A]">
                Seller performance overview
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Store activity, products, customer reviews and unresolved
                reports across sellers.
              </p>
            </div>
            <span className="text-xs font-semibold text-slate-500">
              {sellerAnalytics.sellers.length} sellers
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1050px] text-left text-xs">
              <thead className="bg-[#F7F9F6] text-[10px] uppercase tracking-wider text-slate-500">
                <tr>
                  {[
                    "Seller",
                    "Status",
                    "Subscription",
                    "Stores",
                    "Products",
                    "Reviews",
                    "Views",
                    "Likes",
                    "Reports",
                  ].map((h) => (
                    <th key={h} className="px-4 py-3 font-bold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sellerAnalytics.sellers.map((seller) => (
                  <tr key={seller.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-800">
                        {seller.businessName}
                      </p>
                      <p className="mt-1 text-slate-500">
                        {seller.ownerName} · {seller.ownerEmail}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${seller.displayStatus === "Active" ? "bg-emerald-50 text-emerald-700" : seller.displayStatus === "Suspended" || seller.displayStatus === "Rejected" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700"}`}
                      >
                        {seller.displayStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold">{seller.planName}</p>
                      <p className="mt-1 text-slate-500">
                        {seller.subscriptionStatus}
                      </p>
                    </td>
                    <td className="px-4 py-3 tabular-nums">{seller.stores}</td>
                    <td className="px-4 py-3 tabular-nums">
                      {seller.publishedProducts}/{seller.products}
                    </td>
                    <td className="px-4 py-3 tabular-nums">{seller.reviews}</td>
                    <td className="px-4 py-3 tabular-nums">
                      {seller.views.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      {seller.likes.toLocaleString()}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={
                          seller.openReports
                            ? "rounded-full bg-red-50 px-2 py-1 font-bold text-red-700"
                            : "text-slate-500"
                        }
                      >
                        {seller.openReports}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {(error || notice) && (
        <div
          role="status"
          className={`rounded-xl px-4 py-3 text-sm ${error ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"}`}
        >
          {error || notice}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {statuses.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setStatus(item)}
            className={`rounded-full px-4 py-2 text-xs font-bold capitalize transition ${status === item ? "bg-[#204B37] text-white" : "border border-slate-200 bg-white text-slate-600 hover:border-[#8BA995]"}`}
          >
            {item}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex min-h-48 items-center justify-center gap-2 text-sm text-slate-500">
          <LoaderCircle className="animate-spin" size={20} /> Loading
          applications…
        </div>
      ) : sellers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-16 text-center">
          <Store className="mx-auto text-slate-400" size={30} />
          <h2 className="mt-3 font-bold text-slate-800">
            No {status === "all" ? "" : status} applications
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Seller applications will appear here when submitted.
          </p>
        </div>
      ) : (
        <div className="grid w-full grid-cols-1 gap-3">
          {sellers.map((seller) => {
            const point = coordinatesOf(seller);
            const owner = seller.owner || {};
            const isBusy = busyId === seller._id;
            const isRenewal = seller.subscriptionStatus === "active";
            const selectedRenewalPlan = subscriptionPlans.find(
              (plan) => String(plan._id) === String(selectedPlans[seller._id]),
            );
            const expectedPaymentPlan = isRenewal
              ? selectedRenewalPlan
              : seller.subscriptionPlan;
            const expectedPaymentAmount = Number(
              expectedPaymentPlan?.amount ?? 0,
            );
            const mapUrl = point
              ? `https://www.google.com/maps?q=${point.latitude},${point.longitude}&output=embed`
              : "";
            const directionsUrl = point
              ? `https://www.google.com/maps/dir/?api=1&destination=${point.latitude},${point.longitude}`
              : "";
            return (
              <article
                key={seller._id}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 p-4 sm:p-5">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#F5F0D9] text-[#80691F]">
                      <Building2 size={20} />
                    </span>
                    <div className="min-w-0">
                      <h2 className="break-words text-base font-extrabold text-[#18352A]">
                        {seller.businessName}
                      </h2>
                      <p className="mt-1 text-xs text-slate-500">
                        {seller.category} · {seller.city}, Kaduna
                      </p>
                      {status === "deleted" && seller.permanentDeleteAt && (
                        <p className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-2 py-1 font-mono text-[11px] font-bold text-amber-800">
                          <Trash2 size={12} /> Permanently deletes in{" "}
                          {timeRemaining(seller.permanentDeleteAt)}
                        </p>
                      )}
                      <p className="mt-1 text-xs text-slate-500">
                        Applicant: {owner.name || "User"}{" "}
                        {owner.email ? `· ${owner.email}` : ""}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wide ${seller.status === "approved" ? "bg-emerald-100 text-emerald-800" : seller.status === "rejected" ? "bg-rose-100 text-rose-700" : seller.status === "suspended" ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-800"}`}
                  >
                    {seller.status === "approved" ? (
                      <CheckCircle2 size={13} />
                    ) : seller.status === "rejected" ||
                      seller.status === "suspended" ? (
                      <XCircle size={13} />
                    ) : (
                      <AlertTriangle size={13} />
                    )}
                    {seller.status}
                  </span>
                </div>

                <div className="border-b border-slate-100 bg-[#fbfaf5] p-4 sm:px-5">
                  {seller.subscriptionStatus === "paused" ||
                  seller.isStoreVisible === false ||
                  seller.subscriptionStatus === "expired" ? (
                    <div
                      className={`mb-3 rounded-xl border px-4 py-3 shadow-sm ${seller.subscriptionStatus === "paused" ? "border-amber-200 bg-amber-50" : seller.isStoreVisible === false ? "border-slate-200 bg-slate-100" : "border-rose-200 bg-rose-50"}`}
                    >
                      <p
                        className={`text-[10px] font-black uppercase tracking-[.16em] ${seller.subscriptionStatus === "paused" ? "text-amber-800" : seller.isStoreVisible === false ? "text-slate-700" : "text-rose-800"}`}
                      >
                        {seller.subscriptionStatus === "paused"
                          ? "Subscription paused"
                          : seller.isStoreVisible === false
                            ? "Seller visibility deactivated"
                            : "Seller subscription expired"}
                      </p>
                      <p
                        className={`mt-1 text-xs leading-5 ${seller.subscriptionStatus === "paused" ? "text-amber-900/80" : seller.isStoreVisible === false ? "text-slate-600" : "text-rose-900/80"}`}
                      >
                        {seller.subscriptionStatus === "paused"
                          ? `Remaining paid days are preserved while ${seller.subscriptionPausedReason === "suspension" ? "the seller is suspended" : "requested corrections are reviewed"}.`
                          : seller.isStoreVisible === false
                            ? "The store is hidden from customers. The seller can still use the dashboard and the subscription countdown continues."
                            : "The paid subscription period has ended. Confirm a renewal to restore subscription access."}
                      </p>
                    </div>
                  ) : null}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-extrabold text-[#18352A]">
                      <CreditCard size={16} /> Seller subscription
                    </div>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-black uppercase tracking-wide ${seller.subscriptionStatus === "active" ? "bg-emerald-100 text-emerald-800" : seller.subscriptionStatus === "paused" ? "bg-amber-100 text-amber-800" : seller.subscriptionStatus === "expired" || seller.subscriptionStatus === "deactivated" ? "bg-rose-100 text-rose-700" : "bg-slate-100 text-slate-700"}`}
                    >
                      {seller.subscriptionStatus === "active" ? (
                        <CheckCircle2 size={12} />
                      ) : seller.subscriptionStatus === "paused" ? (
                        <AlertTriangle size={12} />
                      ) : seller.subscriptionStatus === "expired" ||
                        seller.subscriptionStatus === "deactivated" ? (
                        <XCircle size={12} />
                      ) : (
                        <CreditCard size={12} />
                      )}
                      {seller.subscriptionStatus === "active"
                        ? "Subscription active"
                        : seller.subscriptionStatus === "paused"
                          ? "Subscription paused"
                          : seller.subscriptionStatus === "expired"
                            ? "Subscription expired"
                            : seller.subscriptionStatus === "deactivated"
                              ? "Subscription inactive"
                              : "Awaiting payment"}
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-[11px] text-slate-600 sm:grid-cols-3">
                    {[
                      ["Product listings", "productListingLimit"],
                      ["Images per product", "imagesPerProduct"],
                      ["Store images", "storeImages"],
                      ["Total Marketplace images", "totalMarketplaceImages"],
                      ["Business social links", "businessSocialLinks"],
                    ].map(([label, key]) => (
                      <p key={key}>
                        {label}
                        <strong className="ml-1 text-[#18352A]">
                          {seller.subscriptionPlan?.[key] ?? "—"}
                        </strong>
                      </p>
                    ))}
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 text-xs text-slate-600 sm:grid-cols-4">
                    <p>
                      Package:{" "}
                      <strong>
                        {seller.subscriptionPlan?.name || "Not selected"}
                      </strong>
                    </p>
                    <p>
                      Payment:{" "}
                      <strong>
                        {seller.paymentStatus || "awaiting_payment"}
                      </strong>
                    </p>
                    <p>
                      Starts:{" "}
                      <strong>
                        {seller.subscriptionStartedAt
                          ? new Date(
                              seller.subscriptionStartedAt,
                            ).toLocaleString("en-NG")
                          : "Not activated"}
                      </strong>
                    </p>
                    <p>
                      Expires:{" "}
                      <strong>
                        {seller.subscriptionExpiresAt
                          ? new Date(
                              seller.subscriptionExpiresAt,
                            ).toLocaleString("en-NG")
                          : "Not activated"}
                      </strong>
                    </p>
                    <p>
                      Store visibility:{" "}
                      <strong
                        className={
                          isSellerPubliclyVisible(seller)
                            ? "text-emerald-700"
                            : "text-rose-700"
                        }
                      >
                        {isSellerPubliclyVisible(seller)
                          ? "Visible to customers"
                          : seller.isStoreVisible === false
                            ? "Hidden by administrator"
                            : seller.status !== "approved"
                              ? "Hidden while application is not approved"
                              : "Not public · subscription inactive"}
                      </strong>
                    </p>
                  </div>
                  {getSubscriptionUsage(seller) && (
                    <div
                      className={`mt-4 rounded-2xl border p-4 shadow-sm ${seller.subscriptionStatus === "paused" ? "border-amber-200 bg-gradient-to-br from-white to-amber-50" : seller.subscriptionStatus === "expired" ? "border-rose-200 bg-gradient-to-br from-white to-rose-50" : "border-emerald-100 bg-gradient-to-br from-white to-emerald-50/70"}`}
                    >
                      {(() => {
                        const usage = getSubscriptionUsage(seller);
                        const paused = seller.subscriptionStatus === "paused";
                        const expired = seller.subscriptionStatus === "expired";
                        const stateTone = paused
                          ? "amber"
                          : expired
                            ? "rose"
                            : "emerald";
                        return (
                          <>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <p
                                  className={`text-[10px] font-black uppercase tracking-[.16em] ${stateTone === "amber" ? "text-amber-800" : stateTone === "rose" ? "text-rose-800" : "text-emerald-800"}`}
                                >
                                  Subscription usage
                                </p>
                                <p className="mt-1 text-sm font-extrabold text-[#18352A]">
                                  {usage.daysUsed} days{" "}
                                  <span className="font-medium text-slate-500">
                                    out of {usage.totalDays} days
                                  </span>
                                </p>
                              </div>
                              <div
                                className={`rounded-xl px-3 py-2 text-right ${stateTone === "amber" ? "bg-amber-100" : stateTone === "rose" ? "bg-rose-100" : "bg-emerald-100"}`}
                              >
                                <p
                                  className={`text-xl font-black leading-none ${stateTone === "amber" ? "text-amber-800" : stateTone === "rose" ? "text-rose-800" : "text-emerald-800"}`}
                                >
                                  {usage.daysRemaining}
                                </p>
                                <p
                                  className={`mt-1 text-[10px] font-bold uppercase tracking-wide ${stateTone === "amber" ? "text-amber-700" : stateTone === "rose" ? "text-rose-700" : "text-emerald-700"}`}
                                >
                                  Days remaining
                                </p>
                              </div>
                            </div>
                            <div
                              className={`mt-3 h-2.5 overflow-hidden rounded-full ${stateTone === "amber" ? "bg-amber-100" : stateTone === "rose" ? "bg-rose-100" : "bg-emerald-100"}`}
                            >
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${expired ? "bg-rose-600" : paused ? "bg-amber-500" : "bg-gradient-to-r from-[#D6A638] to-[#204B37]"}`}
                                style={{ width: `${usage.percentUsed}%` }}
                              />
                            </div>
                            <div className="mt-1.5 flex justify-between text-[10px] font-semibold text-slate-500">
                              <span>{usage.percentUsed.toFixed(1)}% used</span>
                              <span>
                                {(100 - usage.percentUsed).toFixed(1)}%
                                remaining
                              </span>
                            </div>
                            {paused && (
                              <p className="mt-2 text-[11px] font-semibold text-amber-800">
                                Countdown paused · remaining days will resume
                                after the seller is restored.
                              </p>
                            )}
                          </>
                        );
                      })()}
                    </div>
                  )}
                  {seller.subscriptionStatus === "expired" &&
                  seller.subscriptionTransitionEndsAt &&
                  new Date(seller.subscriptionTransitionEndsAt) > new Date() ? (
                    <p className="mt-2 rounded-lg bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">
                      One-hour unavailable transition is in progress. Public
                      shop visibility ends at{" "}
                      {new Date(
                        seller.subscriptionTransitionEndsAt,
                      ).toLocaleTimeString("en-NG")}
                      .
                    </p>
                  ) : null}
                  {seller.status === "approved" && (
                    <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-[minmax(180px,1fr)_minmax(130px,.65fr)_minmax(150px,.75fr)_minmax(160px,.8fr)_auto_auto]">
                      {isRenewal ? (
                        <select
                          aria-label={`Renewal package for ${seller.businessName}`}
                          value={selectedPlans[seller._id] || ""}
                          onChange={(e) => {
                            setSelectedPlans((v) => ({
                              ...v,
                              [seller._id]: e.target.value,
                            }));
                            setRenewalPrepared((v) => ({
                              ...v,
                              [seller._id]: true,
                            }));
                          }}
                          className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-700"
                        >
                          <option value="">Select renewal package</option>
                          {subscriptionPlans
                            .filter(
                              (plan) =>
                                plan.isActive && plan.availableForRenewal,
                            )
                            .map((plan) => (
                              <option key={plan._id} value={plan._id}>
                                {plan.name} · ₦
                                {Number(plan.amount).toLocaleString("en-NG")} ·{" "}
                                {plan.durationMonths ||
                                  Math.round(
                                    (plan.durationDays || 30) / 30,
                                  )}{" "}
                                month(s)
                              </option>
                            ))}
                        </select>
                      ) : (
                        <div className="flex min-h-10 flex-col justify-center rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs text-emerald-900">
                          <span className="font-extrabold">
                            {seller.subscriptionPlan?.name ||
                              "No package selected"}
                          </span>
                          <span className="text-[11px]">
                            Application package · ₦
                            {Number(
                              seller.subscriptionPlan?.amount || 0,
                            ).toLocaleString("en-NG")}
                          </span>
                        </div>
                      )}
                      <div className="flex min-h-10 flex-col justify-center rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700">
                        <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                          Expected payment
                        </span>
                        <strong className="text-sm text-[#18352A]">
                          ₦{expectedPaymentAmount.toLocaleString("en-NG")}
                        </strong>
                      </div>
                      <input
                        aria-label={`Actual amount received from ${seller.businessName}`}
                        type="number"
                        min="0"
                        step="0.01"
                        inputMode="decimal"
                        value={amountReceived[seller._id] ?? ""}
                        onChange={(e) => {
                          setAmountReceived((v) => ({
                            ...v,
                            [seller._id]: e.target.value,
                          }));
                          if (seller.subscriptionStatus === "active") {
                            setRenewalPrepared((v) => ({
                              ...v,
                              [seller._id]: true,
                            }));
                          }
                        }}
                        placeholder="Amount received (₦)"
                        className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs"
                      />
                      <button
                        type="button"
                        disabled={
                          subscriptionBusyId === seller._id ||
                          !subscriptionPlans.length ||
                          (seller.paymentStatus === "payment_confirmed" &&
                            seller.subscriptionStatus === "active" &&
                            !renewalPrepared[seller._id])
                        }
                        onClick={() =>
                          setActionConfirm({
                            type:
                              seller.subscriptionStatus === "active"
                                ? "renew"
                                : "activate",
                            seller,
                          })
                        }
                        className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-extrabold text-white shadow-sm transition disabled:cursor-not-allowed disabled:opacity-70 ${seller.paymentStatus === "payment_confirmed" && seller.subscriptionStatus === "active" && !renewalPrepared[seller._id] ? "bg-emerald-600" : "bg-amber-600 hover:bg-amber-700"}`}
                      >
                        {subscriptionBusyId === seller._id ? (
                          <LoaderCircle size={14} className="animate-spin" />
                        ) : seller.paymentStatus === "payment_confirmed" &&
                          seller.subscriptionStatus === "active" &&
                          !renewalPrepared[seller._id] ? (
                          <CheckCircle2 size={14} />
                        ) : (
                          <CreditCard size={14} />
                        )}{" "}
                        {seller.paymentStatus === "payment_confirmed" &&
                        seller.subscriptionStatus === "active" &&
                        !renewalPrepared[seller._id]
                          ? "Payment confirmed"
                          : seller.subscriptionStatus === "active"
                            ? "Confirm renewal"
                            : "Confirm payment & activate"}
                      </button>
                      <button
                        type="button"
                        disabled={subscriptionBusyId === seller._id}
                        onClick={() =>
                          setActionConfirm({
                            type:
                              seller.isStoreVisible === false
                                ? "reactivate_visibility"
                                : "deactivate",
                            seller,
                          })
                        }
                        className={`min-h-10 rounded-lg border px-3 text-xs font-bold transition disabled:opacity-50 ${seller.isStoreVisible === false ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100" : "border-rose-200 bg-white text-rose-700 hover:bg-rose-50"}`}
                      >
                        {seller.isStoreVisible === false
                          ? "Reactivate seller visibility"
                          : "Deactivate seller visibility"}
                      </button>
                      {seller.subscriptionStatus === "active" && (
                        <button
                          type="button"
                          disabled={subscriptionBusyId === seller._id}
                          onClick={() => editSellerSubscription(seller)}
                          className="min-h-10 rounded-lg border border-[#D8B44D] bg-[#FFF8E6] px-3 text-xs font-extrabold text-[#72520B] disabled:opacity-50"
                        >
                          Edit subscription
                        </button>
                      )}
                    </div>
                  )}
                  {seller.status !== "approved" ? (
                    <p className="mt-2 text-xs text-slate-500">
                      Approve the business first. Subscription activation is
                      unavailable until verification is approved.
                    </p>
                  ) : null}
                  {Array.isArray(seller.subscriptionHistory) &&
                  seller.subscriptionHistory.length ? (
                    <details className="mt-3 rounded-lg border border-slate-200 bg-white px-3 py-2">
                      <summary className="cursor-pointer text-xs font-bold text-slate-700">
                        Subscription history (
                        {seller.subscriptionHistory.length})
                      </summary>
                      <div className="mt-2 space-y-2">
                        {[...seller.subscriptionHistory]
                          .reverse()
                          .map((entry, index) => (
                            <div
                              key={`${entry._id || entry.performedAt}-${index}`}
                              className="border-t border-slate-100 pt-2 text-[11px] text-slate-600"
                            >
                              <strong className="text-slate-800">
                                {entry.action?.replaceAll("_", " ")}
                              </strong>{" "}
                              · {entry.planName || "Subscription"} ·{" "}
                              {entry.amount
                                ? `₦${Number(entry.amount).toLocaleString("en-NG")}`
                                : ""}
                              <span className="block">
                                {entry.performedAt
                                  ? new Date(entry.performedAt).toLocaleString(
                                      "en-NG",
                                    )
                                  : ""}{" "}
                                {entry.note ? `· ${entry.note}` : ""}
                              </span>
                            </div>
                          ))}
                      </div>
                    </details>
                  ) : null}
                </div>

                <div className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_minmax(260px,340px)]">
                  <div className="space-y-3">
                    <p className="text-sm leading-6 text-slate-600">
                      {seller.businessDescription}
                    </p>
                    <div className="grid gap-2 text-xs text-slate-600 sm:grid-cols-2">
                      <p>
                        <strong className="text-slate-800">Address:</strong>{" "}
                        {seller.address}
                      </p>
                      <p>
                        <strong className="text-slate-800">LGA:</strong>{" "}
                        {seller.lga || "Not provided"}
                      </p>
                      <p>
                        <strong className="text-slate-800">CAC:</strong>{" "}
                        {seller.cacRegistrationNumber || "Not provided"}
                      </p>
                      <p>
                        <strong className="text-slate-800">
                          Phone (private):
                        </strong>{" "}
                        {seller.contactPhone}
                      </p>
                      {seller.contactEmail && (
                        <p>
                          <strong className="text-slate-800">Email:</strong>{" "}
                          {seller.contactEmail}
                        </p>
                      )}
                      {seller.applicationNote && (
                        <p className="sm:col-span-2">
                          <strong className="text-slate-800">Note:</strong>{" "}
                          {seller.applicationNote}
                        </p>
                      )}
                    </div>
                    {!seller.applicationDeletedAt &&
                      ["pending", "rejected"].includes(seller.status) && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-2 sm:gap-2">
                          {seller.status === "pending" && (
                            <>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => openReview(seller, "approve")}
                                className="inline-flex min-h-9 items-center justify-center gap-1 rounded-lg bg-[#204B37] px-2.5 py-2 text-[10px] font-bold leading-tight text-white transition hover:bg-[#173B2A] disabled:opacity-50 sm:gap-2 sm:rounded-xl sm:px-4 sm:text-xs"
                              >
                                <CheckCircle2
                                  size={13}
                                  className="shrink-0 sm:h-[15px] sm:w-[15px]"
                                />
                                Approve seller
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => openReview(seller, "reject")}
                                className="inline-flex min-h-9 items-center justify-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-2 text-[10px] font-bold leading-tight text-rose-700 transition hover:bg-rose-50 disabled:opacity-50 sm:gap-2 sm:rounded-xl sm:px-4 sm:text-xs"
                              >
                                <XCircle
                                  size={13}
                                  className="shrink-0 sm:h-[15px] sm:w-[15px]"
                                />
                                Reject
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setDeleteTarget(seller)}
                            className="inline-flex min-h-9 items-center justify-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-2 text-[10px] font-bold leading-tight text-rose-700 transition hover:border-rose-300 hover:bg-rose-50 disabled:opacity-50 sm:gap-2 sm:rounded-xl sm:px-3 sm:text-xs"
                          >
                            <Trash2
                              size={13}
                              className="shrink-0 sm:h-[14px] sm:w-[14px]"
                            />
                            Delete application
                          </button>
                          {isBusy && (
                            <LoaderCircle
                              size={16}
                              className="animate-spin text-slate-400"
                            />
                          )}
                        </div>
                      )}
                    {status === "deleted" && (
                      <div className="flex items-center justify-between gap-3 pt-2">
                        <p className="text-xs text-slate-500">
                          Only administrators can see this recovery timer.
                        </p>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            setActionConfirm({ type: "restore", seller })
                          }
                          className="inline-flex min-h-9 items-center gap-2 rounded-lg bg-[#204B37] px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
                        >
                          <RefreshCw size={13} /> Restore application
                        </button>
                      </div>
                    )}
                    {seller.status === "suspended" && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <p className="w-full text-xs text-amber-700">
                          Seller access is suspended. The seller has been
                          notified by email and in-app notification.
                        </p>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => openReview(seller, "reinstate")}
                          className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#204B37] px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50"
                        >
                          <CheckCircle2 size={15} /> Reinstate seller
                        </button>
                      </div>
                    )}
                    {seller.status === "approved" && (
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="inline-flex items-center gap-2 text-xs font-bold text-emerald-700">
                          <BadgeCheck size={15} /> Business approved
                        </p>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => openReview(seller, "suspend")}
                          className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-bold text-rose-700 disabled:opacity-50"
                        >
                          <AlertTriangle size={14} /> Suspend seller
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            openReview(seller, "request_reapplication")
                          }
                          className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800 disabled:opacity-50"
                        >
                          <RefreshCw size={14} /> Request corrections
                        </button>
                      </div>
                    )}
                  </div>

                  <aside className="min-w-0 self-start overflow-hidden rounded-xl border border-slate-200 bg-white">
                    <div className="grid grid-cols-2 gap-1 border-b border-slate-100 bg-slate-50 p-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setSellerEvidenceViews((current) => ({
                            ...current,
                            [seller._id]: "map",
                          }))
                        }
                        className={`inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-bold transition ${(sellerEvidenceViews[seller._id] || "map") === "map" ? "bg-[#204B37] text-white shadow-sm" : "text-slate-600 hover:bg-white"}`}
                      >
                        <MapPin size={14} /> Map
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setSellerEvidenceViews((current) => ({
                            ...current,
                            [seller._id]: "photos",
                          }))
                        }
                        className={`inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-bold transition ${(sellerEvidenceViews[seller._id] || "map") === "photos" ? "bg-[#204B37] text-white shadow-sm" : "text-slate-600 hover:bg-white"}`}
                      >
                        <Building2 size={14} /> Photos (
                        {seller.verificationPhotoUrls?.length || 0})
                      </button>
                    </div>
                    {(sellerEvidenceViews[seller._id] || "map") === "map" ? (
                      <div className="p-2.5">
                        {point ? (
                          <>
                            <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                              <iframe
                                title={`Map location for ${seller.businessName}`}
                                src={mapUrl}
                                width="100%"
                                height="170"
                                loading="lazy"
                                referrerPolicy="no-referrer-when-downgrade"
                                className="block w-full"
                              />
                            </div>
                            <p className="mt-2 font-mono text-[10px] text-slate-500">
                              {point.latitude.toFixed(6)},{" "}
                              {point.longitude.toFixed(6)}
                            </p>
                            <a
                              href={directionsUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="mt-1.5 inline-flex items-center gap-1 text-xs font-bold text-[#176B48]"
                            >
                              Get directions <ExternalLink size={12} />
                            </a>
                          </>
                        ) : (
                          <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
                            No map coordinates were submitted with this
                            application.
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="p-2.5">
                        {Array.isArray(seller.verificationPhotoUrls) &&
                        seller.verificationPhotoUrls.length ? (
                          <div className="grid grid-cols-2 gap-2">
                            {seller.verificationPhotoUrls.map(
                              (photo, index) => (
                                <button
                                  key={`${photo.url}-${index}`}
                                  type="button"
                                  onClick={() =>
                                    setPhotoViewer({
                                      photos: seller.verificationPhotoUrls,
                                      index,
                                      businessName: seller.businessName,
                                    })
                                  }
                                  aria-label={`View verification photo ${index + 1} of ${seller.businessName}`}
                                  className="group block min-w-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-50 text-left transition hover:border-[#6D9A7C] hover:shadow-md focus:outline-none focus:ring-2 focus:ring-[#28563C] focus:ring-offset-2"
                                >
                                  <img
                                    src={photo.url}
                                    alt={`Private shop verification ${index + 1}`}
                                    className="aspect-square w-full object-cover transition duration-300 group-hover:scale-[1.04]"
                                    loading="lazy"
                                  />
                                  <span className="block px-2 py-1.5 text-[10px] font-semibold text-[#28563C]">
                                    View photo {index + 1}
                                  </span>
                                </button>
                              ),
                            )}
                          </div>
                        ) : (
                          <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
                            No shop verification photos uploaded.
                          </p>
                        )}
                        <p className="mt-2 text-[10px] text-slate-500">
                          Private photos · visible to administrators only
                        </p>
                      </div>
                    )}
                  </aside>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {actionConfirm && confirmationCopy && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center overflow-y-auto bg-[#10251d]/60 px-4 py-6 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !subscriptionBusyId)
              setActionConfirm(null);
          }}
          role="presentation"
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="seller-action-confirm-title"
            className="my-auto w-full max-w-md overflow-hidden rounded-[26px] border border-white/70 bg-white shadow-[0_24px_90px_rgba(8,28,19,.3)]"
          >
            <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4">
              <span
                className={`grid h-10 w-10 place-items-center rounded-xl ${confirmationCopy.danger ? "bg-rose-50 text-rose-600" : "bg-[#F5F0D9] text-[#80691F]"}`}
              >
                {confirmationCopy.danger ? (
                  <AlertTriangle size={19} />
                ) : (
                  <CheckCircle2 size={19} />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-extrabold uppercase tracking-[.16em] text-[#9A7624]">
                  Please confirm
                </p>
                <h2
                  id="seller-action-confirm-title"
                  className="text-base font-extrabold text-[#18352A]"
                >
                  {confirmationCopy.title}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close confirmation"
                disabled={Boolean(subscriptionBusyId)}
                onClick={() => setActionConfirm(null)}
                className="grid h-9 w-9 place-items-center rounded-full text-slate-400 hover:bg-slate-100 disabled:opacity-40"
              >
                <X size={18} />
              </button>
            </div>
            <div className="px-5 py-5">
              <p className="text-sm leading-6 text-slate-600">
                {confirmationCopy.body}
              </p>
              <div className="mt-6 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={Boolean(subscriptionBusyId)}
                  onClick={() => setActionConfirm(null)}
                  className="min-h-11 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={Boolean(subscriptionBusyId)}
                  onClick={confirmAdminAction}
                  className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-extrabold text-white disabled:opacity-50 ${confirmationCopy.danger ? "bg-rose-600 hover:bg-rose-700" : "bg-[#204B37] hover:bg-[#173B2A]"}`}
                >
                  {subscriptionBusyId ? (
                    <LoaderCircle size={15} className="animate-spin" />
                  ) : null}
                  {confirmationCopy.button}
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      {deleteTarget && (
        <div
          className="fixed inset-0 z-[110] flex items-end justify-center bg-[#10251d]/55 px-3 pb-3 pt-8 backdrop-blur-sm sm:items-center sm:p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !busyId)
              setDeleteTarget(null);
          }}
          role="presentation"
        >
          <section
            aria-labelledby="delete-seller-title"
            aria-modal="true"
            role="dialog"
            className="w-full max-w-md overflow-hidden rounded-[24px] border border-white/70 bg-white shadow-[0_24px_90px_rgba(8,28,19,.28)]"
          >
            <div className="p-5 sm:p-6">
              <div className="flex items-start gap-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-rose-50 text-rose-600">
                  <Trash2 size={20} />
                </span>
                <div className="min-w-0">
                  <h2
                    id="delete-seller-title"
                    className="text-base font-extrabold text-[#18352A] sm:text-lg"
                  >
                    Delete seller application?
                  </h2>
                  <p className="mt-1 text-sm leading-6 text-slate-500">
                    Remove{" "}
                    <strong className="text-slate-700">
                      {deleteTarget.businessName}
                    </strong>
                    's application? The seller will be notified and can apply
                    again using the same account. Existing application and
                    subscription history will be retained.
                  </p>
                </div>
              </div>
              <div className="mt-6 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={Boolean(busyId)}
                  onClick={() => setDeleteTarget(null)}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={Boolean(busyId)}
                  onClick={deleteApplication}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 text-sm font-extrabold text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {busyId === deleteTarget._id ? (
                    <LoaderCircle size={16} className="animate-spin" />
                  ) : (
                    <Trash2 size={15} />
                  )}
                  {busyId === deleteTarget._id
                    ? "Deleting…"
                    : "Delete application"}
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      {subscriptionEditTarget && (
        <div
          className="fixed inset-0 z-[105] flex items-center justify-center bg-slate-950/50 p-3 backdrop-blur-[2px] sm:p-5"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !subscriptionBusyId)
              setSubscriptionEditTarget(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="seller-subscription-edit-title"
            className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-white/70 bg-white shadow-2xl"
          >
            <div className="border-b border-slate-100 px-5 py-4">
              <p className="text-[10px] font-extrabold uppercase tracking-[.16em] text-amber-700">
                Individual subscription adjustment
              </p>
              <h2
                id="seller-subscription-edit-title"
                className="mt-1 text-lg font-extrabold text-[#18352A]"
              >
                Edit {subscriptionEditTarget.businessName}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Changes apply to this seller only and do not change the package
                for other sellers.
              </p>
            </div>
            <div className="space-y-4 overflow-y-auto px-5 py-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {[
                  ["Product listings", "productListingLimit"],
                  ["Images per product", "imagesPerProduct"],
                  ["Total Marketplace images", "totalMarketplaceImages"],
                  ["Business social links", "businessSocialLinks"],
                  ["Store images", "storeImages"],
                  ["Add days", "addDays"],
                  ["Add months", "addMonths"],
                ].map(([label, key]) => (
                  <label
                    key={key}
                    className="text-[11px] font-semibold text-slate-600"
                  >
                    {label}
                    <input
                      type="number"
                      min="0"
                      value={subscriptionEditDraft[key] ?? "0"}
                      onChange={(e) =>
                        setSubscriptionEditDraft((d) => ({
                          ...d,
                          [key]: e.target.value,
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-bold text-[#18352A] focus:border-[#73947f] focus:outline-none"
                    />
                  </label>
                ))}
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {[
                  ["Product listings included", "productListingsEnabled"],
                  ["Images per product included", "imagesPerProductEnabled"],
                  ["Store images included", "storeImagesEnabled"],
                  [
                    "Total Marketplace images included",
                    "totalMarketplaceImagesEnabled",
                  ],
                  [
                    "Business social links included",
                    "businessSocialLinksEnabled",
                  ],
                ].map(([label, key]) => (
                  <label
                    key={key}
                    className="flex items-center gap-2 rounded-lg border border-slate-200 p-2.5 text-[11px] font-semibold text-slate-600"
                  >
                    <input
                      type="checkbox"
                      checked={subscriptionEditDraft[key] !== false}
                      onChange={(e) =>
                        setSubscriptionEditDraft((d) => ({
                          ...d,
                          [key]: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 accent-[#204B37]"
                    />
                    {label}
                  </label>
                ))}
              </div>
              <p className="rounded-lg bg-[#f7f9f6] p-3 text-[11px] leading-5 text-slate-500">
                The cover photo counts as 1 image. For example, 4 images per
                product means 1 cover image plus 3 additional images. Extending
                days or months adjusts the current expiry date.
              </p>
              <label className="block text-[11px] font-semibold text-slate-600">
                Admin note
                <textarea
                  rows={2}
                  value={subscriptionEditDraft.note || ""}
                  onChange={(e) =>
                    setSubscriptionEditDraft((d) => ({
                      ...d,
                      note: e.target.value,
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-100 bg-[#fbfcfa] px-5 py-3">
              <button
                type="button"
                disabled={Boolean(subscriptionBusyId)}
                onClick={() => setSubscriptionEditTarget(null)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={Boolean(subscriptionBusyId)}
                onClick={() =>
                  setActionConfirm({
                    type: "save_edit",
                    seller: subscriptionEditTarget,
                  })
                }
                className="rounded-lg bg-[#204B37] px-4 py-2.5 text-xs font-extrabold text-white disabled:opacity-50"
              >
                {subscriptionBusyId ? "Saving…" : "Save changes"}
              </button>
            </div>
          </section>
        </div>
      )}
      {reviewTarget && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-[#10251d]/55 px-4 py-8 backdrop-blur-md"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeReview();
          }}
          role="presentation"
        >
          <section
            aria-labelledby="seller-review-title"
            aria-modal="true"
            className="my-auto w-full max-w-md overflow-hidden rounded-[26px] border border-white/70 bg-white shadow-[0_24px_90px_rgba(8,28,19,.28)]"
            role="dialog"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <span
                  className={`grid h-9 w-9 place-items-center rounded-xl ${reviewTarget.action === "reject" ? "bg-rose-50 text-rose-600" : "bg-emerald-50 text-emerald-700"}`}
                >
                  {reviewTarget.action === "reject" ? (
                    <AlertTriangle size={18} />
                  ) : (
                    <BadgeCheck size={18} />
                  )}
                </span>
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[.16em] text-[#9A7624]">
                    Marketplace review
                  </p>
                  <p className="text-sm font-extrabold text-[#18352A]">
                    Confirm your decision
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close dialog"
                onClick={closeReview}
                disabled={Boolean(busyId)}
                className="grid h-9 w-9 place-items-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40"
              >
                <X size={18} />
              </button>
            </div>

            <div className="px-5 pb-5 pt-6">
              <div className="text-center">
                <div
                  className={`mx-auto grid h-14 w-14 place-items-center rounded-2xl ${reviewTarget.action === "reject" ? "bg-rose-50 text-rose-600" : "bg-emerald-50 text-emerald-700"}`}
                >
                  {reviewTarget.action === "reject" ? (
                    <XCircle size={27} />
                  ) : (
                    <CheckCircle2 size={27} />
                  )}
                </div>
                <h2
                  id="seller-review-title"
                  className="mt-4 text-xl font-extrabold tracking-tight text-[#18352A]"
                >
                  {
                    {
                      reject: "Reject this application?",
                      suspend: "Suspend this seller?",
                      reinstate: "Reinstate this seller?",
                      approve: "Approve this seller?",
                      request_reapplication:
                        "Request corrections and return to Pending?",
                    }[reviewTarget.action]
                  }
                </h2>
                <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-500">
                  {
                    {
                      reject: `You're about to reject ${reviewTarget.seller.businessName}'s application. The seller will receive your reason and can correct and resubmit.`,
                      suspend: `You're about to suspend ${reviewTarget.seller.businessName}. Their store will be hidden and any remaining paid subscription time will be paused.`,
                      reinstate: `You're about to restore seller access for ${reviewTarget.seller.businessName}. Any preserved subscription time will resume.`,
                      approve: `You're about to approve ${reviewTarget.seller.businessName}. This grants access to the seller workspace.`,
                      request_reapplication: `This will temporarily hide ${reviewTarget.seller.businessName}'s shop and return the application to Pending. The seller can edit their details and submit them for review again. Any remaining paid subscription time will be paused until the corrected application is approved.`,
                    }[reviewTarget.action]
                  }
                </p>
              </div>

              <label className="mt-6 block">
                <span className="mb-2 block text-xs font-extrabold text-slate-700">
                  {reviewTarget.action === "reject"
                    ? "Reason for rejection"
                    : reviewTarget.action === "suspend"
                      ? "Reason for suspension"
                      : reviewTarget.action === "request_reapplication"
                        ? "Corrections required"
                        : "Admin note"}
                  {["reject", "suspend", "request_reapplication"].includes(
                    reviewTarget.action,
                  ) ? (
                    <span className="ml-1 font-medium text-rose-600">
                      (required)
                    </span>
                  ) : (
                    <span className="ml-1 font-medium text-slate-400">
                      (optional)
                    </span>
                  )}
                </span>
                <textarea
                  value={adminNote}
                  onChange={(event) => setAdminNote(event.target.value)}
                  rows={4}
                  maxLength={1000}
                  placeholder={
                    reviewTarget.action === "reject"
                      ? "Explain why the application is being rejected..."
                      : reviewTarget.action === "suspend"
                        ? "Explain why seller access is being suspended..."
                        : reviewTarget.action === "request_reapplication"
                          ? "List the business details the seller must correct..."
                          : "Add an optional note for the seller..."
                  }
                  className="w-full resize-y rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3 text-sm leading-6 text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-[#6D9A7C] focus:bg-white focus:ring-4 focus:ring-[#204B37]/10"
                />
                <span className="mt-1.5 block text-right text-[10px] text-slate-400">
                  {adminNote.length}/1000
                </span>
              </label>

              <div className="mt-5 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={closeReview}
                  disabled={Boolean(busyId)}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={submitReview}
                  disabled={
                    Boolean(busyId) ||
                    (["reject", "suspend", "request_reapplication"].includes(
                      reviewTarget.action,
                    ) &&
                      !adminNote.trim())
                  }
                  className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-extrabold text-white shadow-sm transition disabled:cursor-not-allowed disabled:opacity-60 ${["reject", "suspend"].includes(reviewTarget.action) ? "bg-rose-600 hover:bg-rose-700" : reviewTarget.action === "request_reapplication" ? "bg-amber-600 hover:bg-amber-700" : "bg-[#204B37] hover:bg-[#173B2A]"}`}
                >
                  {busyId ? (
                    <LoaderCircle size={16} className="animate-spin" />
                  ) : null}
                  {busyId
                    ? "Processing..."
                    : {
                        reject: "Reject application",
                        suspend: "Suspend seller",
                        reinstate: "Reinstate seller",
                        approve: "Approve seller",
                        request_reapplication: "Send back for correction",
                      }[reviewTarget.action]}
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      {photoViewer && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-[#07130E]/90 p-2 backdrop-blur-sm sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label={`Verification photos for ${photoViewer.businessName}`}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setPhotoViewer(null);
          }}
        >
          <section className="relative flex max-h-[96dvh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#101D16] shadow-2xl sm:rounded-3xl">
            <header className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 px-3 py-3 text-white sm:px-5 sm:py-4">
              <div className="min-w-0">
                <p className="truncate text-sm font-bold sm:text-base">
                  {photoViewer.businessName}
                </p>
                <p className="mt-0.5 text-[11px] text-white/60 sm:text-xs">
                  Private verification photo · {photoViewer.index + 1} of{" "}
                  {photoViewer.photos.length}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPhotoViewer(null)}
                aria-label="Close photo gallery"
                className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20 focus:outline-none focus:ring-2 focus:ring-white"
              >
                <X size={19} />
              </button>
            </header>

            <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden p-2 sm:p-5">
              <img
                src={photoViewer.photos[photoViewer.index]?.url}
                alt={`Verification photo ${photoViewer.index + 1} for ${photoViewer.businessName}`}
                className="max-h-[calc(96dvh-150px)] max-w-full rounded-lg object-contain sm:max-h-[calc(96dvh-190px)] sm:rounded-xl"
              />
              {photoViewer.photos.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setPhotoViewer((current) => ({
                        ...current,
                        index:
                          (current.index - 1 + current.photos.length) %
                          current.photos.length,
                      }))
                    }
                    aria-label="Previous photo"
                    className="absolute left-2 top-1/2 inline-flex size-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/55 text-white shadow-lg backdrop-blur transition hover:bg-black/80 sm:left-5 sm:size-12"
                  >
                    <ChevronLeft size={23} />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPhotoViewer((current) => ({
                        ...current,
                        index: (current.index + 1) % current.photos.length,
                      }))
                    }
                    aria-label="Next photo"
                    className="absolute right-2 top-1/2 inline-flex size-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/55 text-white shadow-lg backdrop-blur transition hover:bg-black/80 sm:right-5 sm:size-12"
                  >
                    <ChevronRight size={23} />
                  </button>
                </>
              )}
            </div>
            {photoViewer.photos.length > 1 && (
              <footer className="flex shrink-0 justify-center gap-2 overflow-x-auto border-t border-white/10 px-3 py-3">
                {photoViewer.photos.map((photo, index) => (
                  <button
                    key={`${photo.url}-${index}`}
                    type="button"
                    onClick={() =>
                      setPhotoViewer((current) => ({ ...current, index }))
                    }
                    aria-label={`Show photo ${index + 1}`}
                    aria-current={
                      photoViewer.index === index ? "true" : undefined
                    }
                    className={`size-12 shrink-0 overflow-hidden rounded-lg border-2 transition sm:size-14 ${photoViewer.index === index ? "border-[#D7B45A] opacity-100" : "border-white/15 opacity-60 hover:opacity-100"}`}
                  >
                    <img
                      src={photo.url}
                      alt=""
                      className="size-full object-cover"
                    />
                  </button>
                ))}
              </footer>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
