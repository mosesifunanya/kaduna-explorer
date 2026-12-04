"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Check,
  CircleAlert,
  EyeOff,
  LoaderCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { apiRequest } from "@/lib/api";
import { notify } from "@/lib/notify";
import OptimizedImage from "@/components/OptimizedImage";

const statuses = [
  { value: "", label: "All" },
  { value: "pending_review", label: "Pending review" },
  { value: "published", label: "Published" },
  { value: "draft", label: "Draft" },
  { value: "unpublished", label: "Unpublished" },
  { value: "rejected", label: "Rejected" },
  { value: "removed", label: "Removed" },
];

export default function MarketplaceProductModerationPage() {
  const [products, setProducts] = useState([]);
  const [status, setStatus] = useState("");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notes, setNotes] = useState({});
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ limit: "50" });
      if (status) params.set("status", status);
      if (query.trim()) params.set("q", query.trim());
      const response = await apiRequest(`marketplace-products/admin?${params}`);
      setProducts(response?.data?.products || []);
    } catch (e) {
      const message = e.message || "Could not load products.";
      setError(message);
      notify.error("Couldn't load products", message);
    } finally {
      setLoading(false);
    }
  }, [status, query]);
  useEffect(() => {
    load();
  }, [load]);
  async function moderate(id, action) {
    setBusy(`${id}:${action}`);
    setError("");
    try {
      await apiRequest(`marketplace-products/admin/${id}/moderate`, {
        method: "PATCH",
        body: { action, note: notes[id] || "" },
      });
      notify.success(
        action === "approve" ? "Product approved" : "Product updated",
        action === "approve"
          ? "The product has been approved for Marketplace."
          : "The moderation decision has been saved.",
      );
      await load();
    } catch (e) {
      const message = e.message || "The moderation action failed.";
      setError(message);
      notify.error("Moderation action failed", message);
    } finally {
      setBusy("");
    }
  }
  return (
    <main className="space-y-6 p-4 sm:p-7">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#A1843D]">
            MARKETPLACE TRUST DESK
          </p>
          <h1 className="mt-2 font-serif text-3xl font-bold tracking-tight text-[#20372D]">
            Product review queue
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-[#78867D]">
            Review seller listings before they appear in public product
            discovery.
          </p>
        </div>
        <button
          onClick={load}
          className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[#DFE7DC] bg-white px-4 text-xs font-bold text-[#45634B]"
        >
          <RefreshCw size={15} /> Refresh
        </button>
      </header>
      <section className="rounded-2xl border border-[#E4E9DF] bg-white p-3 shadow-sm sm:p-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
          <div className="relative w-full shrink-0 xl:w-[min(100%,320px)]">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#91A094]"
              size={16}
            />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && load()}
              placeholder="Search products…"
              aria-label="Search products"
              className="h-11 w-full rounded-xl border border-[#E5EAE2] bg-[#FBFCF8] pl-10 pr-3 text-sm outline-none transition focus:border-[#7DA486] focus:ring-2 focus:ring-[#7DA486]/15"
            />
          </div>
          <div
            className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto pb-1 xl:pb-0"
            role="group"
            aria-label="Filter products by status"
          >
            {statuses.map((item) => {
              const active = status === item.value;
              return (
                <button
                  key={item.value || "all"}
                  type="button"
                  onClick={() => setStatus(item.value)}
                  aria-pressed={active}
                  className={`inline-flex min-h-10 shrink-0 items-center justify-center rounded-full border px-4 text-xs font-bold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7DA486] focus-visible:ring-offset-2 ${active ? "border-[#214B35] bg-[#214B35] text-white shadow-sm" : "border-[#E3E9DF] bg-[#FBFCF8] text-[#607266] hover:border-[#A9BCA9] hover:bg-[#F1F5EE] hover:text-[#294635]"}`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {loading ? (
        <div className="flex min-h-48 items-center justify-center gap-2 text-sm text-[#718477]">
          <LoaderCircle className="animate-spin" /> Loading listings…
        </div>
      ) : products.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#DCE5D9] bg-white p-12 text-center">
          <ShieldCheck className="mx-auto text-[#78927A]" size={30} />
          <h2 className="mt-3 font-serif text-xl text-[#294635]">
            All clear for this view
          </h2>
          <p className="mt-1 text-xs text-[#87938A]">
            No products match this filter.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {products.map((product) => (
            <article
              key={product._id}
              className="overflow-hidden rounded-2xl border border-[#E4E9DF] bg-white shadow-sm"
            >
              <div className="relative aspect-[1.6] bg-[#EEF2E9]">
                {product.images?.[product.coverImage]?.url && (
                  <OptimizedImage
                    src={product.images[product.coverImage].url}
                    alt={product.name}
                    fill
                    sizes="(max-width:768px) 100vw, 33vw"
                    className="object-cover"
                  />
                )}
                <span className="absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1 text-[9px] font-black uppercase text-[#45634B]">
                  {product.status?.replaceAll("_", " ")}
                </span>
              </div>
              <div className="space-y-3 p-4">
                <div>
                  <p className="text-[9px] font-black uppercase tracking-wider text-[#A1843D]">
                    {product.category}
                  </p>
                  <h2 className="mt-1 text-base font-extrabold text-[#294635]">
                    {product.name}
                  </h2>
                  <p className="mt-1 text-xs text-[#849087]">
                    {product.seller?.businessName || "Seller"} ·{" "}
                    {product.seller?.city || "Kaduna"}
                  </p>
                </div>
                <p className="line-clamp-3 text-xs leading-5 text-[#718076]">
                  {product.description}
                </p>
                <div className="flex items-center justify-between">
                  <strong className="text-sm text-[#20372D]">
                    ₦{Number(product.price).toLocaleString("en-NG")}
                  </strong>
                  <span className="text-[10px] text-[#8A968D]">
                    {product.images?.length || 0} photos
                  </span>
                </div>
                <textarea
                  value={notes[product._id] || ""}
                  onChange={(e) =>
                    setNotes((v) => ({ ...v, [product._id]: e.target.value }))
                  }
                  rows={2}
                  placeholder="Internal moderation note (optional)"
                  className="w-full rounded-xl border border-[#E5EAE2] bg-[#FBFCF8] p-3 text-xs outline-none focus:border-[#7DA486]"
                />
                <div className="flex flex-wrap gap-2">
                  {product.status !== "published" && (
                    <button
                      disabled={!!busy}
                      onClick={() => moderate(product._id, "approve")}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#214B35] px-3 text-[10px] font-extrabold text-white disabled:opacity-50"
                    >
                      <Check size={13} /> Approve & publish
                    </button>
                  )}
                  {product.status === "pending_review" && (
                    <button
                      disabled={!!busy}
                      onClick={() => moderate(product._id, "reject")}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[#E8D6D0] bg-[#FFF7F4] px-3 text-[10px] font-extrabold text-[#A45C4A] disabled:opacity-50"
                    >
                      <X size={13} /> Reject
                    </button>
                  )}
                  {product.status === "published" && (
                    <button
                      disabled={!!busy}
                      onClick={() => moderate(product._id, "hide")}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[#E5EAE2] px-3 text-[10px] font-extrabold text-[#65776B] disabled:opacity-50"
                    >
                      <EyeOff size={13} /> Hide listing
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
