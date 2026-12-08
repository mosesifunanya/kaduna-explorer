const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://www.kadunaexplorer.com"
).replace(/\/+$/, "");
const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api/v1"
).replace(/\/+$/, "");

export const BRAND_SOCIAL_IMAGE =
  "/assets/social/kaduna-explorer-k-og-small.png";

function unwrapRecord(payload, key) {
  return (
    payload?.data?.[key] || payload?.data?.data?.[key] || payload?.[key] || null
  );
}

function getImage(value) {
  if (typeof value === "string") return value.trim();
  if (!value || typeof value !== "object") return "";
  return String(
    value.url || value.secure_url || value.src || value.path || "",
  ).trim();
}

function firstImage(...values) {
  for (const value of values) {
    const image = getImage(value);
    if (image) return image;
  }
  return BRAND_SOCIAL_IMAGE;
}

function absoluteUrl(value) {
  try {
    return new URL(value || BRAND_SOCIAL_IMAGE, `${SITE_URL}/`).toString();
  } catch {
    return `${SITE_URL}${BRAND_SOCIAL_IMAGE}`;
  }
}

function cleanDescription(value, fallback) {
  const result = String(value || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();
  return (result || fallback).slice(0, 300);
}

async function fetchPublicRecord(path, key) {
  try {
    const response = await fetch(`${API_BASE_URL}/${path}`, {
      headers: { Accept: "application/json" },
      next: { revalidate: 60 },
    });
    if (!response.ok) return null;
    return unwrapRecord(await response.json(), key);
  } catch {
    return null;
  }
}

export function createSocialMetadata({
  title,
  description,
  path = "/",
  image = BRAND_SOCIAL_IMAGE,
}) {
  const canonicalUrl = new URL(path, `${SITE_URL}/`).toString();
  const socialImage = absoluteUrl(image);

  return {
    title,
    description,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      type: "website",
      url: canonicalUrl,
      siteName: "Kaduna Explorer",
      title,
      description,
      images: [{ url: socialImage, alt: "Kaduna Explorer K crocodile emblem" }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [socialImage],
    },
  };
}

export async function getProductMetadata(id) {
  const safeId = encodeURIComponent(String(id || ""));
  const product = await fetchPublicRecord(
    `marketplace-products/${safeId}`,
    "product",
  );
  if (!product) {
    return createSocialMetadata({
      title: "Marketplace Product | Kaduna Explorer",
      description: "Discover local products on Kaduna Explorer Marketplace.",
      path: `/marketplace/products/${safeId}`,
    });
  }
  const images = Array.isArray(product.images) ? product.images : [];
  const coverIndex = Number.isInteger(Number(product.coverImage))
    ? Number(product.coverImage)
    : 0;
  return createSocialMetadata({
    title: `${product.name || product.title || "Product"} | Kaduna Explorer Marketplace`,
    description: cleanDescription(
      product.description,
      "Discover this product on Kaduna Explorer Marketplace.",
    ),
    path: `/marketplace/products/${safeId}`,
    image: firstImage(
      images[coverIndex],
      images[0],
      product.coverImageUrl,
      product.image,
      product.thumbnail,
    ),
  });
}

export async function getStoreMetadata(storeId) {
  const safeId = encodeURIComponent(String(storeId || ""));
  const store = await fetchPublicRecord(
    `marketplace-sellers/stores/${safeId}?page=1&limit=1`,
    "store",
  );
  if (!store) {
    return createSocialMetadata({
      title: "Local Store | Kaduna Explorer Marketplace",
      description: "Discover local businesses on Kaduna Explorer Marketplace.",
      path: `/marketplace/stores/${safeId}`,
    });
  }
  return createSocialMetadata({
    title: `${store.name || store.businessName || "Local Store"} | Kaduna Explorer Marketplace`,
    description: cleanDescription(
      store.description || store.businessDescription,
      "Discover this local business on Kaduna Explorer Marketplace.",
    ),
    path: `/marketplace/stores/${safeId}`,
    image: firstImage(
      store.banner,
      store.logo,
      store.coverImage,
      store.storefrontImage,
    ),
  });
}

export async function getDestinationMetadata(slug) {
  const safeSlug = encodeURIComponent(String(slug || ""));
  const destination = await fetchPublicRecord(
    `destinations/${safeSlug}`,
    "destination",
  );
  if (!destination) {
    return createSocialMetadata({
      title: "Kaduna Destination | Kaduna Explorer",
      description: "Explore destinations across Kaduna State.",
      path: `/explore/${safeSlug}`,
    });
  }
  const images = Array.isArray(destination.images) ? destination.images : [];
  const cover = images.find(
    (item) => item?.isCover || item?.isFeatured || item?.isPrimary,
  );
  return createSocialMetadata({
    title: `${destination.name || destination.title || "Destination"} | Kaduna Explorer`,
    description: cleanDescription(
      destination.description,
      "Discover this destination in Kaduna State with Kaduna Explorer.",
    ),
    path: `/explore/${safeSlug}`,
    image: firstImage(
      destination.coverImage,
      cover,
      images[0],
      destination.image,
      destination.thumbnail,
    ),
  });
}

export async function getEventMetadata(slug) {
  const safeSlug = encodeURIComponent(String(slug || ""));
  const event = await fetchPublicRecord(`events/${safeSlug}`, "event");
  if (!event) {
    return createSocialMetadata({
      title: "Kaduna Event | Kaduna Explorer",
      description: "Discover events happening across Kaduna State.",
      path: `/events/${safeSlug}`,
    });
  }
  const images = Array.isArray(event.images) ? event.images : [];
  return createSocialMetadata({
    title: `${event.title || event.name || "Event"} | Kaduna Explorer`,
    description: cleanDescription(
      event.description,
      "Discover this event on Kaduna Explorer.",
    ),
    path: `/events/${safeSlug}`,
    image: firstImage(
      event.coverImage,
      images[0],
      event.image,
      event.thumbnail,
    ),
  });
}
