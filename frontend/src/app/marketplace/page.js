import { cacheLife } from "next/cache";
import { cookies } from "next/headers";
import MarketplaceHomeClient from "./MarketplaceHomeClient";
import styles from "./marketplace.module.css";
import { createSocialMetadata } from "@/lib/socialMetadata";

export const metadata = createSocialMetadata({
  title: "Kaduna Marketplace | Local Finds. Real Connections.",
  description:
    "Discover products, trusted local stores and businesses across Kaduna on Kaduna Explorer Marketplace.",
  path: "/marketplace",
});

const MARKETPLACE_API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api/v1"
).replace(/\/+$/, "");

async function getCachedHomepageAdvertisements() {
  "use cache";
  cacheLife({ stale: 300, revalidate: 60, expire: 86400 });

  const response = await fetch(
    `${MARKETPLACE_API_BASE_URL}/marketplace-advertisements?placement=homepage`,
  );
  if (!response.ok) {
    throw new Error(`Homepage advertisements returned ${response.status}`);
  }
  const payload = await response.json();
  const items = payload?.data?.advertisements;
  if (!Array.isArray(items)) {
    throw new Error("Homepage advertisement response was invalid");
  }
  return items;
}

async function getHomepageMoodCategories() {
  const response = await fetch(
    `${MARKETPLACE_API_BASE_URL}/marketplace-mood-categories`,
    { cache: "no-store" },
  );
  if (!response.ok) {
    throw new Error(`Homepage mood categories returned ${response.status}`);
  }
  const payload = await response.json();
  const items = payload?.data?.categories;
  if (!Array.isArray(items)) {
    throw new Error("Homepage mood category response was invalid");
  }
  return items;
}

async function MarketplaceHomeRouteContent() {
  const cookieStore = await cookies();
  const savedAdvertKey = cookieStore.get(
    "ke_marketplace_home_advert_slide",
  )?.value;
  const [advertResult, moodResult] = await Promise.allSettled([
    getCachedHomepageAdvertisements(),
    getHomepageMoodCategories(),
  ]);
  const advertisements =
    advertResult.status === "fulfilled" ? advertResult.value : [];
  const moodCategories =
    moodResult.status === "fulfilled" ? moodResult.value : [];

  let initialActiveAdvertIndex = 0;
  let initialAdvertSelectionLoaded = false;
  if (advertResult.status === "fulfilled" && savedAdvertKey) {
    let decodedKey = savedAdvertKey;
    try {
      decodedKey = decodeURIComponent(savedAdvertKey);
    } catch {}
    const selectedIndex =
      decodedKey === "__house__"
        ? advertisements.length
        : advertisements.findIndex(
            (advert) => String(advert?._id || "") === decodedKey,
          );
    if (selectedIndex >= 0) {
      initialActiveAdvertIndex = selectedIndex;
      initialAdvertSelectionLoaded = true;
    }
  }

  return (
    <MarketplaceHomeClient
      initialAdvertisements={advertisements}
      initialMoodCategories={moodCategories}
      initialAdvertisementsLoaded={advertResult.status === "fulfilled"}
      initialMoodCategoriesLoaded={moodResult.status === "fulfilled"}
      initialActiveAdvertIndex={initialActiveAdvertIndex}
      initialAdvertSelectionLoaded={initialAdvertSelectionLoaded}
    />
  );
}

/**
 * Server-render the current advert and category image URLs. The slide cookie
 * preserves the last selected advert through refresh; Cache Components keeps
 * the public content fast while revalidating it in the background.
 */
/**
 * Block this route until its cached homepage snapshot is ready. This prevents
 * the browser from painting fallback category symbols / advert skeletons
 * before the real image URLs are available in the initial HTML.
 */
export const instant = false;

export default async function MarketplacePage() {
  return await MarketplaceHomeRouteContent();
}
