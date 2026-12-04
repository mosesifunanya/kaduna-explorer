"use client";

import { useCallback, useEffect, useState } from "react";
import { Globe, RefreshCw, Save } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { notify } from "@/lib/notify";
import themeStyles from "../marketplace-admin.module.css";

const fallback = [
  {
    platform: "instagram",
    domains: ["instagram.com", "www.instagram.com"],
    enabled: true,
  },
  {
    platform: "facebook",
    domains: ["facebook.com", "www.facebook.com", "fb.com"],
    enabled: true,
  },
  {
    platform: "tiktok",
    domains: ["tiktok.com", "www.tiktok.com"],
    enabled: true,
  },
  {
    platform: "youtube",
    domains: ["youtube.com", "www.youtube.com", "youtu.be"],
    enabled: true,
  },
  {
    platform: "x",
    domains: ["x.com", "www.x.com", "twitter.com", "www.twitter.com"],
    enabled: true,
  },
  {
    platform: "linkedin",
    domains: ["linkedin.com", "www.linkedin.com"],
    enabled: true,
  },
];

export default function MarketplaceSettingsAdminPage() {
  const [platforms, setPlatforms] = useState(fallback);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [socialLinks, setSocialLinks] = useState([]);
  const [moderatingId, setModeratingId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [response, linkResponse] = await Promise.all([
        apiRequest("marketplace-sellers/admin/social-platforms"),
        apiRequest("marketplace-sellers/admin/social-links").catch(() => ({
          data: { links: [] },
        })),
      ]);
      setPlatforms(
        response?.data?.platforms?.length ? response.data.platforms : fallback,
      );
      setSocialLinks(linkResponse?.data?.links || []);
    } catch (requestError) {
      setError(
        requestError.message || "Marketplace settings could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const update = (index, patch) =>
    setPlatforms((current) =>
      current.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    );
  const moderateLink = async (link, action) => {
    const id = `${link.sellerId}:${link.storeId}:${link._id}`;
    setModeratingId(id);
    try {
      await apiRequest(
        `marketplace-sellers/admin/social-links/${link.sellerId}/${link.storeId}/${link._id}`,
        {
          method: "PATCH",
          body: {
            action,
            reason:
              action === "hide"
                ? "Hidden by Marketplace administrator."
                : action === "remove"
                  ? "Removed by Marketplace administrator."
                  : "Restored by Marketplace administrator.",
          },
        },
      );
      notify.success(
        "Social profile moderated",
        `The business profile link was ${action === "hide" ? "hidden" : action === "remove" ? "removed" : "restored"}.`,
      );
      const response = await apiRequest(
        "marketplace-sellers/admin/social-links",
      );
      setSocialLinks(response?.data?.links || []);
    } catch (requestError) {
      notify.error(
        "Couldn't moderate social profile",
        requestError.message || "Please try again.",
      );
    } finally {
      setModeratingId("");
    }
  };

  const save = async () => {
    setSaving(true);
    try {
      const payload = platforms.map((item) => ({
        platform: item.platform,
        enabled: item.enabled !== false,
        domains: String(item.domainText ?? item.domains.join(","))
          .split(",")
          .map((value) => value.trim().toLowerCase())
          .filter(Boolean),
      }));
      const response = await apiRequest(
        "marketplace-sellers/admin/social-platforms",
        { method: "PATCH", body: { platforms: payload } },
      );
      setPlatforms(
        (response?.data?.platforms || []).map((item) => ({
          ...item,
          domainText: item.domains.join(", "),
        })),
      );
      notify.success(
        "Marketplace settings saved",
        "The business social profile allowlist has been updated.",
      );
    } catch (requestError) {
      notify.error(
        "Couldn't save settings",
        requestError.message || "Check the domain list and try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <main
      className={`${themeStyles.adminMarketplace} min-h-screen bg-slate-50 px-4 py-7 text-slate-800 sm:px-6 lg:px-8`}
    >
      <div className="mx-auto max-w-4xl">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[.18em] text-amber-700">
              Marketplace controls
            </p>
            <h1 className="mt-2 text-2xl font-black text-[#18352A] sm:text-3xl">
              Business social platforms
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
              Control which official business social profile domains sellers may
              link from their storefronts. Private contact details and messaging
              links remain prohibited.
            </p>
          </div>
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2.5 text-xs font-extrabold"
          >
            <RefreshCw size={14} /> Refresh
          </button>
        </header>
        {error && (
          <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
            {error}
          </div>
        )}
        {loading ? (
          <div className="mt-6 rounded-2xl bg-white p-12 text-center text-sm text-slate-500">
            Loading platform settings…
          </div>
        ) : (
          <section className="mt-6 grid gap-3">
            {platforms.map((item, index) => (
              <article
                key={item.platform}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#edf3e9] text-[#315c42]">
                      <Globe size={18} />
                    </span>
                    <div>
                      <h2 className="text-sm font-extrabold capitalize text-[#18352A]">
                        {item.platform === "x" ? "X / Twitter" : item.platform}
                      </h2>
                      <p className="text-[10px] text-slate-400">
                        Approved HTTPS hostnames
                      </p>
                    </div>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-600">
                    <input
                      type="checkbox"
                      checked={item.enabled !== false}
                      onChange={(event) =>
                        update(index, { enabled: event.target.checked })
                      }
                    />{" "}
                    Enabled
                  </label>
                </div>
                <label className="mt-4 grid gap-2 text-[10px] font-extrabold uppercase tracking-wide text-slate-500">
                  Allowed domains{" "}
                  <input
                    value={item.domainText ?? item.domains.join(", ")}
                    onChange={(event) =>
                      update(index, { domainText: event.target.value })
                    }
                    placeholder="example.com, www.example.com"
                    className="min-h-11 rounded-xl border border-slate-200 px-3 text-xs font-medium normal-case tracking-normal text-slate-700 outline-none focus:border-emerald-700"
                  />
                </label>
              </article>
            ))}
            <div className="flex justify-end">
              <button
                type="button"
                onClick={save}
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-full bg-[#244B35] px-5 py-3 text-xs font-extrabold text-white disabled:opacity-50"
              >
                <Save size={15} />
                {saving ? "Saving…" : "Save platform allowlist"}
              </button>
            </div>
          </section>
        )}
        <section className="mt-9">
          <div className="mb-4">
            <p className="text-[10px] font-black uppercase tracking-[.18em] text-amber-700">
              Storefront content review
            </p>
            <h2 className="mt-2 text-xl font-black text-[#18352A]">
              Seller social profile links
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Hide, restore or remove business profile links. Each action is
              recorded for moderation history.
            </p>
          </div>
          {socialLinks.length ? (
            <div className="grid gap-3">
              {socialLinks.map((link) => {
                const id = `${link.sellerId}:${link.storeId}:${link._id}`;
                const removed = link.isRemoved === true;
                const hidden = link.isActive === false;
                return (
                  <article
                    key={id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <strong className="text-sm capitalize text-[#18352A]">
                            {link.platform}
                          </strong>
                          <span
                            className={`rounded-full px-2 py-1 text-[9px] font-black uppercase ${removed ? "bg-rose-50 text-rose-700" : hidden ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"}`}
                          >
                            {removed ? "Removed" : hidden ? "Hidden" : "Active"}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-500">
                          {link.sellerName} · {link.storeName} · Account:{" "}
                          {link.ownerName}
                        </p>
                        <a
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-2 inline-block break-all text-xs font-semibold text-blue-700 underline"
                        >
                          {link.url}
                        </a>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {!removed && !hidden && (
                          <button
                            type="button"
                            disabled={!!moderatingId}
                            onClick={() => moderateLink(link, "hide")}
                            className="rounded-full border border-amber-200 bg-amber-50 px-3 py-2 text-[10px] font-extrabold text-amber-800 disabled:opacity-50"
                          >
                            Hide
                          </button>
                        )}
                        {(hidden || removed) && (
                          <button
                            type="button"
                            disabled={!!moderatingId}
                            onClick={() => moderateLink(link, "restore")}
                            className="rounded-full bg-[#244B35] px-3 py-2 text-[10px] font-extrabold text-white disabled:opacity-50"
                          >
                            Restore
                          </button>
                        )}
                        {!removed && (
                          <button
                            type="button"
                            disabled={!!moderatingId}
                            onClick={() => moderateLink(link, "remove")}
                            className="rounded-full border border-rose-200 bg-rose-50 px-3 py-2 text-[10px] font-extrabold text-rose-700 disabled:opacity-50"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
              No seller social profile links have been submitted.
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
