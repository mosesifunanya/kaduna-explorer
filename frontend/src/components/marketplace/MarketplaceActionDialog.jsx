"use client";

import { useEffect, useRef } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  ShieldAlert,
  X,
} from "lucide-react";
import styles from "./MarketplaceActionDialog.module.css";

const ICONS = {
  default: Info,
  warning: AlertTriangle,
  danger: ShieldAlert,
  success: CheckCircle2,
};

/** Accessible shared dialog for confirmations and important action feedback. */
export default function ActionDialog({
  open,
  title,
  description,
  children,
  primaryLabel = "Continue",
  secondaryLabel = "Cancel",
  onPrimary,
  onClose,
  tone = "default",
  busy = false,
}) {
  const primaryRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const Icon = ICONS[tone] || ICONS.default;

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    primaryRef.current?.focus();
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !busy) onCloseRef.current?.();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, busy]);

  if (!open) return null;

  return (
    <div
      className={styles.backdrop}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose?.();
      }}
    >
      <section
        className={styles.dialog}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="ke-action-dialog-title"
        aria-describedby="ke-action-dialog-description"
        data-tone={tone}
      >
        <button
          className={styles.close}
          type="button"
          onClick={onClose}
          disabled={busy}
          aria-label="Close dialog"
        >
          <X size={18} />
        </button>
        <div className={styles.icon}>
          <Icon size={23} strokeWidth={2} />
        </div>
        <h2 id="ke-action-dialog-title">{title}</h2>
        <p id="ke-action-dialog-description">{description}</p>
        {children}
        <div className={styles.actions}>
          {secondaryLabel && (
            <button
              className={styles.secondary}
              type="button"
              onClick={onClose}
              disabled={busy}
            >
              {secondaryLabel}
            </button>
          )}
          {primaryLabel && (
            <button
              ref={primaryRef}
              className={styles.primary}
              type="button"
              onClick={onPrimary || onClose}
              disabled={busy}
            >
              {busy ? "Please wait…" : primaryLabel}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
