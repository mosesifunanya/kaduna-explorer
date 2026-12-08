import ClientPage from "./EventDetailsClient";
import { getEventMetadata } from "@/lib/socialMetadata";

export async function generateMetadata({ params }) {
  const resolvedParams = await params;
  return getEventMetadata(resolvedParams.slug);
}

export default function DetailPage() {
  return <ClientPage />;
}
