import { redirect } from "next/navigation";

// Compatibility redirect for the former standalone Insights URL. Insights is
// a section inside the seller dashboard, not a separate dashboard page.
export default function SellerInsightsRedirect() {
  redirect("/marketplace/seller#insights");
}
