"use client";

import { useEffect, useRef } from "react";
import { ShieldAlert, X } from "lucide-react";
import styles from "./MarketplaceReviewBlockedDialog.module.css";

/** Explains why a buyer review was rejected without discarding their draft. */
export default function MarketplaceReviewBlockedDialog({
  open,
  message,
  onEdit,
}) {
  const editRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    editRef.current?.focus();
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onEdit?.();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onEdit]);

  if (!open) return null;

  return (
    <div
      className={styles.backdrop}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onEdit?.();
      }}
    >
      <section
        className={styles.dialog}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="review-blocked-title"
        aria-describedby="review-blocked-description"
      >
        <button
          className={styles.close}
          type="button"
          onClick={onEdit}
          aria-label="Close dialog"
        >
          <X size={18} />
        </button>
        <div className={styles.icon}>
          <ShieldAlert size={25} />
        </div>
        <span className={styles.eyebrow}>COMMUNITY REVIEW GUIDELINES</span>
        <h2 id="review-blocked-title">Your review needs a quick edit</h2>
        <p id="review-blocked-description">
          {message ||
            "Your review contains too many numerical digits or may include private contact information. Remove contact details and invitations to contact someone outside Kaduna Explorer. You can still discuss product prices, product quality and your shopping experience."}
        </p>
        <p className={styles.note}>
          Your writing is still here. Edit the contact details out and submit
          again. Reviews that follow the guidelines are published automatically;
          you do not need to wait for routine admin approval.
        </p>
        <button
          ref={editRef}
          className={styles.editButton}
          type="button"
          onClick={onEdit}
        >
          Go back and edit review
        </button>
      </section>
    </div>
  );
}
