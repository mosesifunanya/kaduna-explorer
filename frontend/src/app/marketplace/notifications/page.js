import { redirect } from "next/navigation";

export default function MarketplaceNotificationsRedirect() {
  redirect("/dashboard/notifications?source=marketplace");
}
