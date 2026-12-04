import OptimizedImage from "@/components/OptimizedImage";
import styles from "./MarketplaceArtworkImage.module.css";

/**
 * Displays the complete uploaded advert artwork without a blurred or enlarged
 * duplicate behind it. Unused space remains transparent so the advert tile's
 * own clean background shows through.
 */
export default function MarketplaceArtworkImage({
  src,
  alt = "",
  sizes = "100vw",
  priority = false,
}) {
  if (!src) return null;

  return (
    <span className={styles.frame} aria-label={alt || undefined}>
      <OptimizedImage
        src={src}
        alt={alt}
        fill
        sizes={sizes}
        priority={priority}
        decoding={priority ? "sync" : "async"}
        quality={88}
        className={styles.foreground}
        data-artwork-layer="foreground"
      />
    </span>
  );
}
