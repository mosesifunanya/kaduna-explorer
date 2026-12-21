"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  ImagePlus,
  LoaderCircle,
  Plus,
  Save,
  Store,
  Phone,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { apiRequest } from "@/lib/api";
import { uploadImagesDirectly } from "@/lib/cloudinaryUploads";
import { useAuth } from "@/components/AuthProvider";
import { notify } from "@/lib/notify";
import OptimizedImage from "@/components/OptimizedImage";
import MarketplaceRevealController from "@/components/marketplace/MarketplaceRevealController";
import MarketplaceSellerLocationPicker from "@/components/marketplace/MarketplaceSellerLocationPicker";
import styles from "./store-profile.module.css";

const emptyStore = {
  name: "",
  description: "",
  category: "",
  address: "",
  city: "Kaduna",
  lga: "",
  location: null,
  openingHours: [],
  gallery: [],
  phoneNumber: "",
  phoneEnabled: false,
  socialLinks: [],
};

const normalizeNigerianPhone = (value) => {
  const digits = String(value || "").replace(/\D/g, "");
  if (!digits) return "";

  let nationalNumber = digits;
  if (digits.startsWith("234") && digits.length === 13) {
    nationalNumber = digits.slice(3);
  } else if (digits.startsWith("0") && digits.length === 11) {
    nationalNumber = digits.slice(1);
  } else if (digits.length !== 10) {
    return null;
  }

  // Supported Nigerian mobile prefixes after +234: 70, 71, 72, 80, 81, 90 and 91.
  if (!/^(70|71|72|80|81|90|91)\d{8}$/.test(nationalNumber)) return null;
  return `+234${nationalNumber}`;
};

const getSocialProfileUrl = (value, platform) => {
  const raw = String(value || "").trim();
  if (!raw) return { url: "", error: "missing" };
  try {
    const parsed = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    const allowedDomains = (platform?.domains || []).map((domain) =>
      String(domain)
        .toLowerCase()
        .replace(/^www\./, ""),
    );
    const hostname = parsed.hostname.toLowerCase().replace(/^www\./, "");
    if (!allowedDomains.includes(hostname)) {
      return { url: "", error: "domain" };
    }
    if (
      parsed.username ||
      parsed.password ||
      !["http:", "https:"].includes(parsed.protocol)
    ) {
      return { url: "", error: "invalid" };
    }
    parsed.protocol = "https:";
    parsed.hostname = hostname;
    parsed.search = "";
    parsed.hash = "";
    return { url: parsed.toString(), error: "" };
  } catch {
    return { url: "", error: "invalid" };
  }
};

export default function SellerStoreProfilePage() {
  const router = useRouter();
  const { authStatus } = useAuth();
  const [stores, setStores] = useState([]);
  const [storeId, setStoreId] = useState("");
  const [draft, setDraft] = useState(emptyStore);
  const [branding, setBranding] = useState({ logo: null, banner: null });
  const [limits, setLimits] = useState({});
  const [usage, setUsage] = useState({});
  const [categories, setCategories] = useState([]);
  const [socialPlatforms, setSocialPlatforms] = useState([]);
  const [subscriptionStatus, setSubscriptionStatus] = useState("inactive");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingContacts, setSavingContacts] = useState(false);
  const [uploading, setUploading] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [galleryFiles, setGalleryFiles] = useState([]);
  const [galleryWatermarkEnabled, setGalleryWatermarkEnabled] = useState(false);
  const [galleryPreviews, setGalleryPreviews] = useState([]);
  const [previewImage, setPreviewImage] = useState(null);

  const activeStore = useMemo(
    () => stores.find((item) => String(item._id) === String(storeId)) || null,
    [stores, storeId],
  );
  const subscriptionActive = subscriptionStatus === "active";
  const socialAllowance = Math.max(0, Number(limits.businessSocialLinks || 0));
  const accountSocialUsage = Math.max(
    0,
    Number(limits.businessSocialLinksUsed || 0),
  );
  const currentStoreSocialUsage = (activeStore?.socialLinks || []).filter(
    (link) => link.isActive !== false && link.isRemoved !== true,
  ).length;
  // Keep the allowance account-wide while allowing this store to retain its existing slots.
  const currentStoreSocialCapacity = Math.max(
    0,
    Math.min(
      socialAllowance,
      socialAllowance - accountSocialUsage + currentStoreSocialUsage,
    ),
  );
  const selectedSocialCount = (draft.socialLinks || []).length;
  const socialSlotsFull = selectedSocialCount >= currentStoreSocialCapacity;
  const galleryLimit = Number(limits.storeImages || 0);
  const galleryRemaining = Math.max(
    0,
    galleryLimit - (draft.gallery?.length || 0) - galleryFiles.length,
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [response, categoryResponse, socialResponse] = await Promise.all([
        apiRequest("marketplace-sellers/me/stores"),
        apiRequest("marketplace-mood-categories").catch(() => ({
          data: { categories: [] },
        })),
        apiRequest("marketplace-sellers/social-platforms").catch(() => ({
          data: { platforms: [] },
        })),
      ]);
      const data = response?.data || {};
      const nextStores = data.stores || [];
      setStores(nextStores);
      setStoreId(
        (current) =>
          current || data.defaultStoreId || String(nextStores[0]?._id || ""),
      );
      setBranding(data.branding || { logo: null, banner: null });
      setLimits(data.limits || {});
      setUsage(data.usage || {});
      setSubscriptionStatus(data.subscriptionStatus || "inactive");
      setCategories(categoryResponse?.data?.categories || []);
      setSocialPlatforms(socialResponse?.data?.platforms || []);
    } catch (requestError) {
      setError(requestError.message || "We couldn't load your Store Profile.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authStatus === "unauthenticated") {
      router.replace(
        `/login?returnTo=${encodeURIComponent("/marketplace/seller/store-profile")}`,
      );
      return;
    }
    if (authStatus !== "authenticated") return;

    let cancelled = false;
    const verifySellerAccess = async () => {
      setLoading(true);
      setError("");
      try {
        // Sign-in alone does not grant access to the private seller workspace.
        const response = await apiRequest("marketplace-sellers/me");
        const application = response?.data?.application || null;

        if (application?.status !== "approved") {
          if (!cancelled) router.replace("/marketplace/seller/apply");
          return;
        }

        if (!cancelled) await load();
      } catch (requestError) {
        if (!cancelled) {
          setError(
            requestError.message ||
              "We couldn't verify your seller account. Please try again.",
          );
          setLoading(false);
        }
      }
    };

    verifySellerAccess();
    return () => {
      cancelled = true;
    };
  }, [authStatus, load, router]);

  useEffect(() => {
    const previews = galleryFiles.map((file) => ({
      file,
      url: URL.createObjectURL(file),
    }));
    setGalleryPreviews(previews);

    return () => {
      previews.forEach(({ url }) => URL.revokeObjectURL(url));
    };
  }, [galleryFiles]);

  useEffect(() => {
    if (!activeStore) return;
    setDraft({
      ...emptyStore,
      ...activeStore,
      openingHours: activeStore.openingHours || [],
      gallery: activeStore.gallery || [],
      phoneNumber: activeStore.phoneNumber || "",
      phoneEnabled: Boolean(activeStore.phoneNumber),
      socialLinks: (activeStore.socialLinks || []).map((link) => ({
        platform: link.platform,
        url: link.url,
      })),
    });
    setGalleryFiles([]);
  }, [activeStore]);

  const updateDraft = (field, value) =>
    setDraft((current) => ({ ...current, [field]: value }));

  const removeSelectedGalleryImage = (index) => {
    setGalleryFiles((current) =>
      current.filter((_, itemIndex) => itemIndex !== index),
    );
  };

  const toggleSocialPlatform = (platform, checked) => {
    const current = draft.socialLinks || [];
    if (checked) {
      if (current.some((item) => item.platform === platform)) return;
      updateDraft("socialLinks", [...current, { platform, url: "" }]);
    } else {
      updateDraft(
        "socialLinks",
        current.filter((item) => item.platform !== platform),
      );
    }
  };

  const updateSocialUrl = (platform, url) => {
    updateDraft(
      "socialLinks",
      (draft.socialLinks || []).map((item) =>
        item.platform === platform ? { ...item, url } : item,
      ),
    );
  };

  const uploadBranding = async (kind, file) => {
    if (!file) return;
    setUploading(kind);
    let uploadedAsset = null;
    try {
      const [asset] = await uploadImagesDirectly([file], {
        folder: "kaduna-explorer/marketplace/store-branding",
      });
      uploadedAsset = asset;
      const response = await apiRequest(
        "marketplace-sellers/me/store-branding",
        {
          method: "PATCH",
          body: { [kind]: asset },
        },
      );
      setBranding((current) => ({
        ...current,
        [kind]: response?.data?.branding?.[kind] || asset,
      }));
      notify.success(
        kind === "logo" ? "Store logo updated" : "Store cover updated",
        "Your free seller branding has been saved.",
      );
    } catch (uploadError) {
      if (uploadedAsset) {
        await apiRequest("uploads/cleanup-marketplace", {
          method: "POST",
          body: { assets: [uploadedAsset] },
        }).catch(() => {});
      }
      notify.error(
        "Branding upload failed",
        uploadError.message || "Please try again.",
      );
    } finally {
      setUploading("");
    }
  };

  const removeBranding = async (kind) => {
    setUploading(kind);
    try {
      const response = await apiRequest(
        "marketplace-sellers/me/store-branding",
        {
          method: "PATCH",
          body: { [kind]: null },
        },
      );
      setBranding((current) => ({
        ...current,
        [kind]: response?.data?.branding?.[kind] || null,
      }));
      notify.success(
        "Custom branding removed",
        "The Kaduna Explorer fallback will appear on your storefront.",
      );
    } catch (requestError) {
      notify.error(
        "Couldn't remove branding",
        requestError.message || "Please try again.",
      );
    } finally {
      setUploading("");
    }
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    if (!activeStore) return;
    setSaving(true);
    try {
      const response = await apiRequest(
        `marketplace-sellers/me/stores/${activeStore._id}`,
        {
          method: "PATCH",
          body: {
            name: draft.name,
            description: draft.description,
            category: draft.category,
            address: draft.address,
            city: draft.city,
            lga: draft.lga,
            location: draft.location,
            openingHours: draft.openingHours,
            gallery: draft.gallery,
          },
        },
      );
      const updated = response?.data?.store;
      setStores((current) =>
        current.map((item) =>
          String(item._id) === String(updated?._id) ? updated : item,
        ),
      );
      notify.success(
        "Store Profile saved",
        "Your storefront details are up to date.",
      );
    } catch (saveError) {
      notify.error(
        "Couldn't save Store Profile",
        saveError.message || "Please check the details and try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  const saveContactOptions = async () => {
    if (!activeStore) return;
    const normalizedPhone = draft.phoneEnabled
      ? normalizeNigerianPhone(draft.phoneNumber)
      : "";
    if (draft.phoneEnabled && !normalizedPhone) {
      notify.error(
        "Check the phone number",
        "Enter a valid Nigerian mobile number. After +234, use 70, 71, 72, 80, 81, 90 or 91 followed by 8 digits.",
      );
      return;
    }

    const normalizedSocialLinks = [];
    let invalidSocial = null;
    for (const link of draft.socialLinks || []) {
      const platform = socialPlatforms.find(
        (item) => item.platform === link.platform,
      );
      const result = getSocialProfileUrl(link.url, platform);
      if (result.error) {
        invalidSocial = { link, platform, error: result.error };
        break;
      }
      normalizedSocialLinks.push({ platform: link.platform, url: result.url });
    }
    if (invalidSocial) {
      const label =
        invalidSocial.platform?.platform === "x"
          ? "X"
          : (
              invalidSocial.platform?.platform ||
              invalidSocial.link.platform ||
              "Social"
            ).replace(/^./, (char) => char.toUpperCase());
      const domains = (invalidSocial.platform?.domains || []).join(" or ");
      const message =
        invalidSocial.error === "missing"
          ? `Add your ${label} profile URL, or untick ${label} if you do not want it displayed.`
          : invalidSocial.error === "domain"
            ? `This link is not a ${label} profile. Use a link from ${domains || "the approved platform"}.`
            : `Enter a valid ${label} profile URL.`;
      notify.error(`${label} profile needs attention`, message);
      return;
    }

    setSavingContacts(true);
    try {
      const response = await apiRequest(
        `marketplace-sellers/me/stores/${activeStore._id}`,
        {
          method: "PATCH",
          body: {
            phoneNumber: normalizedPhone,
            socialLinks: normalizedSocialLinks,
          },
        },
      );
      const updated = response?.data?.store;
      if (updated) {
        setStores((current) =>
          current.map((item) =>
            String(item._id) === String(updated._id) ? updated : item,
          ),
        );
        setDraft((current) => ({
          ...current,
          phoneNumber: normalizedPhone,
          socialLinks: normalizedSocialLinks,
        }));
      }
      notify.success(
        "Contact options saved",
        "Your storefront contact details have been updated.",
      );
    } catch (saveError) {
      notify.error(
        "Couldn't save contact options",
        saveError.message || "Please check the details and try again.",
      );
    } finally {
      setSavingContacts(false);
    }
  };

  const uploadGallery = async () => {
    if (!galleryFiles.length || !activeStore) return;
    if (!limits.storeImagesEnabled) {
      notify.warning(
        "Store gallery not included",
        "Your current package does not include additional store gallery images.",
      );
      return;
    }
    if (draft.gallery.length + galleryFiles.length > galleryLimit) {
      notify.warning(
        "Store image allowance reached",
        `Your package allows ${galleryLimit} gallery images per store.`,
      );
      return;
    }
    setUploading("gallery");
    let uploaded = [];
    try {
      uploaded = await uploadImagesDirectly(galleryFiles, {
        folder: "kaduna-explorer/marketplace/stores",
        concurrency: 3,
        watermarkText: galleryWatermarkEnabled
          ? draft.name || activeStore?.name || ""
          : "",
      });
      const nextGallery = [...draft.gallery, ...uploaded];
      const response = await apiRequest(
        `marketplace-sellers/me/stores/${activeStore._id}`,
        {
          method: "PATCH",
          body: { gallery: nextGallery },
        },
      );
      const updated = response?.data?.store;
      setDraft((current) => ({
        ...current,
        gallery: updated?.gallery || nextGallery,
      }));
      setStores((current) =>
        current.map((item) =>
          String(item._id) === String(updated?._id) ? updated : item,
        ),
      );
      setGalleryFiles([]);
      notify.success(
        "Store gallery updated",
        `${uploaded.length} image(s) added to your storefront.`,
      );
    } catch (uploadError) {
      if (uploaded.length) {
        await apiRequest("uploads/cleanup-marketplace", {
          method: "POST",
          body: { assets: uploaded },
        }).catch(() => {});
      }
      notify.error(
        "Gallery upload failed",
        uploadError.message || "Please retry the upload.",
      );
    } finally {
      setUploading("");
    }
  };

  const removeGalleryImage = async (publicId) => {
    if (!activeStore) return;
    const nextGallery = draft.gallery.filter(
      (image) => image.publicId !== publicId,
    );
    setSaving(true);
    try {
      const response = await apiRequest(
        `marketplace-sellers/me/stores/${activeStore._id}`,
        {
          method: "PATCH",
          body: { gallery: nextGallery },
        },
      );
      const updated = response?.data?.store;
      setDraft((current) => ({
        ...current,
        gallery: updated?.gallery || nextGallery,
      }));
      setStores((current) =>
        current.map((item) =>
          String(item._id) === String(updated?._id) ? updated : item,
        ),
      );
      notify.success(
        "Image removed",
        "The image has been removed from your store gallery.",
      );
    } catch (requestError) {
      notify.error(
        "Couldn't remove image",
        requestError.message || "Please try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  const createStore = async () => {
    setCreating(true);
    try {
      const response = await apiRequest("marketplace-sellers/me/stores", {
        method: "POST",
        body: {
          name: `New ${draft.category || "Kaduna"} store`,
          description: "Tell customers what this store offers.",
          category: draft.category || categories[0]?.name || "Fashion",
          address: draft.address || "Add your physical shop address",
          city: draft.city || "Kaduna",
          lga: draft.lga || "",
          location: draft.location,
        },
      });
      const created = response?.data?.store;
      await load();
      if (created?._id) setStoreId(String(created._id));
      notify.success(
        "Your storefront is ready",
        "You can now add your business details.",
      );
    } catch (requestError) {
      notify.error(
        "Couldn't create storefront",
        requestError.message || "Please try again.",
      );
    } finally {
      setCreating(false);
    }
  };

  if (loading || authStatus === "checking")
    return (
      <main className={styles.page}>
        <div className={styles.loading}>
          <LoaderCircle className={styles.spin} /> Loading Store Profile…
        </div>
      </main>
    );

  return (
    <>
      <MarketplaceRevealController />
      <main className={styles.page} data-marketplace-reveal-root>
        <div className={styles.shell}>
          <Link href="/marketplace/seller" className={styles.back}>
            <ArrowLeft size={15} /> Seller Workspace
          </Link>
          <header className={styles.heading} data-reveal>
            <div>
              <span className={styles.eyebrow}>
                YOUR BUSINESS, YOUR IDENTITY
              </span>
              <h1>Store Profile</h1>
              <p>Manage the public face of your Kaduna business.</p>
            </div>
            <span className={styles.status}>
              <BadgeCheck size={15} /> Seller account
            </span>
          </header>
          {error && (
            <div className={styles.error}>
              {error}
              <button type="button" onClick={load}>
                Try again
              </button>
            </div>
          )}
          <section className={styles.brandingCard} data-reveal>
            <div className={styles.cardHeading}>
              <div>
                <span className={styles.eyebrow}>FREE SELLER BRANDING</span>
                <h2>Make your store recognisable</h2>
                <p>
                  Every approved seller receives 1 logo and 1 cover image at no
                  extra subscription cost.
                </p>
              </div>
              <span className={styles.freeBadge}>FREE</span>
            </div>
            <div className={styles.brandingGrid}>
              <div className={styles.brandingItem}>
                <button
                  type="button"
                  className={styles.logoPreview}
                  onClick={() =>
                    branding.logo?.url && setPreviewImage(branding.logo.url)
                  }
                  aria-label="Preview store logo"
                >
                  {branding.logo?.url ? (
                    <OptimizedImage
                      src={branding.logo.url}
                      alt="Store logo preview"
                      fill
                      sizes="120px"
                    />
                  ) : (
                    <img
                      src="/assets/brand/k-logo.png"
                      alt="Kaduna Explorer logo"
                    />
                  )}
                </button>
                <div className={styles.brandingText}>
                  <strong>Store logo</strong>
                  <span>
                    Your logo helps customers recognise your business.
                  </span>
                  <label className={styles.uploadButton}>
                    <UploadCloud size={15} />{" "}
                    {uploading === "logo"
                      ? "Uploading…"
                      : branding.logo?.url
                        ? "Change logo"
                        : "Upload store logo"}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif"
                      disabled={!!uploading}
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (file) uploadBranding("logo", file);
                        event.target.value = "";
                      }}
                    />
                  </label>
                </div>
              </div>
              <div className={styles.brandingItem}>
                <button
                  type="button"
                  className={styles.bannerPreview}
                  onClick={() =>
                    branding.banner?.url && setPreviewImage(branding.banner.url)
                  }
                  aria-label="Preview store cover"
                >
                  {branding.banner?.url ? (
                    <OptimizedImage
                      src={branding.banner.url}
                      alt="Store cover preview"
                      fill
                      sizes="320px"
                    />
                  ) : (
                    <div>
                      <img
                        src="/assets/brand/logo-horizontal.png"
                        alt="Kaduna Explorer"
                      />
                      <strong>Good things happen close to home.</strong>
                    </div>
                  )}
                </button>
                <div className={styles.brandingText}>
                  <strong>Store cover</strong>
                  <span>Choose a wide image that introduces your shop.</span>
                  <label className={styles.uploadButton}>
                    <UploadCloud size={15} />{" "}
                    {uploading === "banner"
                      ? "Uploading…"
                      : branding.banner?.url
                        ? "Change cover"
                        : "Upload store cover"}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif"
                      disabled={!!uploading}
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (file) uploadBranding("banner", file);
                        event.target.value = "";
                      }}
                    />
                  </label>
                </div>
              </div>
            </div>
            <p className={styles.brandingNote}>
              Custom logo and cover images are free and remain available even
              when a paid seller subscription is inactive. Kaduna Explorer
              branding appears automatically when you have not uploaded your
              own.
            </p>
          </section>

          {!activeStore && (
            <section className={styles.extraCard} data-reveal>
              <div>
                <span className={styles.eyebrow}>YOUR STOREFRONT</span>
                <h2>Create your store</h2>
                <p>
                  Every seller account has 1 storefront where you can manage all
                  your products.
                </p>
              </div>
              <button
                type="button"
                onClick={createStore}
                disabled={!subscriptionActive || creating}
              >
                <Plus size={16} />{" "}
                {creating ? "Creating…" : "Create my storefront"}
              </button>
            </section>
          )}

          <section className={styles.galleryCard} data-reveal>
            <div className={styles.cardHeading}>
              <div>
                <span className={styles.eyebrow}>ADDITIONAL STORE PHOTOS</span>
                <h2>Store gallery</h2>
                <p>These images are separate from your free logo and cover.</p>
              </div>
              <span className={styles.usage}>
                {(draft.gallery?.length || 0) + galleryFiles.length} /{" "}
                {galleryLimit}
              </span>
            </div>
            <div className={styles.galleryGrid}>
              {(draft.gallery || []).map((image) => (
                <div key={image.publicId} className={styles.galleryImage}>
                  <button
                    type="button"
                    className={styles.galleryImagePreview}
                    onClick={() => setPreviewImage(image.url)}
                    aria-label="View store gallery image"
                  >
                    <OptimizedImage
                      src={image.url}
                      alt={image.alt || "Store gallery image"}
                      fill
                      sizes="(max-width: 640px) 42vw, 140px"
                    />
                  </button>
                  <button
                    type="button"
                    className={styles.galleryRemove}
                    onClick={() => removeGalleryImage(image.publicId)}
                    disabled={!subscriptionActive || saving}
                    aria-label="Remove gallery image"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
              {galleryPreviews.map(({ file, url }, index) => (
                <div
                  key={`${file.name}-${file.lastModified}-${index}`}
                  className={styles.galleryImage}
                >
                  <button
                    type="button"
                    className={styles.galleryImagePreview}
                    onClick={() => setPreviewImage(url)}
                    aria-label={`Preview selected store image ${index + 1}`}
                  >
                    <OptimizedImage
                      src={url}
                      alt={file.name || `Selected store image ${index + 1}`}
                      fill
                      sizes="(max-width: 640px) 42vw, 140px"
                    />
                  </button>
                  <span className={styles.galleryPending}>Ready to upload</span>
                  <button
                    type="button"
                    className={styles.galleryRemove}
                    onClick={() => removeSelectedGalleryImage(index)}
                    aria-label={`Remove selected image ${index + 1}`}
                    title="Remove selected image"
                  >
                    <X size={15} />
                  </button>
                </div>
              ))}
              {!draft.gallery?.length && !galleryPreviews.length && (
                <p className={styles.galleryEmpty}>
                  Your additional store photos will appear here.
                </p>
              )}
            </div>
            <div className={styles.galleryUpload}>
              <label className={styles.filePicker}>
                <ImagePlus size={16} /> Choose images
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  multiple
                  disabled={
                    !subscriptionActive ||
                    !limits.storeImagesEnabled ||
                    galleryRemaining <= 0
                  }
                  onChange={(event) => {
                    const selected = Array.from(event.target.files || []);
                    const allowed = Math.max(
                      0,
                      galleryLimit - (draft.gallery?.length || 0),
                    );
                    setGalleryFiles(selected.slice(0, allowed));
                    if (selected.length > allowed) {
                      notify.warning(
                        "Gallery limit reached",
                        `You can add ${allowed} more image(s) with your current package.`,
                      );
                    }
                    event.target.value = "";
                  }}
                />
              </label>
              <span>
                {galleryFiles.length
                  ? `${galleryFiles.length} selected · remove any you don't want`
                  : `${galleryRemaining} image slots remaining`}
              </span>
              <label className={styles.watermarkOption}>
                <input
                  type="checkbox"
                  checked={galleryWatermarkEnabled}
                  onChange={(event) =>
                    setGalleryWatermarkEnabled(event.target.checked)
                  }
                />
                <span>
                  <strong>Add my store name as a watermark</strong>
                  <small>
                    Apply a subtle watermark to the selected gallery images.
                  </small>
                </span>
              </label>
              <button
                type="button"
                onClick={uploadGallery}
                disabled={
                  !subscriptionActive ||
                  !galleryFiles.length ||
                  uploading === "gallery"
                }
              >
                <UploadCloud size={15} />{" "}
                {uploading === "gallery" ? "Uploading…" : "Upload to gallery"}
              </button>
            </div>
          </section>

          <section className={styles.profileCard} data-reveal>
            <div className={styles.cardHeading}>
              <div>
                <span className={styles.eyebrow}>STORE DETAILS</span>
                <h2>Public business information</h2>
                <p>Customers see this information on your public storefront.</p>
              </div>
              {stores.length > 1 && (
                <select
                  value={storeId}
                  onChange={(event) => setStoreId(event.target.value)}
                  aria-label="Choose a store"
                >
                  {stores.map((item) => (
                    <option key={item._id} value={item._id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
            {!subscriptionActive && (
              <div className={styles.warning}>
                Your subscription is not active. You can still manage your free
                logo and cover, but paid Store Profile features require an
                active subscription.
              </div>
            )}
            <form onSubmit={saveProfile} className={styles.form}>
              <label>
                Store name
                <input
                  value={draft.name || ""}
                  onChange={(event) => updateDraft("name", event.target.value)}
                  required
                  minLength={2}
                  maxLength={100}
                  disabled={!subscriptionActive}
                />
              </label>
              <label>
                Category
                <select
                  value={draft.category || ""}
                  onChange={(event) =>
                    updateDraft("category", event.target.value)
                  }
                  required
                  disabled={!subscriptionActive}
                >
                  <option value="">Choose category</option>
                  {categories.map((item) => (
                    <option key={item._id || item.name} value={item.name}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className={styles.full}>
                Business description
                <textarea
                  value={draft.description || ""}
                  onChange={(event) =>
                    updateDraft("description", event.target.value)
                  }
                  minLength={10}
                  maxLength={1200}
                  rows={4}
                  disabled={!subscriptionActive}
                />
                <small>
                  Keep this section focused on your business. Add your approved
                  phone number or social profiles in the contact options below.
                </small>
              </label>
              <div className={`${styles.socialEditor} ${styles.full}`}>
                <div className={styles.contactHeading}>
                  <span className={styles.eyebrow}>
                    CUSTOMER CONTACT OPTIONS
                  </span>
                  <h3>Choose what appears on your storefront</h3>
                  <p>
                    Only the phone number and social platforms approved by
                    Kaduna Explorer can be displayed.
                  </p>
                </div>
                <label className={styles.contactOption}>
                  <input
                    type="checkbox"
                    checked={Boolean(draft.phoneEnabled)}
                    disabled={!subscriptionActive}
                    onChange={(event) => {
                      updateDraft("phoneEnabled", event.target.checked);
                      if (!event.target.checked) updateDraft("phoneNumber", "");
                    }}
                  />
                  <span>
                    <Phone size={16} /> Business phone number
                  </span>
                </label>
                {draft.phoneEnabled && (
                  <label className={styles.contactInput}>
                    Phone number
                    <div className={styles.phoneField}>
                      <span className={styles.phonePrefix}>+234</span>
                      <input
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel-national"
                        value={String(draft.phoneNumber || "")
                          .replace(/^\+?234/, "")
                          .replace(/^0/, "")
                          .replace(/\D/g, "")
                          .slice(0, 10)}
                        onChange={(event) => {
                          const digits = event.target.value
                            .replace(/\D/g, "")
                            .replace(/^0/, "")
                            .slice(0, 10);
                          updateDraft(
                            "phoneNumber",
                            digits ? `+234${digits}` : "",
                          );
                        }}
                        placeholder="801 234 5678"
                        aria-describedby="seller-phone-help"
                        maxLength={12}
                        disabled={!subscriptionActive}
                      />
                    </div>
                    <small id="seller-phone-help">
                      Use +234 followed by 10 digits. Supported mobile prefixes:
                      70, 71, 72, 80, 81, 90 and 91. Local 0… numbers are
                      converted automatically.
                    </small>
                  </label>
                )}
                <div className={styles.approvedSocialList}>
                  {socialPlatforms.map((item) => {
                    const selected = (draft.socialLinks || []).find(
                      (link) => link.platform === item.platform,
                    );
                    const label =
                      item.platform === "x"
                        ? "X"
                        : item.platform.charAt(0).toUpperCase() +
                          item.platform.slice(1);
                    const unavailable =
                      !selected &&
                      (!subscriptionActive ||
                        !limits.businessSocialLinksEnabled ||
                        socialSlotsFull);
                    return (
                      <div
                        className={`${styles.approvedSocialItem} ${unavailable ? styles.approvedSocialItemLocked : ""}`}
                        key={item.platform}
                        aria-disabled={unavailable}
                      >
                        <label className={styles.contactOption}>
                          <input
                            type="checkbox"
                            checked={Boolean(selected)}
                            disabled={unavailable}
                            onChange={(event) =>
                              toggleSocialPlatform(
                                item.platform,
                                event.target.checked,
                              )
                            }
                          />
                          <span>{label}</span>
                          {unavailable && (
                            <span className={styles.socialLockedLabel}>
                              Locked
                            </span>
                          )}
                        </label>
                        {selected && (
                          <label className={styles.contactInput}>
                            {label} profile URL
                            <input
                              type="text"
                              inputMode="url"
                              value={selected.url || ""}
                              onChange={(event) =>
                                updateSocialUrl(
                                  item.platform,
                                  event.target.value,
                                )
                              }
                              placeholder={`https://${item.domains?.[0] || item.platform + ".com"}/your-profile`}
                              aria-describedby={`social-help-${item.platform}`}
                              disabled={!subscriptionActive}
                            />
                            <small id={`social-help-${item.platform}`}>
                              Use your {label} profile link (
                              {(item.domains || []).join(" or ")}).
                            </small>
                          </label>
                        )}
                      </div>
                    );
                  })}
                </div>
                <small className={styles.socialUsage}>
                  Social profiles: {selectedSocialCount} /{" "}
                  {currentStoreSocialCapacity} available for this store (
                  {accountSocialUsage} / {socialAllowance} used across your
                  seller account).
                  {socialSlotsFull && socialAllowance > 0
                    ? " Remove a selected platform to unlock the other options."
                    : ""}
                </small>
                <div className={styles.contactSaveRow}>
                  <span>
                    Save contact details separately from your store profile.
                  </span>
                  <button
                    type="button"
                    className={styles.contactSaveButton}
                    onClick={saveContactOptions}
                    disabled={
                      !subscriptionActive || savingContacts || !activeStore
                    }
                  >
                    <Save size={15} />{" "}
                    {savingContacts
                      ? "Saving contacts…"
                      : "Save Contact Options"}
                  </button>
                </div>
              </div>
              <label className={styles.full}>
                Physical shop address
                <input
                  value={draft.address || ""}
                  onChange={(event) =>
                    updateDraft("address", event.target.value)
                  }
                  required
                  maxLength={240}
                  disabled={!subscriptionActive}
                />
              </label>
              <label>
                City
                <input
                  value={draft.city || ""}
                  onChange={(event) => updateDraft("city", event.target.value)}
                  disabled={!subscriptionActive}
                />
              </label>
              <label>
                Local Government Area
                <input
                  value={draft.lga || ""}
                  onChange={(event) => updateDraft("lga", event.target.value)}
                  disabled={!subscriptionActive}
                />
              </label>
              <div className={styles.locationEditor}>
                <MarketplaceSellerLocationPicker
                  value={
                    draft.location?.coordinates?.length === 2
                      ? {
                          latitude: Number(draft.location.coordinates[1]),
                          longitude: Number(draft.location.coordinates[0]),
                        }
                      : null
                  }
                  onChange={(value) =>
                    updateDraft("location", {
                      type: "Point",
                      coordinates: [value.longitude, value.latitude],
                    })
                  }
                  onAddressResolved={(value) => {
                    if (value.address) updateDraft("address", value.address);
                    if (value.city) updateDraft("city", value.city);
                    if (value.lga) updateDraft("lga", value.lga);
                  }}
                />
              </div>
              <div className={styles.openingHoursEditor}>
                <strong>Opening hours</strong>
                {[
                  "Monday",
                  "Tuesday",
                  "Wednesday",
                  "Thursday",
                  "Friday",
                  "Saturday",
                  "Sunday",
                ].map((day) => {
                  const current = draft.openingHours.find(
                    (item) => item.day === day,
                  ) || { day, isClosed: false, open: "09:00", close: "18:00" };
                  return (
                    <div className={styles.hoursRow} key={day}>
                      <span className={styles.hoursDay}>{day}</span>
                      <label className={styles.closedToggle}>
                        <input
                          type="checkbox"
                          checked={!!current.isClosed}
                          disabled={!subscriptionActive}
                          onChange={(event) =>
                            updateDraft("openingHours", [
                              ...draft.openingHours.filter(
                                (item) => item.day !== day,
                              ),
                              { ...current, isClosed: event.target.checked },
                            ])
                          }
                        />
                        Closed
                      </label>
                      <label className={styles.timeField}>
                        <span>Opens</span>
                        <input
                          aria-label={`${day} opening time`}
                          type="time"
                          value={current.open || ""}
                          disabled={!subscriptionActive || current.isClosed}
                          onChange={(event) =>
                            updateDraft("openingHours", [
                              ...draft.openingHours.filter(
                                (item) => item.day !== day,
                              ),
                              { ...current, open: event.target.value },
                            ])
                          }
                        />
                      </label>
                      <label className={styles.timeField}>
                        <span>Closes</span>
                        <input
                          aria-label={`${day} closing time`}
                          type="time"
                          value={current.close || ""}
                          disabled={!subscriptionActive || current.isClosed}
                          onChange={(event) =>
                            updateDraft("openingHours", [
                              ...draft.openingHours.filter(
                                (item) => item.day !== day,
                              ),
                              { ...current, close: event.target.value },
                            ])
                          }
                        />
                      </label>
                    </div>
                  );
                })}
              </div>
              <div className={styles.formActions}>
                <button
                  type="submit"
                  disabled={!subscriptionActive || saving || !activeStore}
                >
                  <Save size={15} /> {saving ? "Saving…" : "Save Store Profile"}
                </button>
                <Link
                  href={`/marketplace/stores/${activeStore?._id || ""}`}
                  target="_blank"
                >
                  Preview storefront <ArrowRight size={14} />
                </Link>
              </div>
            </form>
          </section>
        </div>
      </main>
      {previewImage && (
        <div
          className={styles.imageViewer}
          role="dialog"
          aria-modal="true"
          aria-label="Store image preview"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setPreviewImage(null);
          }}
        >
          <button
            type="button"
            onClick={() => setPreviewImage(null)}
            aria-label="Close image preview"
          >
            <X size={22} />
          </button>
          <div>
            <OptimizedImage
              src={previewImage}
              alt="Store image preview"
              fill
              priority
              quality={95}
              sizes="100vw"
            />
          </div>
        </div>
      )}
    </>
  );
}
