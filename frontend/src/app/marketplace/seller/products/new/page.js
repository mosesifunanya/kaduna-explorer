"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  LoaderCircle,
  Plus,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { apiRequest } from "@/lib/api";
import { notify } from "@/lib/notify";
import { uploadImagesDirectly } from "@/lib/cloudinaryUploads";
import { useAuth } from "@/components/AuthProvider";
import OptimizedImage from "@/components/OptimizedImage";
import MarketplaceRevealController from "@/components/marketplace/MarketplaceRevealController";
import styles from "./product-form.module.css";

const PRODUCT_CATEGORY_GROUPS = [
  {
    name: "Fashion",
    subcategories: [
      "Men's clothing",
      "Women's clothing",
      "Children's clothing",
      "Traditional wear",
      "Shoes & sneakers",
      "Bags",
      "Watches & jewellery",
      "Fabrics",
      "Bridal & groom fashion",
      "Tailoring",
      "Fashion services",
      "Other fashion",
    ],
  },
  {
    name: "Electronics",
    subcategories: [
      "Phones & tablets",
      "Laptops & computers",
      "Televisions",
      "Cameras",
      "Phone accessories",
      "Audio & headphones",
      "Gaming",
      "Computer accessories",
      "Appliances",
      "Power & solar",
      "Networking",
      "Other electronics",
    ],
  },
  {
    name: "Home & Living",
    subcategories: [
      "Living room",
      "Bedroom",
      "Office furniture",
      "Outdoor furniture",
      "Kitchen & dining",
      "Bedding",
      "Home décor",
      "Lighting",
      "Interior design",
      "Repairs",
      "Home improvement",
      "Other home services",
    ],
  },
  {
    name: "Beauty",
    subcategories: [
      "Skincare",
      "Makeup",
      "Hair care",
      "Fragrance",
      "Makeup artists",
      "Hair stylists",
      "Barbers",
      "Nail technicians",
      "Beauty salons",
      "Spa & wellness",
      "Beauty tools",
      "Other beauty",
    ],
  },
  {
    name: "Food & Groceries",
    subcategories: [
      "Groceries",
      "Local food",
      "Drinks",
      "Snacks & confectionery",
      "Restaurants",
      "Catering",
      "Meal preparation",
      "Food delivery",
      "Baking & cakes",
      "Farm produce",
      "Organic products",
      "Other food",
    ],
  },
  {
    name: "Weddings & Events",
    subcategories: [
      "Wedding planners",
      "Event coordinators",
      "Reception venues",
      "Event halls",
      "Live bands",
      "DJs & MCs",
      "Performers",
      "Sound & lighting",
      "Bakers & cakes",
      "Catering",
      "Decorators",
      "Photography & video",
    ],
  },
  {
    name: "Arts & Crafts",
    subcategories: [
      "Artwork",
      "Crafts",
      "Pottery",
      "Woodwork",
      "Graphic design",
      "Printing",
      "Custom gifts",
      "Photography",
      "Books & stationery",
      "Souvenirs",
      "Local creators",
      "Other creative",
    ],
  },
  {
    name: "Automotive",
    subcategories: [
      "Car spare parts",
      "Motorcycle parts",
      "Tyres & batteries",
      "Vehicle accessories",
      "Car care products",
      "Tools & equipment",
      "Oils & lubricants",
      "Car services",
      "Other automotive",
    ],
  },
  {
    name: "Kids & Family",
    subcategories: [
      "Baby clothing",
      "Children's clothing",
      "Toys & games",
      "School supplies",
      "Baby care",
      "Feeding & nursery",
      "Kids' footwear",
      "Other kids & family",
    ],
  },
  {
    name: "Sports & Fitness",
    subcategories: ["Sports equipment", "Fitness gear", "Gym services"],
  },
  {
    name: "Health & Wellness",
    subcategories: ["Wellness products", "Personal care", "Fitness services"],
  },
  {
    name: "Books & Stationery",
    subcategories: [
      "Books",
      "School supplies",
      "Office supplies",
      "Stationery",
    ],
  },
  {
    name: "Jewellery",
    subcategories: ["Fine jewellery", "Fashion jewellery", "Watches"],
  },
  {
    name: "Gifts",
    subcategories: ["Gift sets", "Personalised gifts", "Souvenirs"],
  },
  {
    name: "Services",
    subcategories: [
      "Professional services",
      "Repairs",
      "Local services",
      "Transport services",
    ],
  },
  { name: "Other", subcategories: ["Other products", "Other services"] },
];

const initial = {
  name: "",
  category: "",
  subcategory: "",
  description: "",
  price: "",
  discountPrice: "",
  condition: "new",
  availability: "in_stock",
};

export default function NewMarketplaceProductPage() {
  const router = useRouter();
  const { authStatus } = useAuth();
  const [form, setForm] = useState(initial);
  const [files, setFiles] = useState([]);
  const [productWatermarkEnabled, setProductWatermarkEnabled] = useState(false);
  const [coverIndex, setCoverIndex] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState(-1);
  const touchStartX = useRef(null);
  const [variants, setVariants] = useState([{ name: "Size", options: "" }]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [sellerApplication, setSellerApplication] = useState(null);
  const [storeProfiles, setStoreProfiles] = useState([]);
  const [selectedStoreId, setSelectedStoreId] = useState("");
  const [accessChecked, setAccessChecked] = useState(false);
  const [totalMarketplaceImagesUsed, setTotalMarketplaceImagesUsed] =
    useState(null);
  const plan = sellerApplication?.subscriptionPlan || {};
  const maxImages = Math.max(1, Number(plan.imagesPerProduct || 5));
  const totalImageLimit = Math.max(
    0,
    Number(plan.totalMarketplaceImages || 100),
  );
  const remainingAccountImages =
    totalMarketplaceImagesUsed === null
      ? 0
      : Math.max(0, totalImageLimit - totalMarketplaceImagesUsed);
  const maxImagesForProduct = Math.min(maxImages, remainingAccountImages);
  const imageUploadsEnabled =
    plan.imagesPerProductEnabled !== false &&
    plan.totalMarketplaceImagesEnabled !== false &&
    maxImagesForProduct > 0;

  useEffect(() => {
    if (authStatus !== "authenticated") return;
    let cancelled = false;

    async function verifyProductAllowance() {
      try {
        const [applicationResponse, storesResponse] = await Promise.all([
          apiRequest("marketplace-sellers/me"),
          apiRequest("marketplace-sellers/me/stores"),
        ]);
        if (cancelled) return;

        const application = applicationResponse?.data?.application || null;
        const stores = storesResponse?.data?.stores || [];
        setSellerApplication(application);
        setStoreProfiles(stores);
        setSelectedStoreId(
          String(storesResponse?.data?.defaultStoreId || stores[0]?._id || ""),
        );

        if (
          !application ||
          application.status !== "approved" ||
          application.subscriptionStatus !== "active"
        ) {
          notify.warning(
            "Active seller subscription required",
            "You need an approved seller account and an active subscription before creating a product. Please check your seller dashboard.",
          );
          router.replace("/marketplace/seller#subscription");
          return;
        }

        const plan = application.subscriptionPlan || {};
        const rawProductLimit = plan.productListingLimit;
        const productLimit = Number(rawProductLimit);

        // Do not silently fall back to a generous default. If the admin's
        // saved allowance is missing or invalid, fail closed rather than
        // letting the seller open a form they may not be entitled to use.
        if (
          rawProductLimit === undefined ||
          rawProductLimit === null ||
          rawProductLimit === "" ||
          !Number.isFinite(productLimit) ||
          productLimit < 0
        ) {
          throw new Error(
            "We could not read your product allowance from your active subscription. Please return to your seller dashboard or contact Kaduna Explorer.",
          );
        }

        let productCount;
        let totalImageCount;
        try {
          const usageResponse = await apiRequest(
            "marketplace-products/mine/image-usage",
          );
          const usage = usageResponse?.data?.usage || {};
          const usageCount = usage.productListings;
          if (
            usageCount !== undefined &&
            usageCount !== null &&
            Number.isFinite(Number(usageCount))
          ) {
            productCount = Number(usageCount);
          }
          if (
            usage.totalMarketplaceImages !== undefined &&
            usage.totalMarketplaceImages !== null &&
            Number.isFinite(Number(usage.totalMarketplaceImages))
          ) {
            totalImageCount = Number(usage.totalMarketplaceImages);
          }
        } catch {
          // The seller-store response below is the compatible fallback.
        }

        if (totalImageCount === undefined) {
          const fallbackUsage =
            storesResponse?.data?.usage?.totalMarketplaceImages;
          if (
            fallbackUsage !== undefined &&
            fallbackUsage !== null &&
            Number.isFinite(Number(fallbackUsage))
          ) {
            totalImageCount = Number(fallbackUsage);
          }
        }

        if (totalImageCount === undefined) {
          throw new Error(
            "We could not confirm your current Marketplace image usage. Product image uploads have been paused to protect your package allowance. Please refresh the page or contact Kaduna Explorer.",
          );
        }

        if (productCount === undefined) {
          const productsResponse = await apiRequest(
            "marketplace-products/mine",
          );
          const products = productsResponse?.data?.products;
          if (!Array.isArray(products)) {
            throw new Error(
              "We could not confirm how many products you already have. Product creation has been paused to protect your subscription allowance.",
            );
          }
          productCount = products.length;
        }

        if (
          plan.productListingsEnabled === false ||
          productCount >= productLimit
        ) {
          const message =
            plan.productListingsEnabled === false
              ? "Product listings are not included in your current subscription. Please check your subscription details."
              : `Your subscription allows up to ${productLimit} product${productLimit === 1 ? "" : "s"}. You currently have ${productCount}. Remove an existing product or contact Kaduna Explorer to adjust your package.`;
          notify.warning("Product subscription limit reached", message);
          router.replace("/marketplace/seller#subscription");
          return;
        }

        if (!cancelled) {
          setTotalMarketplaceImagesUsed(totalImageCount);
          setAccessChecked(true);
        }
      } catch (requestError) {
        if (cancelled) return;
        notify.error(
          "Could not verify your product allowance",
          requestError.message ||
            "We could not confirm your subscription limits. Product creation has been paused. Please check your seller dashboard and try again.",
        );
        router.replace("/marketplace/seller#subscription");
      }
    }

    verifyProductAllowance();
    return () => {
      cancelled = true;
    };
  }, [authStatus, router]);

  useEffect(() => {
    if (authStatus === "unauthenticated") {
      router.replace(
        `/login?returnTo=${encodeURIComponent("/marketplace/seller/products/new")}`,
      );
    }
  }, [authStatus, router]);

  const previews = useMemo(
    () => files.map((file) => URL.createObjectURL(file)),
    [files],
  );
  useEffect(
    () => () => previews.forEach((url) => URL.revokeObjectURL(url)),
    [previews],
  );

  useEffect(() => {
    if (lightboxIndex < 0) return;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setLightboxIndex(-1);
      if (event.key === "ArrowRight")
        setLightboxIndex((index) => (index + 1) % previews.length);
      if (event.key === "ArrowLeft")
        setLightboxIndex(
          (index) => (index - 1 + previews.length) % previews.length,
        );
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [lightboxIndex, previews.length]);

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function showFormError(message, title = "Check your product details") {
    setError(message);
    notify.warning(title, message);
  }

  function addFiles(event) {
    const selected = Array.from(event.target.files || []);
    if (!imageUploadsEnabled) {
      showFormError(
        "Product image uploads are not included in your current package.",
        "Image uploads unavailable",
      );
      event.target.value = "";
      return;
    }
    setFiles((current) => {
      const remaining = Math.max(0, maxImagesForProduct - current.length);
      if (selected.length > remaining) {
        const message =
          remainingAccountImages < maxImages
            ? `Your package allows ${maxImages} images per product, but only ${remainingAccountImages} total Marketplace image slot(s) remain across your account. You can add ${remaining} image(s) to this product.`
            : `Your package allows ${maxImages} images per product, including the cover image. You can add ${remaining} more.`;
        showFormError(message, "Package image limit");
      }
      return [...current, ...selected.slice(0, remaining)];
    });
    event.target.value = "";
  }

  function removeFile(index) {
    setFiles((current) =>
      current.filter((_, itemIndex) => itemIndex !== index),
    );
    setCoverIndex((current) =>
      current === index ? 0 : current > index ? current - 1 : current,
    );
  }

  async function submit(event, status) {
    event.preventDefault();
    setError("");
    if (!files.length)
      return showFormError(
        "Add at least one clear product photo to continue.",
        "Product photos needed",
      );
    if (!imageUploadsEnabled)
      return showFormError(
        "Product image uploads are not included in your current package.",
        "Image uploads unavailable",
      );
    if (files.length > maxImagesForProduct || maxImagesForProduct < 1)
      return showFormError(
        remainingAccountImages < maxImages
          ? `Your package allows ${maxImages} images per product, but only ${remainingAccountImages} total Marketplace image slot(s) remain across your account.`
          : `Your package allows ${maxImages} images per product, including the cover image.`,
        "Package image limit",
      );
    if (!form.category)
      return showFormError("Choose a product category.", "Choose a category");
    setSaving(true);
    try {
      const selectedStore = storeProfiles.find(
        (store) => String(store._id) === String(selectedStoreId),
      );
      const images = await uploadImagesDirectly(files, {
        folder: "kaduna-explorer/marketplace/products",
        watermarkText: productWatermarkEnabled ? selectedStore?.name || "" : "",
      });
      const payload = {
        ...form,
        storeId: selectedStoreId,
        coverImage: String(coverIndex),
        status,
        images,
        variants: JSON.stringify(
          variants
            .filter((item) => item.name.trim() && item.options.trim())
            .map((item) => ({
              name: item.name.trim(),
              options: item.options
                .split(",")
                .map((value) => value.trim())
                .filter(Boolean),
            })),
        ),
      };
      await apiRequest("marketplace-products/mine", {
        method: "POST",
        body: payload,
      });
      notify.success(
        status === "draft" ? "Product draft saved" : "Product submitted",
        status === "draft"
          ? "Your product has been saved as a draft."
          : "Your product has been sent for review.",
      );
      router.push("/marketplace/seller#products");
    } catch (requestError) {
      const message =
        requestError.message ||
        "We couldn't save this product. Please try again.";
      setError(message);
      notify.error("Product not saved", message);
    } finally {
      setSaving(false);
    }
  }

  if (authStatus === "checking" || !accessChecked)
    return (
      <main className={styles.page}>
        <div className={styles.loading}>
          <LoaderCircle className={styles.spin} /> Checking your seller
          subscription and product allowance…
        </div>
      </main>
    );

  return (
    <main className={styles.page} data-marketplace-reveal-root>
      <MarketplaceRevealController />
      <div className={styles.shell}>
        <Link href="/marketplace/seller#products" className={styles.back}>
          <ArrowLeft size={16} /> Back to Seller Studio
        </Link>
        <header className={styles.heading} data-reveal>
          <span className={styles.eyebrow}>
            THE LITTLE DETAILS MAKE IT SPECIAL
          </span>
          <h1>
            Let’s add something <em>lovely.</em>
          </h1>
          <p>
            Give your product its moment. Beautiful photos and thoughtful
            details help shoppers discover what makes it worth visiting your
            store for.
          </p>
          <svg
            className={styles.scribble}
            viewBox="0 0 280 24"
            aria-hidden="true"
          >
            <path d="M4 16C58 2 95 23 145 12s83-8 131-2" />
          </svg>
        </header>

        <form
          className={styles.layout}
          onSubmit={(event) => submit(event, "pending_review")}
        >
          <section className={styles.mainColumn}>
            <article className={styles.card} data-reveal>
              <div className={styles.cardHeading}>
                <span className={styles.step}>01</span>
                <div>
                  <h2>Product story</h2>
                  <p>Start with the details shoppers want to know.</p>
                </div>
                <Sparkles size={20} />
              </div>
              <label className={styles.field}>
                Product name
                <input
                  required
                  minLength={2}
                  maxLength={120}
                  value={form.name}
                  onChange={(e) => update("name", e.target.value)}
                  placeholder="e.g. Handwoven Aso-Oke Set"
                />
              </label>
              <div className={styles.twoCol}>
                <label className={styles.field}>
                  Category
                  <select
                    required
                    value={form.category}
                    onChange={(e) => {
                      update("category", e.target.value);
                      update("subcategory", "");
                    }}
                  >
                    <option value="">Choose a category</option>
                    {PRODUCT_CATEGORY_GROUPS.map((category) => (
                      <option key={category.name} value={category.name}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={styles.field}>
                  Subcategory <span>Optional</span>
                  <select
                    value={form.subcategory}
                    onChange={(e) => update("subcategory", e.target.value)}
                    disabled={!form.category}
                  >
                    <option value="">
                      {form.category
                        ? "Choose a subcategory"
                        : "Choose a category first"}
                    </option>
                    {(
                      PRODUCT_CATEGORY_GROUPS.find(
                        (category) => category.name === form.category,
                      )?.subcategories || []
                    ).map((subcategory) => (
                      <option key={subcategory} value={subcategory}>
                        {subcategory}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {storeProfiles.length > 1 && (
                <label className={styles.field}>
                  List this product under
                  <select
                    value={selectedStoreId}
                    onChange={(event) => setSelectedStoreId(event.target.value)}
                    required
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
                  required
                  minLength={10}
                  maxLength={5000}
                  rows={6}
                  value={form.description}
                  onChange={(e) => update("description", e.target.value)}
                  placeholder="Tell shoppers what makes this product special. Include materials, dimensions, features and useful details…"
                />
                <small>
                  Sellers may include a business phone number. Do not add social
                  handles, email addresses, WhatsApp/DM details or external
                  website links. You can invite shoppers to visit your Kaduna
                  Explorer store.
                </small>
              </label>
            </article>

            <article className={styles.card} data-reveal>
              <div className={styles.cardHeading}>
                <span className={styles.step}>02</span>
                <div>
                  <h2>Product photography</h2>
                  <p>
                    Show it clearly. Your package allows up to {maxImages}{" "}
                    images per product. You have used{" "}
                    {totalMarketplaceImagesUsed} of {totalImageLimit} total
                    Marketplace image slots, with {remainingAccountImages}{" "}
                    remaining. Free shop verification photos, store logo and
                    store cover are not counted.
                  </p>
                </div>
                <ImagePlus size={20} />
              </div>
              {remainingAccountImages === 0 && (
                <p className={styles.imageAllowanceNotice} role="status">
                  Your account has used all {totalImageLimit} Marketplace image
                  slots. Remove an existing product or store-gallery image, or
                  contact Kaduna Explorer to review your package allowance.
                </p>
              )}
              <label className={styles.uploadBox}>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  multiple
                  disabled={
                    !imageUploadsEnabled || files.length >= maxImagesForProduct
                  }
                  onChange={addFiles}
                />
                <span className={styles.uploadIcon}>
                  <UploadCloud size={23} />
                </span>
                <strong>Drop your photos into the story</strong>
                <span>
                  or browse your device · JPG, PNG, WebP or AVIF ·{" "}
                  {files.length}/{maxImagesForProduct} available slots selected
                </span>
              </label>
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
                    Apply a subtle watermark to the product photos you're
                    uploading.
                  </small>
                </span>
              </label>
              {previews.length > 0 && (
                <div className={styles.gallery}>
                  {previews.map((src, index) => (
                    <div
                      className={`${styles.photo} ${coverIndex === index ? styles.coverPhoto : ""}`}
                      key={`${files[index].name}-${index}`}
                    >
                      <button
                        type="button"
                        className={styles.previewImage}
                        onClick={() => setLightboxIndex(index)}
                        aria-label={`View product image ${index + 1}`}
                      >
                        <OptimizedImage
                          src={src}
                          alt={`Product preview ${index + 1}`}
                          fill
                          sizes="(max-width: 640px) 40vw, 180px"
                        />
                      </button>
                      <button
                        type="button"
                        className={styles.removePhoto}
                        onClick={() => removeFile(index)}
                        aria-label="Remove photo"
                      >
                        <X size={14} />
                      </button>
                      <button
                        type="button"
                        className={styles.coverToggle}
                        onClick={() => setCoverIndex(index)}
                      >
                        {coverIndex === index ? (
                          <>
                            <Check size={12} /> Cover
                          </>
                        ) : (
                          "Make cover"
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <p className={styles.helper}>
                Choose the strongest image as your cover. Your images are sent
                through Kaduna Explorer’s existing Cloudinary image pipeline.
              </p>
            </article>

            <article className={styles.card} data-reveal>
              <div className={styles.cardHeading}>
                <span className={styles.step}>03</span>
                <div>
                  <h2>Variants & details</h2>
                  <p>Help shoppers understand the options available.</p>
                </div>
              </div>
              <div className={styles.variantList}>
                {variants.map((variant, index) => (
                  <div className={styles.variantRow} key={index}>
                    <input
                      aria-label="Variant name"
                      value={variant.name}
                      onChange={(e) =>
                        setVariants((current) =>
                          current.map((item, i) =>
                            i === index
                              ? { ...item, name: e.target.value }
                              : item,
                          ),
                        )
                      }
                      placeholder="e.g. Colour"
                    />
                    <input
                      aria-label="Variant options"
                      value={variant.options}
                      onChange={(e) =>
                        setVariants((current) =>
                          current.map((item, i) =>
                            i === index
                              ? { ...item, options: e.target.value }
                              : item,
                          ),
                        )
                      }
                      placeholder="e.g. Black, Cream, Green"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setVariants((current) =>
                          current.filter((_, i) => i !== index),
                        )
                      }
                      aria-label="Remove variant"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                className={styles.addVariant}
                onClick={() =>
                  setVariants((current) => [
                    ...current,
                    { name: "", options: "" },
                  ])
                }
              >
                <Plus size={15} /> Add another option
              </button>
            </article>
          </section>

          <aside className={styles.sideColumn}>
            <article className={styles.card} data-reveal>
              <div className={styles.cardHeading}>
                <span className={styles.step}>04</span>
                <div>
                  <h2>Price & availability</h2>
                  <p>Clear pricing builds confidence.</p>
                </div>
              </div>
              <label className={styles.field}>
                Regular price{" "}
                <div className={styles.moneyInput}>
                  <span>₦</span>
                  <input
                    required
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.price}
                    onChange={(e) => update("price", e.target.value)}
                    placeholder="0.00"
                  />
                </div>
              </label>
              <label className={styles.field}>
                Discount price <span>Optional</span>
                <div className={styles.moneyInput}>
                  <span>₦</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.discountPrice}
                    onChange={(e) => update("discountPrice", e.target.value)}
                    placeholder="No discount"
                  />
                </div>
              </label>
              <label className={styles.field}>
                Condition
                <select
                  value={form.condition}
                  onChange={(e) => update("condition", e.target.value)}
                >
                  <option value="new">Brand new</option>
                  <option value="used">Pre-owned / used</option>
                </select>
              </label>
              <label className={styles.field}>
                Availability
                <select
                  value={form.availability}
                  onChange={(e) => update("availability", e.target.value)}
                >
                  <option value="in_stock">In stock</option>
                  <option value="out_of_stock">Out of stock</option>
                  <option value="availability_check">
                    Ask in store / check availability
                  </option>
                </select>
              </label>
            </article>
            <article className={styles.noteCard} data-reveal>
              <span className={styles.noteIcon}>
                <Sparkles size={18} />
              </span>
              <h3>A little note before you publish</h3>
              <p>
                Your product will be sent to Kaduna Explorer for review before
                it appears in Marketplace. Keep your description accurate and
                use photos of the actual item.
              </p>
              <div className={styles.noteLine} />
              <span>Discovery starts with trust.</span>
            </article>
            {error && (
              <div className={styles.error} role="alert">
                {error}
              </div>
            )}
            <div className={styles.submitStack}>
              <button type="submit" disabled={saving} className={styles.submit}>
                {saving ? (
                  <LoaderCircle className={styles.spin} />
                ) : (
                  <ArrowRight size={17} />
                )}{" "}
                Submit for review
              </button>
              <button
                type="button"
                disabled={saving}
                className={styles.draft}
                onClick={(event) => submit(event, "draft")}
              >
                Save as draft
              </button>
            </div>
          </aside>
        </form>
      </div>
      {lightboxIndex >= 0 && previews[lightboxIndex] && (
        <div
          className={styles.lightbox}
          role="dialog"
          aria-modal="true"
          aria-label="Product image preview"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setLightboxIndex(-1);
          }}
          onTouchStart={(event) => {
            touchStartX.current = event.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(event) => {
            if (touchStartX.current == null) return;
            const delta =
              (event.changedTouches[0]?.clientX ?? touchStartX.current) -
              touchStartX.current;
            if (Math.abs(delta) > 45)
              setLightboxIndex(
                (index) =>
                  (index + (delta > 0 ? -1 : 1) + previews.length) %
                  previews.length,
              );
            touchStartX.current = null;
          }}
        >
          <button
            type="button"
            className={styles.lightboxClose}
            onClick={() => setLightboxIndex(-1)}
            aria-label="Close image preview"
          >
            <X size={22} />
          </button>
          <button
            type="button"
            className={styles.lightboxPrev}
            onClick={() =>
              setLightboxIndex(
                (index) => (index - 1 + previews.length) % previews.length,
              )
            }
            aria-label="Previous image"
          >
            <ChevronLeft size={25} />
          </button>
          <div className={styles.lightboxImage}>
            <OptimizedImage
              src={previews[lightboxIndex]}
              alt={`Product image ${lightboxIndex + 1}`}
              fill
              priority
              quality={95}
              sizes="100vw"
            />
          </div>
          <button
            type="button"
            className={styles.lightboxNext}
            onClick={() =>
              setLightboxIndex((index) => (index + 1) % previews.length)
            }
            aria-label="Next image"
          >
            <ChevronRight size={25} />
          </button>
          <span className={styles.lightboxCount}>
            {lightboxIndex + 1} / {previews.length}
          </span>
        </div>
      )}
    </main>
  );
}
