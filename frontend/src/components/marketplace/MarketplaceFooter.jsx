import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, Heart, ShieldCheck, MapPin } from "lucide-react";

const footerGroups = [
  {
    title: "Explore marketplace",
    links: [
      { label: "Marketplace home", href: "/marketplace" },
      { label: "Browse products", href: "/marketplace/products" },
      { label: "Local stores", href: "/marketplace/stores" },
    ],
  },
  {
    title: "For businesses",
    links: [{ label: "Seller enquiries", href: "/#footer-contact" }],
  },
  {
    title: "Help & trust",
    links: [{ label: "Contact Kaduna Explorer", href: "/#footer-contact" }],
  },
  {
    title: "Kaduna Explorer",
    links: [
      { label: "Main website", href: "/" },
      { label: "Explore Kaduna", href: "/explore" },
      { label: "Events", href: "/events" },
      { label: "Travel guides", href: "/guides" },
    ],
  },
];

const COPYRIGHT_YEAR = 2026;

export default function MarketplaceFooter() {
  return (
    <footer className="marketplace-footer">
      <div className="marketplace-footer-main">
        <div className="marketplace-footer-brand">
          <Link
            href="/marketplace"
            className="marketplace-footer-brand-link"
            aria-label="Kaduna Explorer Marketplace home"
          >
            <Image
              src="/assets/brand/k-logo.png"
              alt="Kaduna Explorer K logo"
              width={48}
              height={48}
              className="marketplace-footer-logo"
            />
            <span className="marketplace-footer-brand-copy">
              <strong>Kaduna Explorer</strong>
              <span>MARKETPLACE</span>
            </span>
          </Link>

          <p>Discover products from approved businesses across Kaduna State.</p>

          <div className="marketplace-footer-location">
            <MapPin size={15} aria-hidden="true" />
            <span>Made for Kaduna, Nigeria</span>
          </div>

          <div className="marketplace-footer-trust">
            <ShieldCheck size={16} aria-hidden="true" />
            <span>
              Explore local products with clearer business information and a
              Kaduna-first shopping experience.
            </span>
          </div>
        </div>

        <div className="marketplace-footer-links-left">
          {[footerGroups[0], footerGroups[2]].map((group) => (
            <div className="marketplace-footer-column" key={group.title}>
              <h2>{group.title}</h2>
              {group.links.map((link) => (
                <Link href={link.href} key={link.href}>
                  <span>{link.label}</span>
                  <ArrowUpRight size={14} aria-hidden="true" />
                </Link>
              ))}
            </div>
          ))}
        </div>

        <div className="marketplace-footer-links-right">
          {[footerGroups[1], footerGroups[3]].map((group) => (
            <div className="marketplace-footer-column" key={group.title}>
              <h2>{group.title}</h2>
              {group.links.map((link) => (
                <Link href={link.href} key={link.href}>
                  <span>{link.label}</span>
                  <ArrowUpRight size={14} aria-hidden="true" />
                </Link>
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="marketplace-footer-bottom">
        <span>© {COPYRIGHT_YEAR} Kaduna Explorer. All rights reserved.</span>
        <span className="marketplace-footer-made">
          Made for Kaduna <Heart size={14} aria-hidden="true" />
        </span>
      </div>
    </footer>
  );
}
