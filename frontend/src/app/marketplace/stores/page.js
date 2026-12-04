import { cacheLife, cacheTag } from "next/cache";
import { connection } from "next/server";
import { cookies } from "next/headers";
import MarketplaceStoresClient from "./MarketplaceStoresClient";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api/v1"
).replace(/\/+$/, "");

async function readPublicJson(path) {
  try {
    const response = await fetch(`${API_BASE_URL}/${path}`, {
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      return { loaded: false, data: null };
    }
    return { loaded: true, data: await response.json() };
  } catch {
    return { loaded: false, data: null };
  }
}

async function getStoreDirectorySeed() {
  "use cache";
  cacheLife("minutes");
  cacheTag("marketplace-store-directory");

  const [storesResult, advertisementsResult] = await Promise.all([
    readPublicJson("marketplace-sellers"),
    readPublicJson("marketplace-advertisements?placement=store_directory"),
  ]);

  return {
    initialStores: storesResult.data?.data?.stores || [],
    initialStoresLoaded: storesResult.loaded,
    initialAdvertisements:
      advertisementsResult.data?.data?.advertisements || [],
    initialAdvertisementsLoaded: advertisementsResult.loaded,
  };
}

export const instant = false;

export default async function MarketplaceStoresPage() {
  // Wait for a real request so an unavailable API during `next build` cannot
  // seed the persistent cache with an empty store directory.
  await connection();

  const [seed, cookieStore] = await Promise.all([
    getStoreDirectorySeed(),
    cookies(),
  ]);

  const savedSlideValue = Number(
    cookieStore.get("kaduna-marketplace-stores-advert-slide-v1")?.value || 0,
  );
  const slideCount = seed.initialAdvertisements.length + 1;
  const initialActiveDirectoryAdvert =
    Number.isInteger(savedSlideValue) && savedSlideValue >= 0
      ? Math.min(savedSlideValue, Math.max(0, slideCount - 1))
      : 0;

  return (
    <MarketplaceStoresClient
      initialStores={seed.initialStores}
      initialStoresLoaded={seed.initialStoresLoaded}
      initialAdvertisements={seed.initialAdvertisements}
      initialAdvertisementsLoaded={seed.initialAdvertisementsLoaded}
      initialActiveDirectoryAdvert={initialActiveDirectoryAdvert}
    />
  );
}
