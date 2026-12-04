"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Megaphone,
  Plus,
  RefreshCw,
  Trash2,
  Eye,
  MousePointerClick,
  CalendarClock,
  CalendarDays,
  Clock3,
  MapPin,
  Pencil,
  Pause,
  Play,
  X,
  ImagePlus,
  Store,
  House,
  ArrowUpRight,
  CheckCircle2,
} from "lucide-react";
import OptimizedImage from "@/components/OptimizedImage";
import { apiRequest } from "@/lib/api";
import { notify } from "@/lib/notify";
import { uploadImagesDirectly } from "@/lib/cloudinaryUploads";
import { DEFAULT_PALETTE, extractAdvertPalette } from "@/lib/advertPalette";

const fieldClass =
  "w-full rounded-xl border border-[#DFE6DC] bg-white px-3 py-2.5 text-sm text-[#18352A] outline-none transition placeholder:text-slate-400 focus:border-[#7EAC8A] focus:ring-4 focus:ring-[#176B48]/[0.07]";
const emptyForm = {
  placement: "homepage",
  title: "",
  eyebrow: "FEATURED ON KADUNA EXPLORER",
  description: "",
  buttonText: "Discover more",
  targetUrl: "/marketplace/products",
  // Event details are separate from the campaign activation/expiry schedule.
  // They are optional and should only be shown when the admin supplies them.
  eventStartDate: "",
  eventEndDate: "",
  eventStartTime: "",
  eventEndTime: "",
  eventVenue: "",
  showEventDetails: true,
  startsAt: "",
  endsAt: "",
  displayOrder: "0",
  isActive: true,
  isFeatured: false,
  openInNewTab: false,
};

const placements = [
  {
    id: "homepage",
    number: "01",
    title: "Marketplace homepage",
    description: "Large promotional carousel",
    detail: "Wide campaign banners on the Marketplace landing page.",
    icon: House,
    format: "16:5",
  },
  {
    id: "store_directory",
    number: "02",
    title: "Store Directory",
    description: "Compact split advertisement",
    detail:
      "A neat text-and-image advert beside the Store Directory introduction.",
    icon: Store,
    format: "Horizontal split",
  },
];

function formatDateTime(value) {
  if (!value) return "Not scheduled";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Not scheduled"
    : date.toLocaleString("en-NG", {
        timeZone: "Africa/Lagos",
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });
}
function expiryState(advert, now) {
  if (!advert.endsAt) return { expired: false, remaining: null };
  const expiry = new Date(advert.endsAt).getTime();
  return {
    expired: Number.isFinite(expiry) && expiry <= now,
    remaining: Math.max(0, expiry + 5 * 60 * 60 * 1000 - now),
  };
}
function countdown(ms) {
  const seconds = Math.ceil(ms / 1000);
  return `${String(Math.floor(seconds / 3600)).padStart(2, "0")}:${String(Math.floor((seconds % 3600) / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}
function toLocalDateTimeInput(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}
function formatDate(value) {
  if (!value) return "No expiry";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "No expiry"
    : date.toLocaleDateString("en-NG", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
}

function formatEventDate(value) {
  if (!value) return "";
  // Parse date-only values at midday to avoid timezone day shifts.
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatEventDateRange(startValue, endValue) {
  const start = formatEventDate(startValue);
  const end = formatEventDate(endValue);
  if (start && end)
    return startValue === endValue ? start : `${start} – ${end}`;
  if (start) return `From ${start}`;
  if (end) return `Until ${end}`;
  return "";
}

function formatEventTime(value) {
  if (!value || !/^\d{2}:\d{2}$/.test(value)) return "";
  const [hourValue, minuteValue] = value.split(":").map(Number);
  if (hourValue > 23 || minuteValue > 59) return "";
  const period = hourValue >= 12 ? "PM" : "AM";
  const hour = hourValue % 12 || 12;
  return `${hour}:${String(minuteValue).padStart(2, "0")} ${period}`;
}

export default function MarketplaceAdvertisementsPage() {
  const [advertisements, setAdvertisements] = useState([]);
  const [activePlacement, setActivePlacement] = useState("homepage");
  const [form, setForm] = useState(emptyForm);
  const [images, setImages] = useState([]);
  const [keptImages, setKeptImages] = useState([]);
  const [editingId, setEditingId] = useState("");
  const [editingAdvert, setEditingAdvert] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [previewUrls, setPreviewUrls] = useState([]);
  const [palette, setPalette] = useState(DEFAULT_PALETTE);
  const [analysingImage, setAnalysingImage] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [clockNow, setClockNow] = useState(Date.now());
  const [reactivatingId, setReactivatingId] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadAdvertisements = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await apiRequest("marketplace-advertisements/admin");
      setAdvertisements(response.data?.advertisements || []);
    } catch (requestError) {
      const message = requestError.message || "Could not load advertisements.";
      setError(message);
      notify.error("Couldn't load advertisements", message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAdvertisements();
  }, [loadAdvertisements]);

  useEffect(() => {
    const timer = window.setInterval(() => setClockNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const objectUrls = images.map((file) => URL.createObjectURL(file));
    const savedUrls = keptImages.map((item) => item.url).filter(Boolean);
    setPreviewUrls([...savedUrls, ...objectUrls]);

    if (!images.length) {
      if (!editingAdvert) setPalette(DEFAULT_PALETTE);
      return () => objectUrls.forEach((url) => URL.revokeObjectURL(url));
    }

    let cancelled = false;
    setAnalysingImage(true);
    extractAdvertPalette(images)
      .then((nextPalette) => {
        if (!cancelled) setPalette(nextPalette);
      })
      .catch((paletteError) => {
        if (!cancelled) {
          const message =
            paletteError?.message || "Could not analyse the uploaded images.";
          setError(message);
          notify.warning("Image preview could not be analysed", message);
        }
      })
      .finally(() => {
        if (!cancelled) setAnalysingImage(false);
      });

    return () => {
      cancelled = true;
      objectUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [images, keptImages, editingAdvert]);

  const homepageAdverts = useMemo(
    () =>
      advertisements.filter(
        (advert) => (advert.placement || "homepage") === "homepage",
      ),
    [advertisements],
  );
  const storeAdverts = useMemo(
    () =>
      advertisements.filter((advert) => advert.placement === "store_directory"),
    [advertisements],
  );
  const visibleAdverts =
    activePlacement === "homepage" ? homepageAdverts : storeAdverts;
  const activeCount = advertisements.filter((advert) => advert.isActive).length;
  const totalViews = advertisements.reduce(
    (sum, advert) => sum + Number(advert.impressions || 0),
    0,
  );
  const totalClicks = advertisements.reduce(
    (sum, advert) => sum + Number(advert.clicks || 0),
    0,
  );

  function updateField(event) {
    const { name, value, type, checked } = event.target;
    setForm((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  function openCreate(placement = activePlacement) {
    setPalette(DEFAULT_PALETTE);
    setEditingId("");
    setEditingAdvert(null);
    setImages([]);
    setKeptImages([]);
    setForm({
      ...emptyForm,
      placement,
      eyebrow:
        placement === "store_directory"
          ? "FEATURED LOCAL BUSINESS"
          : "FEATURED ON KADUNA EXPLORER",
    });
    setError("");
    setFormOpen(true);
  }

  function startEdit(advert) {
    setPalette(advert.palette || DEFAULT_PALETTE);
    setEditingId(advert._id);
    setEditingAdvert(advert);
    setImages([]);
    setKeptImages(
      advert.images?.length
        ? advert.images.slice(0, 3)
        : advert.image?.url
          ? [advert.image]
          : [],
    );
    setForm({
      placement:
        advert.placement === "store_directory" ? "store_directory" : "homepage",
      title: advert.title || "",
      eyebrow: advert.eyebrow || "",
      description: advert.description || "",
      buttonText: advert.buttonText || "Discover more",
      targetUrl: advert.targetUrl || "/marketplace/products",
      // Older adverts stored one eventDate. Keep those as a single-day event.
      eventStartDate: advert.eventStartDate
        ? String(advert.eventStartDate).slice(0, 10)
        : advert.eventDate
          ? String(advert.eventDate).slice(0, 10)
          : "",
      eventEndDate: advert.eventEndDate
        ? String(advert.eventEndDate).slice(0, 10)
        : advert.eventDate
          ? String(advert.eventDate).slice(0, 10)
          : "",
      eventStartTime: advert.eventStartTime || "",
      eventEndTime: advert.eventEndTime || "",
      eventVenue: advert.eventVenue || "",
      // Keep existing adverts visible unless an admin explicitly disabled them.
      showEventDetails: advert.showEventDetails !== false,
      startsAt: toLocalDateTimeInput(advert.startsAt),
      endsAt: toLocalDateTimeInput(advert.endsAt),
      displayOrder: String(advert.displayOrder ?? 0),
      isActive: Boolean(advert.isActive),
      isFeatured: Boolean(advert.isFeatured),
      openInNewTab: Boolean(advert.openInNewTab),
    });
    setActivePlacement(
      advert.placement === "store_directory" ? "store_directory" : "homepage",
    );
    setError("");
    setFormOpen(true);
  }

  function closeForm() {
    if (saving) return;
    setFormOpen(false);
    setEditingId("");
    setEditingAdvert(null);
    setReactivatingId("");
    setForm(emptyForm);
    setImages([]);
    setKeptImages([]);
    setError("");
  }

  async function submitForm(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      if (keptImages.length + images.length < 1) {
        throw new Error("Keep or upload at least 1 advert image.");
      }
      if (keptImages.length + images.length > 3) {
        throw new Error("An advert can contain a maximum of 3 images.");
      }
      const body = {
        ...form,
        // Keep optional event metadata distinct from campaign scheduling.
        // Explicit empty values let an admin clear previously saved details.
        eventStartDate: form.eventStartDate || "",
        eventEndDate: form.eventEndDate || "",
        // Retain the old single-date property for backward compatibility.
        eventDate: form.eventStartDate || "",
        eventStartTime: form.eventStartTime || "",
        eventEndTime: form.eventEndTime || "",
        eventVenue: form.eventVenue.trim(),
        showEventDetails: Boolean(form.showEventDetails),
        palette: JSON.stringify(palette),
      };
      if (
        form.eventStartDate &&
        form.eventEndDate &&
        form.eventEndDate < form.eventStartDate
      ) {
        throw new Error(
          "Event end date must be on or after the event start date.",
        );
      }
      if (
        form.eventStartDate &&
        form.eventEndDate &&
        form.eventStartDate === form.eventEndDate &&
        form.eventStartTime &&
        form.eventEndTime &&
        form.eventEndTime <= form.eventStartTime
      ) {
        throw new Error(
          "For a one-day event, the end time must be later than the start time.",
        );
      }
      if (
        form.startsAt &&
        form.endsAt &&
        new Date(form.endsAt) <= new Date(form.startsAt)
      ) {
        throw new Error(
          "End date and time must be later than the start date and time.",
        );
      }
      if (reactivatingId && !form.endsAt) {
        throw new Error(
          "Choose a new end date and time before reposting this advert.",
        );
      }
      if (!form.startsAt) delete body.startsAt;
      if (!form.endsAt && !editingId) delete body.endsAt;
      const uploadedAssets = images.length
        ? await uploadImagesDirectly(images, {
            folder: "kaduna-explorer/marketplace/advertisements",
          })
        : [];
      if (!editingId || editingAdvert) {
        body.imageAssets = [...keptImages, ...uploadedAssets];
      }
      await apiRequest(
        editingId
          ? `marketplace-advertisements/admin/${editingId}`
          : "marketplace-advertisements/admin",
        {
          method: editingId ? "PATCH" : "POST",
          body,
        },
      );
      const successMessage = editingId
        ? "Advertisement updated successfully."
        : "Advertisement created successfully.";
      setNotice(successMessage);
      notify.success(
        editingId ? "Advertisement updated" : "Advertisement created",
        successMessage,
      );
      setFormOpen(false);
      setEditingId("");
      setEditingAdvert(null);
      setForm(emptyForm);
      setImages([]);
      setKeptImages([]);
      setReactivatingId("");
      await loadAdvertisements();
    } catch (requestError) {
      const message = requestError.message || "Could not save advertisement.";
      setError(message);
      notify.error("Advertisement not saved", message);
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(advert) {
    setError("");
    setNotice("");
    try {
      await apiRequest(`marketplace-advertisements/admin/${advert._id}`, {
        method: "PATCH",
        body: { isActive: !advert.isActive },
      });
      const successMessage = advert.isActive
        ? "Advertisement paused."
        : "Advertisement activated.";
      setNotice(successMessage);
      notify.success(
        advert.isActive ? "Advertisement paused" : "Advertisement activated",
        successMessage,
      );
      await loadAdvertisements();
    } catch (requestError) {
      const message = requestError.message || "Could not update advertisement.";
      setError(message);
      notify.error("Advertisement not updated", message);
    }
  }

  function repostExpiredAdvert(advert) {
    setReactivatingId(advert._id);
    startEdit(advert);
    setForm((current) => ({
      ...current,
      isActive: true,
      startsAt: toLocalDateTimeInput(new Date()),
      endsAt: "",
    }));
    setNotice(
      "Choose a new end date and time, then save to repost this advert.",
    );
  }

  function deleteAdvert(advert) {
    setDeleteTarget(advert);
  }

  async function confirmDeleteAdvert() {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setError("");
    setNotice("");
    try {
      await apiRequest(`marketplace-advertisements/admin/${deleteTarget._id}`, {
        method: "DELETE",
      });
      setNotice("Advertisement deleted.");
      notify.success(
        "Advertisement deleted",
        "The advertisement and its placement have been removed.",
      );
      if (editingId === deleteTarget._id) closeForm();
      setDeleteTarget(null);
      await loadAdvertisements();
    } catch (requestError) {
      const message = requestError.message || "Could not delete advertisement.";
      setError(message);
      notify.error("Advertisement not deleted", message);
    } finally {
      setDeleting(false);
    }
  }

  const selectedPlacement =
    placements.find((placement) => placement.id === activePlacement) ||
    placements[0];

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-5 px-3 py-4 sm:px-5 sm:py-6 lg:px-7">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-[#A77C1E]">
            Marketplace management
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#18352A] sm:text-[28px]">
            Advertising studio
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">
            Create, schedule and manage campaigns across your 2 Marketplace
            advertising placements.
          </p>
        </div>
        <button
          type="button"
          onClick={loadAdvertisements}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-[#E0E7DE] bg-white px-3.5 py-2.5 text-xs font-bold text-[#254536] shadow-sm transition hover:border-[#B8C9B8] hover:bg-[#F8FAF6] disabled:opacity-60"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </header>

      {(error || notice) && (
        <div
          role="status"
          className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
            error
              ? "border-red-100 bg-red-50 text-red-700"
              : "border-emerald-100 bg-emerald-50 text-emerald-800"
          }`}
        >
          <span>{error || notice}</span>
          <button
            type="button"
            onClick={() => {
              setError("");
              setNotice("");
            }}
            aria-label="Dismiss message"
          >
            <X size={15} />
          </button>
        </div>
      )}

      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[
          ["Total campaigns", advertisements.length, Megaphone],
          ["Active campaigns", activeCount, CheckCircle2],
          ["Impressions", totalViews.toLocaleString("en-NG"), Eye],
          ["Clicks", totalClicks.toLocaleString("en-NG"), MousePointerClick],
        ].map(([label, value, Icon], index) => (
          <article
            key={label}
            className={`rounded-2xl border p-3.5 shadow-sm sm:p-4 ${
              index === 0
                ? "border-[#244A37] bg-[#1D3D2D] text-white"
                : "border-[#E2E9E0] bg-white text-[#18352A]"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className={`text-[10px] font-bold uppercase tracking-[.12em] ${
                  index === 0 ? "text-[#D8E4D8]" : "text-slate-500"
                }`}
              >
                {label}
              </span>
              <Icon
                size={16}
                className={index === 0 ? "text-[#E9C94F]" : "text-[#9A7624]"}
              />
            </div>
            <p className="mt-2 text-2xl font-extrabold tabular-nums sm:text-[27px]">
              {value}
            </p>
          </article>
        ))}
      </section>

      <section className="rounded-2xl border border-[#E1E8DF] bg-white p-3 shadow-sm sm:p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold text-[#18352A]">
              Advertising placements
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Select a placement to manage its campaigns independently.
            </p>
          </div>
          <span className="rounded-full bg-[#F3F6EF] px-2.5 py-1 text-[10px] font-bold text-[#45634E]">
            2 placements
          </span>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {placements.map((placement) => {
            const Icon = placement.icon;
            const selected = activePlacement === placement.id;
            const items =
              placement.id === "homepage" ? homepageAdverts : storeAdverts;
            const running = items.filter((advert) => advert.isActive).length;
            return (
              <button
                key={placement.id}
                type="button"
                onClick={() => setActivePlacement(placement.id)}
                className={`group rounded-xl border p-3 text-left transition duration-200 sm:p-4 ${
                  selected
                    ? "border-[#B69A42] bg-[#FBF8EB] shadow-[0_0_0_2px_rgba(182,154,66,.10)]"
                    : "border-[#E4EAE2] bg-[#FCFDFC] hover:border-[#B8C9B8] hover:bg-[#F7FAF5]"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${
                        selected
                          ? "bg-[#EACB50] text-[#1D3D2D]"
                          : "bg-[#EEF3EB] text-[#31543D]"
                      }`}
                    >
                      <Icon size={18} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[10px] font-extrabold tracking-[.14em] text-[#A77C1E]">
                        PLACEMENT {placement.number}
                      </p>
                      <h3 className="truncate text-sm font-extrabold text-[#18352A]">
                        {placement.title}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {placement.description}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2 py-1 text-[10px] font-bold ${
                      selected
                        ? "bg-[#1D3D2D] text-white"
                        : "bg-white text-slate-500"
                    }`}
                  >
                    {selected ? "Selected" : "Manage"}
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-[#E6EADF] pt-2.5">
                  <span className="text-[11px] text-slate-500">
                    {placement.detail}
                  </span>
                  <span className="shrink-0 text-[11px] font-bold text-[#31543D]">
                    {items.length} ads · {running} active
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[.17em] text-[#A77C1E]">
              Campaign catalogue
            </p>
            <h2 className="mt-1 text-lg font-extrabold text-[#18352A]">
              {selectedPlacement.title}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {selectedPlacement.detail}
            </p>
          </div>
          <button
            type="button"
            onClick={() => openCreate(activePlacement)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#1D3D2D] px-4 py-2.5 text-xs font-extrabold text-[#F0D45D] shadow-sm transition hover:-translate-y-0.5 hover:bg-[#244A37]"
          >
            <Plus size={15} /> Create advert
          </button>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-[#E3E9E1] bg-white p-10 text-center text-sm text-slate-500">
            Loading campaigns…
          </div>
        ) : visibleAdverts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#CBD7C9] bg-white px-5 py-10 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-[#F7F1D9] text-[#94751F]">
              <ImagePlus size={22} />
            </span>
            <h3 className="mt-3 text-sm font-extrabold text-[#18352A]">
              No{" "}
              {activePlacement === "homepage" ? "homepage" : "Store Directory"}{" "}
              adverts yet
            </h3>
            <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-slate-500">
              Create the first campaign for this placement. It will be managed
              separately from the other advertising area.
            </p>
            <button
              type="button"
              onClick={() => openCreate(activePlacement)}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#1D3D2D] px-4 py-2.5 text-xs font-bold text-[#F0D45D]"
            >
              <Plus size={14} /> Create first advert
            </button>
          </div>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
            {visibleAdverts.map((advert) => {
              const status = expiryState(advert, clockNow);
              const isExpired = status.expired;
              const canRepost = isExpired && status.remaining > 0;
              return (
                <article
                  key={advert._id}
                  className={`relative overflow-hidden rounded-2xl border bg-white shadow-sm transition duration-200 ${isExpired ? "border-amber-200" : "border-[#E1E8DF] hover:-translate-y-0.5 hover:shadow-md"}`}
                >
                  <div
                    className={
                      isExpired
                        ? "pointer-events-none select-none blur-[3px]"
                        : ""
                    }
                  >
                    <div className="relative aspect-[16/7] overflow-hidden bg-[#1D3D2D]">
                      {advert.image?.url ? (
                        <OptimizedImage
                          src={advert.image.url}
                          alt={advert.image.alt || advert.title}
                          fill
                          sizes="(max-width: 1024px) 100vw, 40vw"
                          className="object-cover"
                        />
                      ) : (
                        <div className="grid h-full place-items-center text-[#E9C94F]">
                          <ImagePlus size={28} />
                        </div>
                      )}
                      <span
                        className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-[10px] font-bold ${
                          advert.isActive
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-white/90 text-slate-600"
                        }`}
                      >
                        {isExpired
                          ? "Expired"
                          : advert.isActive
                            ? "Active"
                            : "Paused"}
                      </span>
                      {advert.isFeatured && (
                        <span className="absolute right-3 top-3 rounded-full bg-[#F0D45D] px-2.5 py-1 text-[10px] font-extrabold text-[#263D2D]">
                          Featured
                        </span>
                      )}
                    </div>
                    <div className="space-y-3 p-3.5">
                      <div>
                        <h3 className="text-sm font-extrabold text-[#18352A]">
                          {advert.title}
                        </h3>
                        <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">
                          {advert.description || "No description provided."}
                        </p>
                      </div>
                      <div className="grid grid-cols-4 gap-1 rounded-xl bg-[#F7F9F5] px-2.5 py-2">
                        <div className="min-w-0">
                          <p className="flex items-center gap-1 text-[10px] text-slate-500">
                            <Eye size={10} /> Views
                          </p>
                          <p className="mt-1 text-xs font-extrabold tabular-nums text-[#244A37]">
                            {Number(advert.impressions || 0).toLocaleString(
                              "en-NG",
                            )}
                          </p>
                        </div>
                        <div className="min-w-0">
                          <p className="flex items-center gap-1 text-[10px] text-slate-500">
                            <MousePointerClick size={10} /> Clicks
                          </p>
                          <p className="mt-1 text-xs font-extrabold tabular-nums text-[#244A37]">
                            {Number(advert.clicks || 0).toLocaleString("en-NG")}
                          </p>
                        </div>
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold text-slate-500">
                            Starts
                          </p>
                          <p className="mt-1 text-[10px] font-extrabold leading-4 text-[#244A37]">
                            {formatDateTime(advert.startsAt).replace(
                              ", ",
                              "\n",
                            )}
                          </p>
                        </div>
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold text-slate-500">
                            Expires
                          </p>
                          <p className="mt-1 text-[10px] font-extrabold leading-4 text-[#244A37]">
                            {formatDateTime(advert.endsAt).replace(", ", "\n")}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 border-t border-[#EEF1EC] pt-3">
                        <button
                          type="button"
                          onClick={() => startEdit(advert)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDE6DC] px-3 py-2 text-xs font-bold text-[#31543D] transition hover:bg-[#F5F8F2]"
                        >
                          <Pencil size={13} /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleActive(advert)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDE6DC] px-3 py-2 text-xs font-bold text-[#31543D] transition hover:bg-[#F5F8F2]"
                        >
                          {advert.isActive ? (
                            <Pause size={13} />
                          ) : (
                            <Play size={13} />
                          )}
                          {advert.isActive ? "Pause" : "Activate"}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteAdvert(advert)}
                          className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-red-100 px-3 py-2 text-xs font-bold text-red-600 transition hover:bg-red-50"
                        >
                          <Trash2 size={13} /> Delete
                        </button>
                      </div>
                    </div>
                  </div>
                  {isExpired && (
                    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#10251B]/50 p-4 text-center backdrop-blur-[1px]">
                      <span className="rounded-full bg-amber-300 px-4 py-1.5 text-[11px] font-black tracking-[.14em] text-[#382900]">
                        ADVERT EXPIRED
                      </span>
                      <p className="mt-2 text-sm font-bold text-white">
                        {canRepost
                          ? "Permanent deletion in"
                          : "Recovery period ended"}
                      </p>
                      {canRepost && (
                        <p className="mt-1 font-mono text-xl font-black tabular-nums text-white">
                          {countdown(status.remaining)}
                        </p>
                      )}
                      {canRepost && (
                        <button
                          type="button"
                          onClick={() => repostExpiredAdvert(advert)}
                          className="mt-3 rounded-xl bg-[#F0D45D] px-5 py-2.5 text-xs font-extrabold text-[#18352A] shadow-lg"
                        >
                          Post advert
                        </button>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {deleteTarget && (
        <div
          className="fixed inset-0 z-[130] flex items-center justify-center bg-[#10251B]/65 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !deleting)
              setDeleteTarget(null);
          }}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-advert-title"
            className="w-full max-w-md rounded-3xl border border-[#E5EBDD] bg-[#FBFCF9] p-5 shadow-2xl sm:p-6"
          >
            <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-red-50 text-red-600">
              <Trash2 size={22} />
            </div>
            <h2
              id="delete-advert-title"
              className="mt-4 text-center text-lg font-extrabold text-[#18352A]"
            >
              Delete this advertisement?
            </h2>
            <p className="mt-2 text-center text-sm leading-6 text-slate-500">
              “{deleteTarget.title}” will be removed, including its uploaded
              image. This cannot be undone.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-[#DDE6DC] bg-white px-5 py-2.5 text-sm font-bold text-[#31543D] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={confirmDeleteAdvert}
                className="rounded-xl bg-red-600 px-5 py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-red-700 disabled:opacity-60"
              >
                {deleting ? "Deleting…" : "Delete advert"}
              </button>
            </div>
          </section>
        </div>
      )}

      {formOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-[#10251B]/65 p-2 backdrop-blur-sm sm:p-5"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeForm();
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="advert-form-title"
            className="flex max-h-[94dvh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/50 bg-[#FBFCF9] shadow-2xl sm:rounded-3xl"
          >
            <header className="flex shrink-0 items-center justify-between gap-3 border-b border-[#E6EBE3] bg-white px-4 py-3.5 sm:px-6">
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#F7F0D6] text-[#92721C]">
                  <Megaphone size={19} />
                </span>
                <div className="min-w-0">
                  <p className="text-[10px] font-extrabold uppercase tracking-[.16em] text-[#A77C1E]">
                    {editingId ? "Update campaign" : "New campaign"}
                  </p>
                  <h2
                    id="advert-form-title"
                    className="truncate text-base font-extrabold text-[#18352A] sm:text-lg"
                  >
                    {editingId ? "Edit advertisement" : "Create advertisement"}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={closeForm}
                disabled={saving || analysingImage}
                aria-label="Close form"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-slate-200 text-slate-500 transition hover:bg-slate-50"
              >
                <X size={17} />
              </button>
            </header>

            <form
              onSubmit={submitForm}
              className="min-h-0 flex-1 overflow-y-auto"
            >
              <div className="grid gap-5 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_300px]">
                <div className="space-y-4">
                  <div className="rounded-xl border border-[#E4EADF] bg-white p-3.5">
                    <p className="text-[10px] font-extrabold uppercase tracking-[.14em] text-[#A77C1E]">
                      Selected placement
                    </p>
                    <div className="mt-2 flex items-center gap-2.5">
                      {form.placement === "homepage" ? (
                        <House size={17} className="text-[#31543D]" />
                      ) : (
                        <Store size={17} className="text-[#31543D]" />
                      )}
                      <div>
                        <p className="text-sm font-extrabold text-[#18352A]">
                          {
                            placements.find(
                              (item) => item.id === form.placement,
                            )?.title
                          }
                        </p>
                        <p className="text-xs text-slate-500">
                          {
                            placements.find(
                              (item) => item.id === form.placement,
                            )?.description
                          }
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="space-y-1.5 text-xs font-bold text-slate-600">
                      Advert title
                      <input
                        required
                        name="title"
                        maxLength={120}
                        value={form.title}
                        onChange={updateField}
                        className={fieldClass}
                        placeholder="e.g. Discover the latest collection"
                      />
                    </label>
                    <label className="space-y-1.5 text-xs font-bold text-slate-600">
                      Eyebrow
                      <input
                        name="eyebrow"
                        maxLength={80}
                        value={form.eyebrow}
                        onChange={updateField}
                        className={fieldClass}
                        placeholder="FEATURED ON KADUNA EXPLORER"
                      />
                    </label>
                    <label className="space-y-1.5 text-xs font-bold text-slate-600 sm:col-span-2">
                      Description
                      <textarea
                        name="description"
                        maxLength={280}
                        value={form.description}
                        onChange={updateField}
                        className={fieldClass}
                        rows={3}
                        placeholder="Short supporting message"
                      />
                    </label>
                    <label className="space-y-1.5 text-xs font-bold text-slate-600">
                      Button text
                      <input
                        name="buttonText"
                        maxLength={40}
                        value={form.buttonText}
                        onChange={updateField}
                        className={fieldClass}
                      />
                    </label>
                    <label className="space-y-1.5 text-xs font-bold text-slate-600">
                      Destination URL or path
                      <input
                        name="targetUrl"
                        value={form.targetUrl}
                        onChange={updateField}
                        className={fieldClass}
                        placeholder="/marketplace/products"
                      />
                    </label>
                    <section className="sm:col-span-2 rounded-2xl border border-[#D8E3D2] bg-[#F6F8F1] p-3.5 sm:p-4">
                      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex min-w-0 items-start gap-2.5">
                          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#E8F0DF] text-[#31543D]">
                            <CalendarDays size={17} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <h3 className="text-sm font-extrabold text-[#18352A]">
                              Event details{" "}
                              <span className="font-semibold text-slate-500">
                                (optional)
                              </span>
                            </h3>
                            <p className="mt-0.5 text-[11px] leading-4 text-slate-500">
                              Add event dates, times and venue. Leave individual
                              fields blank when they do not apply.
                            </p>
                          </div>
                        </div>
                        <label className="inline-flex shrink-0 cursor-pointer items-center gap-2.5 rounded-xl border border-[#D8E3D2] bg-white px-3 py-2.5">
                          <input
                            type="checkbox"
                            role="switch"
                            name="showEventDetails"
                            checked={Boolean(form.showEventDetails)}
                            onChange={updateField}
                            className="peer sr-only"
                            aria-label="Show event details on advert"
                          />
                          <span
                            aria-hidden="true"
                            className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors ${form.showEventDetails ? "bg-[#176B48]" : "bg-slate-300"}`}
                          >
                            <span
                              className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${form.showEventDetails ? "translate-x-5" : "translate-x-0"}`}
                            />
                          </span>
                          <span className="text-xs font-extrabold text-[#18352A]">
                            {form.showEventDetails
                              ? "Show on advert"
                              : "Hidden from advert"}
                          </span>
                        </label>
                      </div>
                      <p className="mb-3 pl-0.5 text-[11px] leading-4 text-slate-500">
                        Turn this off to hide all event information from the
                        public advert. Your saved details will be kept.
                      </p>
                      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                        <label className="space-y-1.5 text-xs font-bold text-slate-600">
                          Event start date
                          <input
                            type="date"
                            name="eventStartDate"
                            value={form.eventStartDate}
                            onChange={updateField}
                            className={fieldClass}
                          />
                        </label>
                        <label className="space-y-1.5 text-xs font-bold text-slate-600">
                          Event end date
                          <input
                            type="date"
                            name="eventEndDate"
                            value={form.eventEndDate}
                            onChange={updateField}
                            min={form.eventStartDate || undefined}
                            className={fieldClass}
                          />
                        </label>
                        <label className="space-y-1.5 text-xs font-bold text-slate-600">
                          Start time
                          <input
                            type="time"
                            name="eventStartTime"
                            value={form.eventStartTime}
                            onChange={updateField}
                            className={fieldClass}
                          />
                        </label>
                        <label className="space-y-1.5 text-xs font-bold text-slate-600">
                          End time
                          <input
                            type="time"
                            name="eventEndTime"
                            value={form.eventEndTime}
                            onChange={updateField}
                            className={fieldClass}
                          />
                        </label>
                        <label className="space-y-1.5 text-xs font-bold text-slate-600 sm:col-span-2 xl:col-span-4">
                          Event venue / location
                          <input
                            name="eventVenue"
                            maxLength={140}
                            value={form.eventVenue}
                            onChange={updateField}
                            className={fieldClass}
                            placeholder="e.g. Murtala Square, Kaduna"
                          />
                        </label>
                      </div>
                    </section>

                    <label className="space-y-1.5 text-xs font-bold text-slate-600">
                      Campaign start (ad becomes active)
                      <input
                        type="datetime-local"
                        name="startsAt"
                        value={form.startsAt}
                        onChange={updateField}
                        className={fieldClass}
                      />
                    </label>
                    <label className="space-y-1.5 text-xs font-bold text-slate-600">
                      Campaign end (ad expires)
                      <input
                        type="datetime-local"
                        name="endsAt"
                        value={form.endsAt}
                        onChange={updateField}
                        className={fieldClass}
                      />
                    </label>
                    <label className="space-y-1.5 text-xs font-bold text-slate-600">
                      Display order
                      <input
                        type="number"
                        name="displayOrder"
                        value={form.displayOrder}
                        onChange={updateField}
                        className={fieldClass}
                      />
                    </label>
                    <label className="space-y-1.5 text-xs font-bold text-slate-600">
                      Promotional images (maximum 3)
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/avif"
                        multiple
                        onChange={(event) => {
                          const selected = Array.from(event.target.files || []);
                          const nextTotal =
                            keptImages.length + images.length + selected.length;
                          if (nextTotal > 3) {
                            setError(
                              `You can add ${Math.max(0, 3 - keptImages.length - images.length)} more image(s). An advert can contain a maximum of 3.`,
                            );
                            event.target.value = "";
                            return;
                          }
                          setError("");
                          setImages((current) => [...current, ...selected]);
                          event.target.value = "";
                        }}
                        className={`${fieldClass} file:mr-2 file:rounded-lg file:border-0 file:bg-[#EDF3E8] file:px-2.5 file:py-2`}
                      />
                      <span className="block text-[10px] font-normal text-slate-400">
                        {keptImages.length + images.length}/3 images selected.
                        Remove an image below before adding another. One image
                        fills the artwork area; 2 stack vertically; 3 show 2
                        above and 1 full-width below.
                      </span>
                    </label>
                    {(keptImages.length > 0 || images.length > 0) && (
                      <div className="rounded-xl border border-[#E4EADF] bg-white p-3">
                        <p className="mb-2 text-[11px] font-extrabold text-[#18352A]">
                          Uploaded artwork · remove any image
                        </p>
                        <div className="grid grid-cols-3 gap-2">
                          {keptImages.map((item, index) => (
                            <div
                              key={`saved-${item.publicId || item.url}-${index}`}
                              className="relative aspect-[4/3] overflow-hidden rounded-lg border border-[#E4EADF] bg-slate-100"
                            >
                              <OptimizedImage
                                src={item.url}
                                alt={
                                  item.alt || `Saved advert image ${index + 1}`
                                }
                                fill
                                sizes="120px"
                                className="object-contain"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  setKeptImages((current) =>
                                    current.filter(
                                      (_, itemIndex) => itemIndex !== index,
                                    ),
                                  );
                                  setError("");
                                }}
                                disabled={saving}
                                aria-label={`Remove saved image ${index + 1}`}
                                title="Remove this image"
                                className="absolute right-1 top-1 grid h-7 w-7 place-items-center rounded-full bg-red-600 text-white shadow hover:bg-red-700 disabled:opacity-50"
                              >
                                <X size={14} />
                              </button>
                              <span className="absolute bottom-1 left-1 rounded bg-black/65 px-1.5 py-0.5 text-[8px] font-bold text-white">
                                Saved
                              </span>
                            </div>
                          ))}
                          {images.map((file, index) => {
                            const objectUrl =
                              previewUrls[keptImages.length + index];
                            return (
                              <div
                                key={`new-${file.name}-${file.lastModified}-${index}`}
                                className="relative aspect-[4/3] overflow-hidden rounded-lg border border-[#E4EADF] bg-slate-100"
                              >
                                {objectUrl ? (
                                  <img
                                    src={objectUrl}
                                    alt={`New advert image ${index + 1}`}
                                    className="h-full w-full object-contain"
                                  />
                                ) : null}
                                <button
                                  type="button"
                                  onClick={() =>
                                    setImages((current) =>
                                      current.filter(
                                        (_, itemIndex) => itemIndex !== index,
                                      ),
                                    )
                                  }
                                  disabled={saving}
                                  aria-label={`Remove new image ${index + 1}`}
                                  title="Remove this image"
                                  className="absolute right-1 top-1 grid h-7 w-7 place-items-center rounded-full bg-red-600 text-white shadow hover:bg-red-700 disabled:opacity-50"
                                >
                                  <X size={14} />
                                </button>
                                <span className="absolute bottom-1 left-1 rounded bg-emerald-800/85 px-1.5 py-0.5 text-[8px] font-bold text-white">
                                  New
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-x-5 gap-y-2 rounded-xl border border-[#E4EADF] bg-white px-3.5 py-3 text-xs text-slate-600">
                    {[
                      ["isActive", "Publish as active"],
                      ["isFeatured", "Featured priority"],
                      ["openInNewTab", "Open link in new tab"],
                    ].map(([name, label]) => (
                      <label
                        key={name}
                        className="inline-flex items-center gap-2"
                      >
                        <input
                          type="checkbox"
                          name={name}
                          checked={form[name]}
                          onChange={updateField}
                          className="h-4 w-4 accent-[#176B48]"
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                </div>

                <aside className="space-y-3">
                  <div className="overflow-hidden rounded-2xl border border-[#DDE6DB] bg-[#1D3D2D]">
                    <div className="flex items-center justify-between px-3 py-2.5">
                      <span className="text-[10px] font-extrabold uppercase tracking-[.14em] text-[#F0D45D]">
                        Creative preview
                      </span>
                      <span className="rounded-full bg-white/10 px-2 py-1 text-[9px] font-bold text-white/80">
                        {form.placement === "homepage"
                          ? "Homepage"
                          : "Store Directory"}
                      </span>
                    </div>
                    <div
                      className={`relative grid min-h-[190px] gap-3 overflow-hidden p-3 ${
                        previewUrls.length === 1
                          ? "grid-cols-[.72fr_1.28fr]"
                          : "grid-cols-[1.05fr_.95fr]"
                      }`}
                      style={{
                        background: `linear-gradient(125deg, ${palette.background}, ${palette.secondary})`,
                        color: palette.foreground,
                      }}
                    >
                      <div
                        className={`relative z-[1] flex min-w-0 flex-col items-start justify-center ${
                          previewUrls.length === 1 ? "gap-1.5" : "gap-2"
                        } py-2`}
                      >
                        <p
                          className="text-[9px] font-extrabold uppercase tracking-[.12em]"
                          style={{ color: palette.accent }}
                        >
                          {form.eyebrow || "FEATURED ON KADUNA EXPLORER"}
                        </p>
                        <p
                          className={`font-extrabold leading-tight ${
                            previewUrls.length === 1
                              ? "line-clamp-4 text-[13px]"
                              : "line-clamp-3 text-base"
                          }`}
                        >
                          {form.title || "Your advert headline"}
                        </p>
                        <p
                          className={`leading-relaxed opacity-85 ${
                            previewUrls.length === 1
                              ? "line-clamp-3 text-[9px]"
                              : "line-clamp-3 text-[10px]"
                          }`}
                        >
                          {form.description ||
                            "Your supporting message will appear here."}
                        </p>
                        {form.showEventDetails &&
                          (form.eventStartDate ||
                            form.eventEndDate ||
                            form.eventStartTime ||
                            form.eventEndTime ||
                            form.eventVenue.trim()) && (
                            <div className="mt-1.5 flex w-full flex-col gap-1 text-[9px] font-semibold leading-tight opacity-95">
                              {formatEventDateRange(
                                form.eventStartDate,
                                form.eventEndDate,
                              ) ? (
                                <span className="inline-flex min-w-0 items-center gap-1.5">
                                  <CalendarDays
                                    size={10}
                                    className="shrink-0"
                                  />
                                  <span className="truncate">
                                    {formatEventDateRange(
                                      form.eventStartDate,
                                      form.eventEndDate,
                                    )}
                                  </span>
                                </span>
                              ) : null}
                              {(form.eventStartTime || form.eventEndTime) && (
                                <span className="inline-flex min-w-0 items-center gap-1.5">
                                  <Clock3 size={10} className="shrink-0" />
                                  <span className="truncate">
                                    {form.eventStartTime && form.eventEndTime
                                      ? `${formatEventTime(form.eventStartTime)} – ${formatEventTime(form.eventEndTime)}`
                                      : form.eventStartTime
                                        ? `From ${formatEventTime(form.eventStartTime)}`
                                        : `Until ${formatEventTime(form.eventEndTime)}`}
                                  </span>
                                </span>
                              )}
                              {form.eventVenue.trim() ? (
                                <span className="inline-flex min-w-0 items-center gap-1.5">
                                  <MapPin size={10} className="shrink-0" />
                                  <span className="truncate">
                                    {form.eventVenue.trim()}
                                  </span>
                                </span>
                              ) : null}
                            </div>
                          )}
                        <span
                          className="mt-1 inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[10px] font-extrabold"
                          style={{
                            background: palette.accent,
                            color: palette.accentForeground || "#17251E",
                          }}
                        >
                          {form.buttonText || "Discover more"}{" "}
                          <ArrowUpRight size={12} />
                        </span>
                      </div>
                      <div
                        className={`relative grid min-h-[160px] min-w-0 overflow-visible ${
                          previewUrls.length === 1
                            ? "grid-cols-1 grid-rows-1"
                            : previewUrls.length === 2
                              ? "grid-cols-1 grid-rows-2"
                              : "grid-cols-2 grid-rows-2"
                        }`}
                      >
                        {previewUrls.length ? (
                          previewUrls.slice(0, 3).map((url, index) => (
                            <div
                              key={`${url}-${index}`}
                              className={`relative isolate flex min-h-0 min-w-0 items-center justify-center overflow-hidden rounded-lg ${
                                previewUrls.length === 3 && index === 2
                                  ? "col-span-2"
                                  : ""
                              }`}
                              style={{ backgroundColor: palette.background }}
                            >
                              <img
                                src={url}
                                alt={`${form.title || "Advertisement artwork"} ${index + 1}`}
                                className={`relative z-[1] h-full w-full ${previewUrls.length === 1 ? "object-cover" : "object-contain"}`}
                                style={{ backgroundColor: "transparent" }}
                              />
                            </div>
                          ))
                        ) : (
                          <div className="col-span-2 row-span-2 flex flex-col items-center justify-center gap-2 text-white/65">
                            <ImagePlus size={26} />
                            <span className="text-center text-[10px] font-semibold">
                              Upload up to 3 images to preview
                            </span>
                          </div>
                        )}
                      </div>
                      {analysingImage ? (
                        <span className="absolute bottom-2 left-3 z-10 rounded-full bg-black/35 px-2 py-1 text-[9px] font-bold text-white">
                          Analysing image colours…
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#E4EADF] bg-white p-3">
                    <p className="text-xs font-extrabold text-[#18352A]">
                      Campaign schedule
                    </p>
                    <p className="mt-1 text-[11px] leading-5 text-slate-500">
                      {form.startsAt
                        ? `Starts ${new Date(form.startsAt).toLocaleString("en-NG")}`
                        : "Start date will be managed by the campaign schedule."}
                    </p>
                    <p className="text-[11px] leading-5 text-slate-500">
                      {form.endsAt
                        ? `Ends ${new Date(form.endsAt).toLocaleString("en-NG")}`
                        : "No end date selected."}
                    </p>
                  </div>
                </aside>
              </div>

              {error && (
                <div className="mx-4 mb-3 rounded-xl border border-red-100 bg-red-50 px-3 py-2.5 text-xs text-red-700 sm:mx-6">
                  {error}
                </div>
              )}

              <footer className="sticky bottom-0 flex flex-wrap items-center justify-between gap-2 border-t border-[#E6EBE3] bg-white/95 px-4 py-3 backdrop-blur sm:px-6">
                <p className="hidden text-[11px] text-slate-400 sm:block">
                  {form.isActive
                    ? "This campaign will be active when saved."
                    : "This campaign will be saved as paused."}
                </p>
                <div className="ml-auto flex gap-2">
                  <button
                    type="button"
                    onClick={closeForm}
                    disabled={saving || analysingImage}
                    className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 transition hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving || analysingImage}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#1D3D2D] px-4 py-2.5 text-xs font-extrabold text-[#F0D45D] transition hover:bg-[#244A37] disabled:opacity-60"
                  >
                    {saving ? (
                      <RefreshCw size={14} className="animate-spin" />
                    ) : (
                      <CheckCircle2 size={14} />
                    )}
                    {saving
                      ? "Saving…"
                      : editingId
                        ? "Save changes"
                        : "Create advert"}
                  </button>
                </div>
              </footer>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
