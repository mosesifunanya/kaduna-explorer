"use client";

import { useState } from "react";
import { Flag, X } from "lucide-react";
import { apiRequest } from "@/lib/api";

const REASONS = [
  ["misleading", "Misleading information"],
  ["prohibited", "Prohibited item or content"],
  ["scam", "Suspected scam or fraud"],
  ["inappropriate", "Inappropriate content"],
  ["wrong_information", "Incorrect information"],
  ["other", "Something else"],
];

export default function MarketplaceReportDialog({
  targetType,
  targetId,
  authStatus,
  onClose,
  onSubmitted,
  onSignIn,
}) {
  const [reason, setReason] = useState("misleading");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event) {
    event.preventDefault();
    if (authStatus !== "authenticated") {
      onSignIn?.();
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await apiRequest("marketplace-reports", {
        method: "POST",
        body: { targetType, targetId, reason, details },
      });
      onSubmitted?.(
        result?.message || "Thank you. Your report has been submitted.",
      );
      onClose?.();
    } catch (err) {
      setError(
        err.message || "We couldn't submit your report. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1200,
        background: "rgba(12,22,18,.62)",
        display: "grid",
        placeItems: "center",
        padding: 16,
      }}
    >
      <form
        onSubmit={submit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="marketplace-report-title"
        style={{
          width: "min(100%, 480px)",
          maxHeight: "90vh",
          overflowY: "auto",
          background: "var(--background, #fff)",
          color: "var(--foreground, #17251e)",
          borderRadius: 20,
          padding: 24,
          boxShadow: "0 24px 80px rgba(0,0,0,.25)",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <h2 id="marketplace-report-title" style={{ margin: 0, fontSize: 20 }}>
            Report this {targetType}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report dialog"
            style={{ border: 0, background: "transparent", cursor: "pointer" }}
          >
            <X size={20} />
          </button>
        </div>
        <p style={{ lineHeight: 1.6, opacity: 0.8 }}>
          {targetType === "review"
            ? "Your report is recorded automatically. Multiple independent reports can temporarily hide a review and ask its author to edit it. Routine admin approval is not required."
            : "Tell our moderation team what concerns you. Reports are private and are reviewed by Kaduna Explorer."}
        </p>
        <label
          htmlFor="marketplace-report-reason"
          style={{ display: "block", fontWeight: 600, margin: "16px 0 7px" }}
        >
          Reason
        </label>
        <select
          id="marketplace-report-reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          style={{
            width: "100%",
            padding: 12,
            borderRadius: 10,
            border: "1px solid #cbd5ce",
            background: "transparent",
            color: "inherit",
          }}
        >
          {REASONS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <label
          htmlFor="marketplace-report-details"
          style={{ display: "block", fontWeight: 600, margin: "16px 0 7px" }}
        >
          Additional details (optional)
        </label>
        <textarea
          id="marketplace-report-details"
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          maxLength={1000}
          rows={4}
          placeholder="Share any details that may help us review this report…"
          style={{
            width: "100%",
            boxSizing: "border-box",
            padding: 12,
            borderRadius: 10,
            border: "1px solid #cbd5ce",
            background: "transparent",
            color: "inherit",
            resize: "vertical",
          }}
        />
        {error && (
          <p role="alert" style={{ color: "#b42318", fontSize: 14 }}>
            {error}
          </p>
        )}
        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            gap: 10,
            marginTop: 18,
          }}
        >
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: "11px 16px",
              borderRadius: 999,
              border: "1px solid #cbd5ce",
              background: "transparent",
              cursor: "pointer",
            }}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "11px 18px",
              borderRadius: 999,
              border: 0,
              background: "#174b35",
              color: "white",
              cursor: busy ? "wait" : "pointer",
            }}
          >
            <Flag size={15} />
            {busy ? "Submitting…" : "Submit report"}
          </button>
        </div>
      </form>
    </div>
  );
}
