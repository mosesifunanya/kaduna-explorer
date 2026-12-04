"use client";

import { useEffect, useRef } from "react";
import { AlertTriangle, Info, X } from "lucide-react";
import styles from "./MarketplaceConfirmDialog.module.css";

/** Marketplace-scoped confirmation dialog for destructive or important actions. */
export default function MarketplaceConfirmDialog({
  open,
  title = "Are you sure?",
  description,
  confirmLabel = "Continue",
  cancelLabel = "Cancel",
  destructive = false,
  busy = false,
  onCancel,
  onConfirm,
}) {
  const confirmRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    confirmRef.current?.focus();
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !busy) onCancel?.();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, busy, onCancel]);

  if (!open) return null;

  const Icon = destructive ? AlertTriangle : Info;

  return (
    <div
      className={styles.backdrop}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onCancel?.();
      }}
    >
      <section
        className={styles.dialog}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="marketplace-confirm-title"
        aria-describedby="marketplace-confirm-description"
      >
        <button
          className={styles.close}
          type="button"
          onClick={onCancel}
          disabled={busy}
          aria-label="Close dialog"
        >
          <X size={18} />
        </button>
        <div className={`${styles.icon} ${destructive ? styles.danger : ""}`}>
          <Icon size={23} />
        </div>
        <h2 id="marketplace-confirm-title">{title}</h2>
        {description && (
          <p id="marketplace-confirm-description">{description}</p>
        )}
        <div className={styles.actions}>
          <button
            className={styles.cancel}
            type="button"
            onClick={onCancel}
            disabled={busy}
          >
            {cancelLabel}
          </button>
          <button
            ref={confirmRef}
            className={`${styles.confirm} ${destructive ? styles.confirmDanger : ""}`}
            type="button"
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? "Please wait…" : confirmLabel}
          </button>
        </div>
      </section>
    </div>
  );
}
