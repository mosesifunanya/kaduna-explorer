"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  ImagePlus,
  LoaderCircle,
  Save,
  Star,
  Trash2,
  X,
  ZoomIn,
} from "lucide-react";
import { apiRequest } from "@/lib/api";
import { uploadImagesDirectly } from "@/lib/cloudinaryUploads";
import { useAuth } from "@/components/AuthProvider";
import MarketplaceConfirmDialog from "@/components/marketplace/MarketplaceConfirmDialog";
import { notify } from "@/lib/notify";
import styles from "../../new/product-form.module.css";

export default function EditMarketplaceProductPage() {
  return (
    <Suspense
      fallback={
        <main className={styles.page}>
          <div className={styles.loading}>
            <LoaderCircle className={styles.spin} /> Loading product editor…
          </div>
        </main>
      }
    >
      <EditMarketplaceProductPageContent />
    </Suspense>
  );
}

function EditMarketplaceProductPageContent() {
  const { id } = useParams();
  const router = useRouter();
  const { authStatus } = useAuth();
  const [product, setProduct] = useState(null);
  const [categories, setCategories] = useState([]);
  const [gallery, setGallery] = useState([]);
  const [productWatermarkEnabled, setProductWatermarkEnabled] = useState(false);
  const [coverPhotoKey, setCoverPhotoKey] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(null);
  const [imageUsage, setImageUsage] = useState(null);
  const [storeProfiles, setStoreProfiles] = useState([]);
  const [selectedStoreId, setSelectedStoreId] = useState("");

  useEffect(() => {
    if (authStatus === "unauthenticated")
      router.replace(
        `/login?returnTo=${encodeURIComponent(`/marketplace/seller/products/${id}/edit`)}`,
      );
  }, [authStatus, id, router]);

  useEffect(() => {
    if (!id) return;
    Promise.all([
      apiRequest(`marketplace-products/mine/${id}`),
      apiRequest("marketplace-mood-categories"),
      apiRequest("marketplace-products/mine/image-usage").catch(() => null),
      apiRequest("marketplace-sellers/me/stores").catch(() => null),
    ])
      .then(([p, c, usage, storesResponse]) => {
        setImageUsage(usage?.data || null);
        const loaded = p?.data?.product || null;
        setProduct(loaded);
        const stores = storesResponse?.data?.stores || [];
        setStoreProfiles(stores);
        setSelectedStoreId(
          String(
            loaded?.storeId ||
              storesResponse?.data?.defaultStoreId ||
              stores[0]?._id ||
              "",
          ),
        );
        const initialGallery = (loaded?.images || []).map((image, index) => ({
          key: `existing-${image._id || image.publicId || index}`,
          kind: "existing",
          image,
          preview: image.url,
        }));
        setGallery(initialGallery);
        setCoverPhotoKey(
          initialGallery[
            Math.min(
              loaded?.coverImage || 0,
              Math.max(0, initialGallery.length - 1),
            )
          ]?.key || null,
        );
        setCategories(c?.data?.categories || []);
      })
      .catch((e) => {
        const message = e.message || "Could not load this product.";
        setError(message);
        notify.error("Couldn't load product", message);
      });
  }, [id]);

  const coverKey = coverPhotoKey;
  const remainingCount = gallery.length;
  const newCount = gallery.filter((item) => item.kind === "new").length;
  const perProductLimit = Math.max(
    1,
    Number(imageUsage?.limits?.imagesPerProduct || 5),
  );
  const totalLimit = Math.max(
    1,
    Number(imageUsage?.limits?.totalMarketplaceImages || 100),
  );
  const imagesEnabled =
    imageUsage?.limits?.imagesPerProductEnabled !== false &&
    imageUsage?.limits?.totalMarketplaceImagesEnabled !== false;
  const otherProductImages = Math.max(
    0,
    Number(imageUsage?.usage?.totalMarketplaceImages || 0) -
      Number(product?.images?.length || 0),
  );
  const availableForThisProduct = Math.max(
    0,
    Math.min(perProductLimit, totalLimit - otherProductImages) - gallery.length,
  );

  function update(key, value) {
    setProduct((current) => ({ ...current, [key]: value }));
  }

  function addFiles(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    if (!imagesEnabled) {
      notify.warning(
        "Image uploads unavailable",
        "Your current subscription does not include product image uploads.",
      );
      return;
    }
    if (files.length > availableForThisProduct) {
      notify.warning(
        "Subscription image limit",
        `Your subscription allows ${perProductLimit} images per product and ${totalLimit} Marketplace images in total. You can add ${availableForThisProduct} more to this product. Remove an existing photo to make room.`,
      );
    }
    const acceptedFiles = files.slice(0, availableForThisProduct);
    if (!acceptedFiles.length) return;
    const allowed = ["image/jpeg", "image/png", "image/webp", "image/avif"];
    const invalid = files.find((file) => !allowed.includes(file.type));
    if (invalid) {
      notify.error(
        "Unsupported image",
        `${invalid.name}: choose JPG, PNG, WebP or AVIF.`,
      );
      return;
    }
    const additions = acceptedFiles.map((file) => ({
      key: `new-${crypto.randomUUID()}`,
      kind: "new",
      file,
      preview: URL.createObjectURL(file),
    }));
    setGallery((current) => [...current, ...additions]);
    if (!gallery.length && additions[0]) setCoverPhotoKey(additions[0].key);
    notify.info(
      "Photos selected",
      `${files.length} ${files.length === 1 ? "image is" : "images are"} ready to preview. Save changes to upload them.`,
    );
  }

  function replacePhoto(key, file) {
    if (!file) return;
    if (!imagesEnabled) {
      notify.warning(
        "Image uploads unavailable",
        "Your current subscription does not include product image uploads.",
      );
      return;
    }
    const allowed = ["image/jpeg", "image/png", "image/webp", "image/avif"];
    if (!allowed.includes(file.type)) {
      notify.error(
        "Unsupported image",
        "Choose a JPG, PNG, WebP or AVIF image.",
      );
      return;
    }
    const preview = URL.createObjectURL(file);
    const replacementKey = `new-${crypto.randomUUID()}`;
    setGallery((current) =>
      current.map((item) => {
        if (item.key !== key) return item;
        if (item.kind === "new" && item.preview)
          URL.revokeObjectURL(item.preview);
        return { key: replacementKey, kind: "new", file, preview };
      }),
    );
    if (coverPhotoKey === key) setCoverPhotoKey(replacementKey);
    notify.success(
      "Photo replaced",
      "The new photo will replace this one when you save.",
    );
  }

  function removePhoto(key) {
    const removedIndex = gallery.findIndex((item) => item.key === key);
    const nextGallery = gallery.filter((item) => item.key !== key);
    const removedItem = gallery[removedIndex];
    if (removedItem?.kind === "new" && removedItem.preview)
      URL.revokeObjectURL(removedItem.preview);
    setGallery(nextGallery);
    if (coverPhotoKey === key) setCoverPhotoKey(nextGallery[0]?.key || null);
    setProduct((current) => ({
      ...current,
      coverImage: Math.max(
        0,
        nextGallery.findIndex(
          (item) =>
            item.key ===
            (coverPhotoKey === key ? nextGallery[0]?.key : coverPhotoKey),
        ),
      ),
    }));
    setLightboxIndex(null);
    notify.info("Photo removed", "Save changes to apply this gallery update.");
  }

  function setCover(key) {
    const index = gallery.findIndex((item) => item.key === key);
    if (index < 0) return;
    setCoverPhotoKey(key);
    update("coverImage", index);
    notify.success(
      "Cover photo selected",
      "This will be the first image shown on your product.",
    );
  }

  async function save(event, submitForReview = false) {
    event.preventDefault();
    if (!gallery.length) {
      notify.error(
        "Add a product photo",
        "A product must have at least one image.",
      );
      return;
    }
    const newItems = gallery.filter((item) => item.kind === "new");
    if (newItems.length && !imagesEnabled) {
      notify.error(
        "Image uploads unavailable",
        "Your current subscription does not include product image uploads. You can still remove existing photos.",
      );
      return;
    }
    if (
      gallery.length > perProductLimit ||
      otherProductImages + gallery.length > totalLimit
    ) {
      notify.warning(
        "Subscription image limit",
        `Your subscription allows ${perProductLimit} images per product and ${totalLimit} Marketplace images in total. Remove a photo before saving.`,
      );
      return;
    }
    setBusy(true);
    setError("");
    try {
      let uploaded = [];
      if (newItems.length) {
        notify.info(
          "Uploading photos",
          `Uploading ${newItems.length} ${newItems.length === 1 ? "image" : "images"} securely…`,
        );
        uploaded = await uploadImagesDirectly(
          newItems.map((item) => item.file),
          {
            folder: "kaduna-explorer/marketplace/products",
            watermarkText: productWatermarkEnabled
              ? storeProfiles.find(
                  (store) => String(store._id) === String(selectedStoreId),
                )?.name || ""
              : "",
          },
        );
      }
      let uploadIndex = 0;
      const images = gallery.map((item) => {
        if (item.kind === "existing") {
          return {
            url: item.image.url,
            publicId: item.image.publicId,
            alt: item.image.alt || product.name || "",
          };
        }
        return uploaded[uploadIndex++];
      });
      const coverImage = Math.max(
        0,
        gallery.findIndex((item) => item.key === coverPhotoKey),
      );
      const data = {
        name: product.name || "",
        description: product.description || "",
        category: product.category || "",
        subcategory: product.subcategory || "",
        price: product.price ?? "",
        discountPrice: product.discountPrice ?? "",
        condition: product.condition || "",
        availability: product.availability || "",
        submitForReview: String(submitForReview),
        storeId: selectedStoreId,
        images,
        coverImage,
      };
      await apiRequest(`marketplace-products/mine/${id}`, {
        method: "PATCH",
        body: data,
      });
      notify.success(
        "Product updated",
        "Your product gallery and details have been saved.",
      );
      router.push("/marketplace/seller#products");
    } catch (e) {
      const message = e.message || "Could not update this product.";
      setError(message);
      notify.error("Product not updated", message);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    try {
      await apiRequest(`marketplace-products/mine/${id}`, { method: "DELETE" });
      notify.success(
        "Product removed",
        "The product has been removed from your catalogue.",
      );
      router.push("/marketplace/seller#products");
    } catch (e) {
      setError(e.message || "Could not remove this product.");
      notify.error(
        "Could not remove product",
        e.message || "Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  const lightboxItem = lightboxIndex === null ? null : gallery[lightboxIndex];

  if (!product)
    return (
      <main className={styles.page}>
        <div className={styles.loading}>
          <LoaderCircle className={styles.spin} /> {error || "Loading product…"}
        </div>
      </main>
    );

  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <Link href="/marketplace/seller#products" className={styles.back}>
          <ArrowLeft size={16} /> Back to Seller Studio
        </Link>
        <header className={styles.heading}>
          <span className={styles.eyebrow}>YOUR PRODUCT, YOUR STORY</span>
          <h1>
            Make it even <em>better.</em>
          </h1>
          <p>
            Update your listing details. Changes to a published listing may
            require another review.
          </p>
        </header>
        <form className={styles.layout} onSubmit={(e) => save(e, true)}>
          <section className={styles.mainColumn}>
            <article className={styles.card}>
              <div className={styles.cardHeading}>
                <span className={styles.step}>01</span>
                <div>
                  <h2>Product details</h2>
                  <p>Keep your listing accurate and helpful.</p>
                </div>
              </div>
              <label className={styles.field}>
                Product name
                <input
                  required
                  minLength={2}
                  maxLength={120}
                  value={product.name || ""}
                  onChange={(e) => update("name", e.target.value)}
                />
              </label>
              <label className={styles.field}>
                Category
                <select
                  required
                  value={product.category || ""}
                  onChange={(e) => update("category", e.target.value)}
                >
                  {categories.map((c) => (
                    <option key={c._id || c.slug} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className={styles.field}>
                Subcategory
                <input
                  value={product.subcategory || ""}
                  onChange={(e) => update("subcategory", e.target.value)}
                />
              </label>
              {storeProfiles.length > 1 && (
                <label className={styles.field}>
                  List this product under
                  <select
                    value={selectedStoreId}
                    onChange={(event) => setSelectedStoreId(event.target.value)}
                  >
                    {storeProfiles
                      .filter((store) => store.isActive !== false)
                      .map((store) => (
                        <option key={store._id} value={store._id}>
                          {store.name}
                        </option>
                      ))}
                  </select>
                </label>
              )}
              <label className={styles.field}>
                Description
                <textarea
                  rows={7}
                  required
                  minLength={10}
                  value={product.description || ""}
                  onChange={(e) => update("description", e.target.value)}
                />
              </label>
            </article>

            <article className={styles.card}>
              <div className={styles.cardHeading}>
                <span className={styles.step}>02</span>
                <div>
                  <h2>Product gallery</h2>
                  <p>Preview, replace, remove or choose your cover photo.</p>
                </div>
              </div>
              <div className={styles.galleryToolbar}>
                <span>
                  <strong>{remainingCount}</strong>{" "}
                  {remainingCount === 1 ? "photo" : "photos"} in gallery
                </span>
                <span>
                  {newCount
                    ? `${newCount} waiting to upload`
                    : "Changes save with your product"}
                </span>
              </div>
              <label className={styles.watermarkOption}>
                <input
                  type="checkbox"
                  checked={productWatermarkEnabled}
                  onChange={(event) =>
                    setProductWatermarkEnabled(event.target.checked)
                  }
                />
                <span>
                  <strong>Add my store name as a watermark</strong>
                  <small>
                    Apply a subtle watermark to newly added product photos.
                  </small>
                </span>
              </label>
              <p className={styles.galleryHint}>
                Your subscription supports {perProductLimit} images per product
                and {totalLimit} Marketplace images across your account, with a{" "}
                allowance. This gallery has {gallery.length} image(s);{" "}
                {availableForThisProduct} additional slot(s) are available.
              </p>
              <div className={styles.gallery}>
                {gallery.map((item, i) => (
                  <div
                    className={`${styles.photo} ${item.key === coverKey ? styles.coverPhoto : ""}`}
                    key={item.key}
                  >
                    <button
                      type="button"
                      className={styles.photoPreview}
                      onClick={() => setLightboxIndex(i)}
                      aria-label={`View photo ${i + 1}`}
                    >
                      <img
                        src={item.preview}
                        alt={
                          item.image?.alt ||
                          product.name ||
                          `Product photo ${i + 1}`
                        }
                      />
                      <span className={styles.zoomHint}>
                        <ZoomIn size={14} /> View
                      </span>
                    </button>
                    {item.key === coverKey && (
                      <span className={styles.coverToggle}>
                        <Star size={11} fill="currentColor" /> Cover photo
                      </span>
                    )}
                    {item.key !== coverKey && (
                      <button
                        type="button"
                        className={styles.makeCover}
                        onClick={() => setCover(item.key)}
                      >
                        Make cover
                      </button>
                    )}
                    <button
                      type="button"
                      className={styles.removePhoto}
                      onClick={() => removePhoto(item.key)}
                      aria-label="Remove photo"
                    >
                      <X size={14} />
                    </button>
                    <label
                      className={styles.replacePhoto}
                      title="Replace this photo"
                      onClick={(event) => {
                        if (!imagesEnabled) {
                          event.preventDefault();
                          notify.warning(
                            "Image uploads unavailable",
                            "Your current subscription does not include product image uploads.",
                          );
                        }
                      }}
                    >
                      <ImagePlus size={13} /> Replace
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/avif"
                        onChange={(e) => {
                          replacePhoto(item.key, e.target.files?.[0]);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  </div>
                ))}
                {gallery.length === 0 && (
                  <div className={styles.emptyGallery}>
                    <ImagePlus size={25} />
                    <strong>Your gallery is empty</strong>
                    <span>Add at least 1 product photo to continue.</span>
                  </div>
                )}
              </div>
              <label
                className={styles.uploadBoxCompact}
                onClick={(event) => {
                  if (!imagesEnabled || availableForThisProduct <= 0) {
                    event.preventDefault();
                    notify.warning(
                      "Subscription image limit",
                      !imagesEnabled
                        ? "Your subscription does not include product image uploads."
                        : `Your subscription allows ${perProductLimit} images per product and ${totalLimit} Marketplace images in total. Remove an existing photo to replace it or free a slot.`,
                    );
                  }
                }}
              >
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  disabled={!imagesEnabled || availableForThisProduct <= 0}
                  onChange={(e) => {
                    addFiles(e.target.files);
                    e.target.value = "";
                  }}
                />
                <span className={styles.uploadIcon}>
                  <ImagePlus size={20} />
                </span>
                <span className={styles.uploadCopy}>
                  <strong>
                    {availableForThisProduct > 0
                      ? "Add photos to gallery"
                      : "Image allowance reached"}
                  </strong>
                  <small>
                    {availableForThisProduct > 0
                      ? `You can add ${availableForThisProduct} more · JPG, PNG, WebP or AVIF`
                      : "Remove a photo or ask your administrator to adjust your subscription."}
                  </small>
                </span>
                <span className={styles.uploadAction}>Browse</span>
              </label>
              <p className={styles.galleryHint}>
                Tap any photo to view it larger. Use Replace to swap a photo
                without increasing your gallery count. Remove and add actions
                are applied when you save.
              </p>
            </article>
          </section>

          <aside className={styles.sideColumn}>
            <article className={styles.card}>
              <div className={styles.cardHeading}>
                <span className={styles.step}>03</span>
                <div>
                  <h2>Price & stock</h2>
                  <p>Keep these details current.</p>
                </div>
              </div>
              <label className={styles.field}>
                Regular price (₦)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={product.price ?? ""}
                  onChange={(e) => update("price", e.target.value)}
                />
              </label>
              <label className={styles.field}>
                Discount price (₦)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={product.discountPrice ?? ""}
                  onChange={(e) => update("discountPrice", e.target.value)}
                />
              </label>
              <label className={styles.field}>
                Condition
                <select
                  value={product.condition || "new"}
                  onChange={(e) => update("condition", e.target.value)}
                >
                  <option value="new">Brand new</option>
                  <option value="used">Pre-owned / used</option>
                </select>
              </label>
              <label className={styles.field}>
                Availability
                <select
                  value={product.availability || "in_stock"}
                  onChange={(e) => update("availability", e.target.value)}
                >
                  <option value="in_stock">In stock</option>
                  <option value="out_of_stock">Out of stock</option>
                  <option value="availability_check">
                    Ask in store / check availability
                  </option>
                </select>
              </label>
              <p className={styles.helper}>
                Current status:{" "}
                <strong>{product.status?.replaceAll("_", " ")}</strong>
              </p>
            </article>
            {error && <div className={styles.error}>{error}</div>}
            <div className={styles.submitStack}>
              <button className={styles.submit} disabled={busy}>
                {busy ? (
                  <LoaderCircle className={styles.spin} />
                ) : (
                  <Save size={16} />
                )}{" "}
                {busy ? "Saving your product…" : "Save and submit for review"}
              </button>
              <button
                type="button"
                className={styles.draft}
                disabled={busy}
                onClick={() => save({ preventDefault() {} }, false)}
              >
                Save changes
              </button>
              <button
                type="button"
                className={styles.draft}
                disabled={busy}
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 size={15} /> Remove product
              </button>
            </div>
          </aside>
        </form>
      </div>

      {lightboxItem && (
        <div
          className={styles.lightbox}
          role="dialog"
          aria-modal="true"
          aria-label="Product photo viewer"
          onClick={() => setLightboxIndex(null)}
        >
          <button
            type="button"
            className={styles.lightboxClose}
            onClick={() => setLightboxIndex(null)}
            aria-label="Close gallery"
          >
            <X />
          </button>
          <button
            type="button"
            className={styles.lightboxNav}
            disabled={lightboxIndex <= 0}
            onClick={(e) => {
              e.stopPropagation();
              setLightboxIndex((v) => v - 1);
            }}
          >
            ‹
          </button>
          <img
            src={lightboxItem.preview}
            alt={lightboxItem.image?.alt || product.name}
            onClick={(e) => e.stopPropagation()}
          />
          <button
            type="button"
            className={styles.lightboxNav}
            disabled={lightboxIndex >= gallery.length - 1}
            onClick={(e) => {
              e.stopPropagation();
              setLightboxIndex((v) => v + 1);
            }}
          >
            ›
          </button>
          <span className={styles.lightboxCount}>
            {lightboxIndex + 1} / {gallery.length}
          </span>
        </div>
      )}

      <MarketplaceConfirmDialog
        open={confirmDelete}
        title="Remove this product?"
        description="This will permanently remove the product from your catalogue. This action cannot be undone."
        confirmLabel="Delete product"
        destructive
        busy={busy}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          remove();
        }}
      />
    </main>
  );
}
