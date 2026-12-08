import ClientPage from "./MarketplaceStoreDetailClient";
import { getStoreMetadata } from "@/lib/socialMetadata";

export async function generateMetadata({ params }) {
  const resolvedParams = await params;
  return getStoreMetadata(resolvedParams.storeId);
}

export default function DetailPage() {
  return <ClientPage />;
}
