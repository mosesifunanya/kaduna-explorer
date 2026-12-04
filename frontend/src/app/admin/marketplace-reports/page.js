"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Flag,
  RefreshCw,
  ShieldCheck,
  ExternalLink,
  Clock3,
} from "lucide-react";
import { apiRequest } from "@/lib/api";
import { notify } from "@/lib/notify";
import themeStyles from "../marketplace-admin.module.css";

const statuses = [
  ["", "All reports"],
  ["pending", "Pending"],
  ["under_review", "Under review"],
  ["resolved", "Resolved"],
  ["dismissed", "Dismissed"],
];
const targetLabels = {
  product: "Product",
  review: "Product review",
  seller: "Seller / store",
};

export default function MarketplaceReportsAdminPage() {
  const [reports, setReports] = useState([]);
  const [status, setStatus] = useState("pending");
  const [targetType, setTargetType] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ page: "1", limit: "50" });
      if (status) params.set("status", status);
      if (targetType) params.set("targetType", targetType);
      const response = await apiRequest(`marketplace-reports/admin?${params}`);
      setReports(response?.data?.reports || []);
    } catch (requestError) {
      setError(
        requestError.message || "Marketplace reports could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, [status, targetType]);

  useEffect(() => {
    load();
  }, [load]);

  const update = async (report, nextStatus) => {
    setUpdatingId(report._id);
    try {
      await apiRequest(`marketplace-reports/admin/${report._id}`, {
        method: "PATCH",
        body: {
          status: nextStatus,
          moderatorNote: report.moderatorNote || "",
        },
      });
      notify.success(
        "Report updated",
        `Report marked ${nextStatus.replace("_", " ")}.`,
      );
      await load();
    } catch (requestError) {
      notify.error(
        "Couldn't update report",
        requestError.message || "Please try again.",
      );
    } finally {
      setUpdatingId("");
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
              Marketplace safety desk
            </p>
            <h1 className="mt-2 text-2xl font-black tracking-tight text-[#18352A] sm:text-3xl">
              Reports & moderation
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
              Review reports about published products, customer reviews and
              seller storefronts. Use the linked moderation queue to take action
              on the reported content.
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

        <section className="mt-6 flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            className="min-h-10 rounded-xl border border-slate-200 px-3 text-xs font-bold text-slate-700"
          >
            {statuses.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <select
            value={targetType}
            onChange={(event) => setTargetType(event.target.value)}
            className="min-h-10 rounded-xl border border-slate-200 px-3 text-xs font-bold text-slate-700"
          >
            <option value="">All report types</option>
            <option value="product">Products</option>
            <option value="review">Product reviews</option>
            <option value="seller">Sellers / stores</option>
          </select>
          <span className="ml-auto self-center text-[11px] font-bold text-slate-400">
            {reports.length} reports loaded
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
            Loading Marketplace reports…
          </div>
        ) : reports.length ? (
          <div className="mt-5 grid gap-4">
            {reports.map((report) => {
              const targetName =
                report.product?.name ||
                report.review?.text?.slice(0, 90) ||
                report.seller?.businessName ||
                "Reported content";
              const moderationHref =
                report.targetType === "product"
                  ? "/admin/marketplace-products"
                  : report.targetType === "review"
                    ? "/admin/marketplace-reviews"
                    : "/admin/marketplace-sellers";
              return (
                <article
                  key={report._id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[9px] font-black uppercase tracking-wide text-amber-800">
                          {targetLabels[report.targetType] || report.targetType}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-1 text-[9px] font-black uppercase tracking-wide ${report.status === "pending" ? "bg-rose-50 text-rose-700" : report.status === "resolved" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}
                        >
                          {report.status?.replace("_", " ")}
                        </span>
                      </div>
                      <h2 className="mt-3 break-words text-base font-extrabold text-[#18352A]">
                        {targetName}
                      </h2>
                      <p className="mt-1 text-xs text-slate-500">
                        Reason:{" "}
                        <strong className="text-slate-700">
                          {String(report.reason || "").replaceAll("_", " ")}
                        </strong>{" "}
                        · Reported by{" "}
                        {report.reporter?.name || "Kaduna Explorer user"}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400">
                      <Clock3 size={12} />{" "}
                      {new Date(report.createdAt).toLocaleString("en-NG")}
                    </span>
                  </div>
                  {report.details && (
                    <p className="mt-4 whitespace-pre-wrap rounded-xl bg-slate-50 p-3 text-xs leading-6 text-slate-600">
                      {report.details}
                    </p>
                  )}
                  {report.moderatorNote && (
                    <p className="mt-3 text-[11px] text-slate-500">
                      Moderator note: {report.moderatorNote}
                    </p>
                  )}
                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                    <Link
                      href={moderationHref}
                      className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3 py-2 text-[10px] font-extrabold text-slate-600 hover:bg-slate-50"
                    >
                      Open moderation queue <ExternalLink size={12} />
                    </Link>
                    {report.status !== "under_review" &&
                      report.status !== "resolved" && (
                        <button
                          type="button"
                          disabled={!!updatingId}
                          onClick={() => update(report, "under_review")}
                          className="rounded-full border border-amber-200 bg-amber-50 px-3 py-2 text-[10px] font-extrabold text-amber-800 disabled:opacity-50"
                        >
                          {updatingId === report._id
                            ? "Saving…"
                            : "Mark under review"}
                        </button>
                      )}
                    {report.status !== "resolved" && (
                      <button
                        type="button"
                        disabled={!!updatingId}
                        onClick={() => update(report, "resolved")}
                        className="rounded-full bg-[#244B35] px-3 py-2 text-[10px] font-extrabold text-white disabled:opacity-50"
                      >
                        <ShieldCheck size={12} className="mr-1 inline" />{" "}
                        Resolve
                      </button>
                    )}
                    {report.status !== "dismissed" && (
                      <button
                        type="button"
                        disabled={!!updatingId}
                        onClick={() => update(report, "dismissed")}
                        className="rounded-full border border-slate-200 px-3 py-2 text-[10px] font-extrabold text-slate-600 disabled:opacity-50"
                      >
                        Dismiss
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <Flag className="mx-auto text-slate-300" size={28} />
            <h2 className="mt-3 font-extrabold text-slate-700">
              No reports in this view
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              New Marketplace reports will appear here for review.
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
