import { cacheLife } from "next/cache";
import MarketplaceProductsClient from "./MarketplaceProductsClient";

const MARKETPLACE_API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api/v1"
).replace(/\/+$/, "");

const CATEGORY_GROUPS = [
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
      "Appliances",
      "Power & solar",
    ],
  },
  {
    name: "Home & living",
    subcategories: [
      "Furniture",
      "Home decor",
      "Kitchen & dining",
      "Bedding",
      "Lighting",
      "Home appliances",
    ],
  },
  {
    name: "Beauty",
    subcategories: [
      "Skincare",
      "Makeup",
      "Haircare",
      "Fragrance",
      "Beauty services",
    ],
  },
  {
    name: "Food & groceries",
    subcategories: [
      "Farm produce",
      "Groceries",
      "Organic products",
      "Baking & cakes",
      "Catering",
      "Food delivery",
    ],
  },
  {
    name: "Arts & crafts",
    subcategories: [
      "Artwork",
      "Crafts",
      "Pottery",
      "Woodwork",
      "Graphic design",
      "Printing",
      "Custom gifts",
    ],
  },
  {
    name: "Weddings & events",
    subcategories: [
      "Wedding planners",
      "Reception venues",
      "Event halls",
      "Live bands",
      "DJs & MCs",
      "Catering",
      "Decorators",
      "Photography & video",
    ],
  },
  {
    name: "Sports & fitness",
    subcategories: ["Sports equipment", "Fitness gear", "Gym services"],
  },
  {
    name: "Books & stationery",
    subcategories: [
      "Books",
      "School supplies",
      "Office supplies",
      "Stationery",
    ],
  },
  {
    name: "Automotive",
    subcategories: ["Vehicle parts", "Car accessories", "Car services"],
  },
  {
    name: "Kids & toys",
    subcategories: ["Toys", "Baby products", "Children's essentials"],
  },
  {
    name: "Health & wellness",
    subcategories: ["Wellness products", "Fitness services", "Personal care"],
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
    subcategories: ["Professional services", "Repairs", "Local services"],
  },
  { name: "Other", subcategories: ["Other products", "Other services"] },
];

function normalizeInitialFilters(params) {
  const requestedCategory = params.get("category") || "";
  const requestedSubcategory = params.get("subcategory") || "";
  const parentCategory = CATEGORY_GROUPS.find(
    (item) => item.name.toLowerCase() === requestedCategory.toLowerCase(),
  );
  const matchingSubcategory = CATEGORY_GROUPS.find((item) =>
    item.subcategories.some(
      (subcategory) =>
        subcategory.toLowerCase() === requestedCategory.toLowerCase(),
    ),
  );

  return {
    category:
      parentCategory?.name || matchingSubcategory?.name || requestedCategory,
    subcategory:
      requestedSubcategory || (matchingSubcategory ? requestedCategory : ""),
    q: params.get("q") || "",
  };
}

function compactProductForFirstPaint(product) {
  const sourceImages = Array.isArray(product.images) ? product.images : [];
  const requestedCover = Number.isInteger(Number(product.coverImage))
    ? Number(product.coverImage)
    : 0;
  const cover = sourceImages[requestedCover] || sourceImages[0] || null;
  const imageUrl = typeof cover?.url === "string" ? cover.url.trim() : "";
  const storeProfiles = Array.isArray(product.seller?.storeProfiles)
    ? product.seller.storeProfiles
        .filter(
          (store) => String(store?._id || "") === String(product.storeId || ""),
        )
        .slice(0, 1)
        .map((store) => ({
          _id: store._id,
          name: store.name || "",
          city: store.city || "",
        }))
    : [];

  return {
    _id: product._id,
    name: product.name || "",
    category: product.category || "",
    subcategory: product.subcategory || "",
    price: product.price ?? 0,
    discountPrice: product.discountPrice ?? null,
    condition: product.condition || "",
    coverImage: 0,
    images:
      imageUrl && !imageUrl.startsWith("data:")
        ? [{ url: imageUrl, alt: cover?.alt || product.name || "" }]
        : [],
    storeId: product.storeId || "",
    reviewCount: product.reviewCount ?? product.totalReviews ?? 0,
    totalReviews: product.totalReviews ?? product.reviewCount ?? 0,
    averageRating:
      product.averageRating ??
      product.reviewSummary?.averageRating ??
      product.ratingAverage ??
      0,
    likeCount: product.likeCount ?? 0,
    bookmarkCount: product.bookmarkCount ?? 0,
    shareCount: product.shareCount ?? 0,
    seller: product.seller
      ? {
          businessName: product.seller.businessName || "",
          city: product.seller.city || "",
          storeProfiles,
        }
      : null,
  };
}

async function getCachedMarketplaceProducts(category, query) {
  "use cache";
  cacheLife({ stale: 300, revalidate: 60, expire: 86400 });

  const params = new URLSearchParams({ limit: "40" });
  if (category) params.set("category", category);
  if (query) params.set("q", query);

  const response = await fetch(
    `${MARKETPLACE_API_BASE_URL}/marketplace-products?${params.toString()}`,
  );
  if (!response.ok) {
    throw new Error(`Marketplace products returned ${response.status}`);
  }
  const payload = await response.json();
  const items = payload?.data?.products;
  if (!Array.isArray(items)) {
    throw new Error("Marketplace products response was invalid");
  }
  return items.map(compactProductForFirstPaint);
}

async function MarketplaceProductsRouteContent({ searchParams }) {
  const resolvedParams = await searchParams;
  const params = new URLSearchParams();
  Object.entries(resolvedParams || {}).forEach(([key, value]) => {
    if (typeof value === "string") params.set(key, value);
  });

  const initialFilters = normalizeInitialFilters(params);
  const initialSort = params.get("sort") || "newest";
  let initialProducts = [];
  let initialProductsLoaded = false;

  try {
    initialProducts = await getCachedMarketplaceProducts(
      initialFilters.category,
      initialFilters.q,
    );
    if (initialFilters.subcategory) {
      initialProducts = initialProducts.filter(
        (item) => item.subcategory === initialFilters.subcategory,
      );
    }
    if (initialSort === "price-low") {
      initialProducts = [...initialProducts].sort(
        (a, b) => (a.discountPrice ?? a.price) - (b.discountPrice ?? b.price),
      );
    } else if (initialSort === "price-high") {
      initialProducts = [...initialProducts].sort(
        (a, b) => (b.discountPrice ?? b.price) - (a.discountPrice ?? a.price),
      );
    }
    initialProductsLoaded = true;
  } catch {
    // Client-side cache/API recovery remains available if the public API is down.
  }

  return (
    <MarketplaceProductsClient
      initialProducts={initialProducts}
      initialFilters={initialFilters}
      initialSort={initialSort}
      initialProductsLoaded={initialProductsLoaded}
    />
  );
}

/**
 * Resolve the cached product snapshot before committing route HTML so the
 * first response already includes product cover-image URLs.
 */
export const instant = false;

export default async function MarketplaceProductsPage({ searchParams }) {
  return await MarketplaceProductsRouteContent({ searchParams });
}
