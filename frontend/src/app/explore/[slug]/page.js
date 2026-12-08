import ClientPage from "./DestinationDetailsClient";
import { getDestinationMetadata } from "@/lib/socialMetadata";

export async function generateMetadata({ params }) {
  const resolvedParams = await params;
  return getDestinationMetadata(resolvedParams.slug);
}

export default function DetailPage() {
  return <ClientPage />;
}
