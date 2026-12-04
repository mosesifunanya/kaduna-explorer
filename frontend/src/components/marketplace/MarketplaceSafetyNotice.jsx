import { ShieldAlert } from "lucide-react";
import styles from "./MarketplaceSafetyNotice.module.css";

export default function MarketplaceSafetyNotice({
  compact = false,
  className = "",
}) {
  return (
    <aside
      className={`${styles.notice} ${compact ? styles.compact : ""} ${className}`}
      aria-label="Marketplace shopping safety notice"
    >
      <span className={styles.icon} aria-hidden="true">
        <ShieldAlert size={compact ? 17 : 20} />
      </span>
      <div className={styles.copy}>
        <strong>
          {compact
            ? "A quick shopping safety reminder"
            : "SHOPPING SAFETY NOTICE"}
        </strong>
        <p>
          Do not transfer money or make advance payments to sellers through
          private arrangements. Visit the seller’s physical shop, inspect the
          product and make payment in person.
        </p>
        {!compact && (
          <small>
            Kaduna Explorer does not collect product payments, arrange delivery
            or guarantee private transactions between buyers and sellers.
          </small>
        )}
      </div>
    </aside>
  );
}
