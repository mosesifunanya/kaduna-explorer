"use client";

import { useEffect, useState } from "react";

export default function ScrollProgressIndicator({ variant = "main" }) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let frame = 0;
    const updateProgress = () => {
      if (frame) window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        const root = document.documentElement;
        const scrollableHeight = Math.max(
          0,
          root.scrollHeight - window.innerHeight,
        );
        const next =
          scrollableHeight > 0
            ? Math.min(
                100,
                Math.max(0, (window.scrollY / scrollableHeight) * 100),
              )
            : 0;
        setProgress(next);
        frame = 0;
      });
    };

    updateProgress();
    window.addEventListener("scroll", updateProgress, { passive: true });
    window.addEventListener("resize", updateProgress, { passive: true });
    window.addEventListener("pageshow", updateProgress);
    return () => {
      window.removeEventListener("scroll", updateProgress);
      window.removeEventListener("resize", updateProgress);
      window.removeEventListener("pageshow", updateProgress);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  // Match the reference's refined blue-to-warm-gold progress treatment.
  // Keep the same gradient on both headers so the experience feels unified.
  const progressGradient =
    "linear-gradient(90deg, #60A5FA 0%, #38BDF8 28%, #F59E0B 68%, #FDE68A 100%)";

  return (
    <div
      className={`ke-scroll-progress ke-scroll-progress-${variant}`}
      role="progressbar"
      aria-label="Page scroll progress"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(progress)}
      style={{
        height: 3,
        width: "100%",
        overflow: "hidden",
        background: "rgba(255,255,255,.12)",
      }}
    >
      <div
        aria-hidden="true"
        style={{
          width: "100%",
          height: "100%",
          background: progressGradient,
          transform: `scaleX(${progress / 100})`,
          transformOrigin: "left center",
          transition: "transform 80ms linear",
          willChange: "transform",
        }}
      />
    </div>
  );
}
