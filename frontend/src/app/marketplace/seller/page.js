"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  CalendarDays,
  CheckCircle2,
  CircleAlert,
  Clock3,
  ExternalLink,
  MapPin,
  Package,
  PencilLine,
  ShieldCheck,
  Store,
  Megaphone,
  RefreshCw,
  LoaderCircle,
  LockKeyhole,
  Eye,
  Heart,
  Bookmark,
  MessageSquareText,
  Star,
  ChartNoAxesCombined,
  ArrowUpRight,
  Sparkles,
  ImagePlus,
  Plus,
  Pencil,
  PackageCheck,
  MessageCircle,
} from "lucide-react";
import { apiRequest } from "@/lib/api";
import { notify } from "@/lib/notify";
import OptimizedImage from "@/components/OptimizedImage";
import { useAuth } from "@/components/AuthProvider";
import MarketplaceRevealController from "@/components/marketplace/MarketplaceRevealController";
import styles from "./seller.module.css";

function formatDate(value) {
  if (!value) return "Not available";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not available";
  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

function StoreIllustration() {
  return (
    <svg
      className={styles.storeArt}
      viewBox="0 0 420 280"
      role="img"
      aria-label="Hand-drawn Kaduna storefront illustration"
    >
      <circle cx="210" cy="137" r="112" className={styles.artHalo} />
      <path
        d="M38 247c76-13 127-10 174-2 56 10 112 7 171-8"
        className={styles.artGround}
      />
      <path
        d="M91 233V116h238v117M75 116h270l-20-48H95z"
        className={styles.artBuilding}
      />
      <path d="M78 116h264l-13 31H91z" className={styles.artAwning} />
      <path
        d="m117 116 7 31m42-31 3 31m43-31v31m43-31-3 31m43-31-8 31"
        className={styles.artSeams}
      />
      <path d="M125 147v86m171-86v86" className={styles.artBuilding} />
      <path
        d="M139 169h68v64h-68zm91 0h52v64h-52z"
        className={styles.artWindow}
      />
      <path
        d="M173 169v64m-34-32h68m49-32v64m-26-32h52"
        className={styles.artWindowLines}
      />
      <path d="M211 183h-15v50h31v-50z" className={styles.artDoor} />
      <path d="M171 57h104l-12-13h-80z" className={styles.artSign} />
      <text x="223" y="54" textAnchor="middle" className={styles.artSignText}>
        KADUNA
      </text>
      <path
        d="M51 209c-2-24 9-40 28-46 7 21-3 38-28 46Zm5-4c9-13 16-21 25-30m263 32c0-22 11-36 28-41 5 20-5 36-28 41Zm5-3c8-12 15-19 24-27"
        className={styles.artPlant}
      />
      <path
        d="M56 238h30l-4 13H61zm265 0h30l-4 13h-22z"
        className={styles.artPot}
      />
      <path
        d="M50 56v19m-9-10h18m313-9v17m-8-8h16"
        className={styles.artSpark}
      />
    </svg>
  );
}

function StatusPanel({ application, onRefresh, refreshing }) {
  const status = application?.status || "pending";
  const config = {
    pending: application?.reapplicationRequested
      ? {
          icon: PencilLine,
          title: "Your application needs corrections",
          body: `${application?.adminNote ? `${application.adminNote} ` : ""}Update the requested details and resubmit your application. Any remaining paid subscription days are preserved and paused until your corrected application is approved.`,
          className: "rejected",
        }
      : {
          icon: Clock3,
          title: "Your application is under review",
          body: "Thanks for applying. Our team is reviewing your shop details. Your seller tools will become available once your shop is approved.",
          className: "pending",
        },
    rejected: {
      icon: CircleAlert,
      title: "Your application needs an update",
      body:
        application?.subscriptionStatus === "paused" &&
        application?.subscriptionPausedReason === "corrections"
          ? `${application?.adminNote ? `${application.adminNote} ` : ""}Your existing paid subscription remains paused. Your remaining paid days are preserved while you make the requested changes and resubmit.`
          : application?.adminNote ||
            "Your application was not approved this time. Review your details and submit an updated application.",
      className: "rejected",
    },
    suspended: {
      icon: CircleAlert,
      title: "Your seller account is paused",
      body: `${application?.adminNote ? `${application.adminNote} ` : ""}Your store is hidden while the issue is reviewed. Any remaining paid subscription time is paused and will resume if your account is reinstated. Please contact Kaduna Explorer support for assistance.`,
      className: "suspended",
    },
  }[status] || {
    icon: Clock3,
    title: "Application status unavailable",
    body: "We couldn't determine your seller application status.",
    className: "pending",
  };
  const Icon = config.icon;

  return (
    <section
      className={`${styles.statusPanel} ${styles[config.className]}`}
      data-reveal
    >
      <span className={styles.statusIcon}>
        <Icon size={24} />
      </span>
      <div className={styles.statusCopy}>
        <span className={styles.eyebrow}>SELLER APPLICATION</span>
        <h2>{config.title}</h2>
        <p>{config.body}</p>
        <div className={styles.statusActions}>
          {(status === "rejected" || application?.reapplicationRequested) && (
            <Link
              className={styles.primaryButton}
              href="/marketplace/seller/apply"
            >
              Edit and resubmit application <ArrowRight size={16} />
            </Link>
          )}
          <button
            className={styles.textButton}
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
          >
            {refreshing ? (
              <LoaderCircle className={styles.spin} size={16} />
            ) : (
              <RefreshCw size={16} />
            )}
            Refresh status
          </button>
        </div>
      </div>
    </section>
  );
}

export default function MarketplaceSellerDashboardPage() {
  const router = useRouter();
  const { user, authStatus } = useAuth();
  const [application, setApplication] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(false);
  const [productsError, setProductsError] = useState("");
  const [sellerReviews, setSellerReviews] = useState([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [reviewsError, setReviewsError] = useState("");
  const [reviewSummary, setReviewSummary] = useState({
    totalReviews: 0,
    averageRating: 0,
  });
  const [insights, setInsights] = useState(null);
  const [insightsLoading, setInsightsLoading] = useState(false);
  const [insightsError, setInsightsError] = useState("");
  const [activeSection, setActiveSection] = useState("overview");
  const [storeBranding, setStoreBranding] = useState({
    logo: null,
    banner: null,
  });
  const [storeProfileName, setStoreProfileName] = useState("");
  const [sellerStore, setSellerStore] = useState(null);

  const loadApplication = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    setError("");
    try {
      const response = await apiRequest("marketplace-sellers/me");
      setApplication(response?.data?.application || null);
    } catch (requestError) {
      const message =
        requestError.message || "We couldn't load your seller information.";
      setError(message);
      notify.error("Seller workspace unavailable", message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (
      application?.status !== "approved" ||
      application?.subscriptionStatus !== "active"
    )
      return;
    let cancelled = false;
    setProductsLoading(true);
    apiRequest("marketplace-products/mine")
      .then((response) => {
        if (!cancelled) setProducts(response?.data?.products || []);
      })
      .catch((requestError) => {
        if (!cancelled) {
          const message =
            requestError.message || "Could not load your products.";
          setProductsError(message);
          notify.error("Couldn't load products", message);
        }
      })
      .finally(() => {
        if (!cancelled) setProductsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [application?.status, application?.subscriptionStatus]);

  useEffect(() => {
    if (application?.status !== "approved") return;
    let cancelled = false;
    setInsightsLoading(true);
    setInsightsError("");
    apiRequest("marketplace-sellers/me/insights")
      .then((response) => {
        if (!cancelled) setInsights(response?.data || null);
      })
      .catch((requestError) => {
        if (!cancelled) {
          const message =
            requestError.message || "Could not load shop insights.";
          setInsightsError(message);
          notify.error("Couldn't load shop insights", message);
        }
      })
      .finally(() => {
        if (!cancelled) setInsightsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [application?.status]);

  // Keep the seller workspace header connected to the same persisted branding
  // record used by the Store Profile editor and public storefront.
  useEffect(() => {
    if (application?.status !== "approved") return;
    let cancelled = false;
    apiRequest("marketplace-sellers/me/stores")
      .then((response) => {
        if (cancelled) return;
        const data = response?.data || {};
        setStoreBranding(data.branding || { logo: null, banner: null });
        const availableStores = data.stores || [];
        const defaultStore =
          availableStores.find(
            (store) => String(store._id) === String(data.defaultStoreId),
          ) ||
          availableStores.find((store) => store.isDefault) ||
          availableStores[0] ||
          null;
        setSellerStore(defaultStore);
        setStoreProfileName(defaultStore?.name || "");
      })
      .catch(() => {
        if (cancelled) return;
        // The workspace remains usable when branding cannot be loaded.
        setStoreBranding({ logo: null, banner: null });
        setSellerStore(null);
      });
    return () => {
      cancelled = true;
    };
  }, [application?.status]);

  useEffect(() => {
    if (application?.status !== "approved") return;
    const sectionIds = [
      "overview",
      "products",
      "insights",
      "reviews",
      "shop",
      "subscription",
    ];
    const sections = sectionIds
      .map((id) => document.getElementById(id))
      .filter(Boolean);
    if (!sections.length) return;

    // The dashboard opens at Overview. As the seller scrolls, the active pill
    // follows the section currently occupying the main reading area.
    setActiveSection("overview");
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target?.id) setActiveSection(visible[0].target.id);
      },
      { root: null, rootMargin: "-150px 0px -62% 0px", threshold: 0 },
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [application?.status]);

  useEffect(() => {
    if (application?.status !== "approved") return;
    let cancelled = false;
    setReviewsLoading(true);
    setReviewsError("");
    apiRequest("marketplace-product-reviews/mine?limit=30")
      .then((response) => {
        if (cancelled) return;
        setSellerReviews(response?.data?.reviews || []);
        setReviewSummary(
          response?.data?.summary || { totalReviews: 0, averageRating: 0 },
        );
      })
      .catch((requestError) => {
        if (!cancelled) {
          const message =
            requestError.message || "Could not load customer reviews.";
          setReviewsError(message);
          notify.error("Couldn't load customer reviews", message);
        }
      })
      .finally(() => {
        if (!cancelled) setReviewsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [application?.status]);

  useEffect(() => {
    if (authStatus === "unauthenticated") {
      router.replace(
        `/login?returnTo=${encodeURIComponent("/marketplace/seller")}`,
      );
      return;
    }
    if (authStatus === "authenticated") loadApplication();
  }, [authStatus, loadApplication, router]);

  const isApproved = application?.status === "approved";
  const shopInitial = useMemo(
    () => application?.businessName?.trim()?.charAt(0)?.toUpperCase() || "S",
    [application?.businessName],
  );

  if (authStatus === "checking" || loading) {
    return (
      <main className={styles.page}>
        <div className={styles.loading}>
          <LoaderCircle className={styles.spin} size={26} />
          <span>Loading your seller workspace…</span>
        </div>
      </main>
    );
  }

  if (error && !application) {
    return (
      <main className={styles.page}>
        <div className={styles.errorPanel}>
          <CircleAlert size={25} />
          <h1>We couldn't open your seller workspace</h1>
          <p>{error}</p>
          <button
            className={styles.primaryButton}
            onClick={() => loadApplication()}
            type="button"
          >
            <RefreshCw size={16} /> Try again
          </button>
        </div>
      </main>
    );
  }

  if (!application) {
    return (
      <main className={styles.page}>
        <MarketplaceRevealController />
        <section className={styles.applyHero} data-marketplace-reveal-root>
          <div className={styles.applyCopy} data-reveal>
            <span className={styles.eyebrow}>YOUR BUSINESS, DISCOVERED</span>
            <h1>
              Bring your shop to <span>Kaduna Explorer.</span>
            </h1>
            <p>
              Apply to list your Kaduna business, showcase your products and
              reach people exploring local shops.
            </p>
            <Link
              className={styles.primaryButton}
              href="/marketplace/seller/apply"
            >
              Apply to become a seller <ArrowRight size={17} />
            </Link>
          </div>
          <div className={styles.applyArt} data-reveal>
            <StoreIllustration />
          </div>
        </section>
      </main>
    );
  }

  if (!isApproved) {
    return (
      <main className={styles.page}>
        <MarketplaceRevealController />
        <div className={styles.dashboardWrap} data-marketplace-reveal-root>
          <header className={styles.pageHeader} data-reveal>
            <div>
              <span className={styles.eyebrow}>SELLER WORKSPACE</span>
              <h1>Welcome, {user?.name?.split(" ")[0] || "seller"}.</h1>
              <p>
                Track your application and get your shop ready for Kaduna
                Explorer.
              </p>
            </div>
            <Link href="/marketplace" className={styles.backLink}>
              Back to Marketplace <ExternalLink size={15} />
            </Link>
          </header>
          <StatusPanel
            application={application}
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadApplication(true);
            }}
          />
          <div className={styles.applicationSummary} data-reveal>
            <div className={styles.summaryTop}>
              <span className={styles.shopAvatar}>{shopInitial}</span>
              <div>
                <h2>{application.businessName}</h2>
                <p>{application.category}</p>
              </div>
              <span
                className={`${styles.statusPill} ${styles[`status_${application.status}`]}`}
              >
                {application.status}
              </span>
            </div>
            <div className={styles.summaryDetails}>
              <span>
                <MapPin size={15} /> {application.city}, Kaduna
              </span>
              <span>
                <CalendarDays size={15} /> Applied{" "}
                {formatDate(application.createdAt)}
              </span>
            </div>
            {application.adminNote && (
              <div className={styles.adminNote}>
                <strong>Review note</strong>
                <p>{application.adminNote}</p>
              </div>
            )}
            <div className="mt-4 rounded-xl border border-[#e8e2d0] bg-[#faf8f0] p-3">
              <strong className="text-xs font-extrabold uppercase tracking-wide text-[#9A7624]">
                Selected seller package
              </strong>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="font-bold text-[#18352A]">
                  {application.subscriptionPlan?.name || "No package selected"}
                </span>
                <span className="font-black text-[#18352A]">
                  {application.subscriptionPlan?.amount
                    ? `₦${Number(application.subscriptionPlan.amount).toLocaleString("en-NG")}`
                    : "Price unavailable"}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Payment status:{" "}
                {application.paymentStatus || "awaiting_payment"}. Payment is
                confirmed manually by Kaduna Explorer administration after
                business review.
              </p>
            </div>
          </div>
        </div>
      </main>
    );
  }

  const subscriptionActive = application.subscriptionStatus === "active";
  const subscriptionExpired = application.subscriptionStatus === "expired";
  const subscriptionAwaitingPayment =
    application.subscriptionStatus === "awaiting_payment" ||
    application.paymentStatus === "awaiting_payment";
  const subscriptionDeactivated =
    application.subscriptionStatus === "deactivated";
  const subscriptionPaused = application.subscriptionStatus === "paused";
  const subscriptionLabel = subscriptionActive
    ? "Active seller"
    : subscriptionExpired
      ? "Subscription expired"
      : subscriptionPaused
        ? "Subscription paused"
        : subscriptionAwaitingPayment
          ? "Awaiting payment confirmation"
          : subscriptionDeactivated
            ? "Subscription inactive"
            : "Subscription setup needed";

  const handleAddProduct = () => {
    if (!subscriptionActive) {
      notify.warning(
        "Active subscription required",
        "Your seller subscription must be active before you can add a product. Please check the Subscription section of your dashboard.",
      );
      document.getElementById("subscription")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
      return;
    }
    if (productsLoading) {
      notify.info(
        "Checking your product allowance",
        "Please wait while we confirm your current subscription usage.",
      );
      return;
    }
    if (productsError) {
      notify.warning(
        "Could not verify your product allowance",
        "Refresh your seller dashboard and try again. We won't open the product form until your allowance can be confirmed.",
      );
      return;
    }

    const plan = application.subscriptionPlan || {};
    const productLimit = Math.max(1, Number(plan.productListingLimit) || 50);
    const listingsEnabled = plan.productListingsEnabled !== false;
    if (!listingsEnabled || products.length >= productLimit) {
      const message = !listingsEnabled
        ? "Product listings are not included in your current subscription. Please check your subscription details."
        : `Your subscription allows up to ${productLimit} product${productLimit === 1 ? "" : "s"}. You currently have ${products.length}. Remove an existing product or contact Kaduna Explorer to adjust your package.`;
      notify.warning("Product subscription limit reached", message);
      document.getElementById("subscription")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
      return;
    }
    router.push("/marketplace/seller/products/new");
  };

  return (
    <main
      data-seller-studio
      className={`${styles.studioPage} min-h-screen bg-[#F7F8F3] px-4 pb-24 pt-8 text-[#20372D] sm:px-6 sm:pt-11`}
    >
      <MarketplaceRevealController />
      <div className="mx-auto max-w-[1280px]" data-marketplace-reveal-root>
        <header
          className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"
          data-reveal
        >
          <div>
            <span className="text-[10px] font-black uppercase tracking-[.2em] text-[#9A842F]">
              KADUNA EXPLORER · SELLER STUDIO
            </span>
            <h1 className="mt-2 text-3xl font-black tracking-[-.055em] text-[#20372D] sm:text-4xl">
              Your business, in focus<span className="text-[#D5B72E]">.</span>
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#78867D]">
              A clear view of your shop, customer engagement and subscription —
              all from your Kaduna Explorer account.
            </p>
          </div>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
            {subscriptionActive ? (
              <button
                type="button"
                onClick={handleAddProduct}
                aria-disabled={
                  application.subscriptionPlan?.productListingsEnabled ===
                    false ||
                  products.length >=
                    Math.max(
                      0,
                      Number(
                        application.subscriptionPlan?.productListingLimit ?? 0,
                      ),
                    )
                }
                className={`inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full px-6 text-sm font-black text-[#20372D] shadow-[0_10px_24px_rgba(191,157,38,.22)] transition duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A88722] focus-visible:ring-offset-2 sm:w-auto ${
                  application.subscriptionPlan?.productListingsEnabled ===
                    false ||
                  products.length >=
                    Math.max(
                      0,
                      Number(
                        application.subscriptionPlan?.productListingLimit ?? 0,
                      ),
                    )
                    ? "cursor-not-allowed bg-[#E9E5D5] text-[#77776D] shadow-none"
                    : "bg-[#E8C943] hover:-translate-y-0.5 hover:bg-[#F0D65D] hover:shadow-[0_14px_30px_rgba(191,157,38,.3)]"
                }`}
              >
                <Plus size={17} strokeWidth={2.8} />
                Add Product
                <ArrowRight size={15} />
              </button>
            ) : (
              <a
                href="#subscription"
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-[#E8D58A] bg-[#FBF5DE] px-5 text-xs font-black text-[#80651B] transition hover:bg-[#F7EDC7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A88722] focus-visible:ring-offset-2 sm:w-auto"
              >
                <LockKeyhole size={15} />
                Activate subscription to add products
                <ArrowRight size={14} />
              </a>
            )}
            <Link
              href="/marketplace"
              className="inline-flex min-h-11 items-center justify-center gap-2 self-stretch rounded-full border border-[#DCE4D9] bg-white px-5 text-xs font-extrabold text-[#315B43] transition hover:-translate-y-0.5 hover:border-[#315B43] hover:shadow-lg sm:self-auto"
            >
              View Marketplace <ExternalLink size={15} />
            </Link>
          </div>
        </header>

        <section
          className="relative isolate overflow-hidden rounded-[28px] bg-[#1E382C] p-5 text-white shadow-[0_24px_60px_rgba(26,55,39,.16)] sm:p-8 lg:p-10"
          data-reveal
        >
          <div className="pointer-events-none absolute -right-12 -top-24 h-72 w-72 rounded-full border border-[#E8D35C]/20" />
          <div className="pointer-events-none absolute right-12 top-8 h-52 w-52 rounded-full bg-[#E8D35C]/10 blur-3xl" />
          <div className="relative z-10 grid gap-8 lg:grid-cols-[1fr_auto] lg:items-center">
            <div className="max-w-3xl">
              <div className="flex flex-wrap items-center gap-2">
                {subscriptionActive ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#B7E3C3]/25 bg-[#B7E3C3]/10 px-3 py-1.5 text-[10px] font-black uppercase tracking-[.12em] text-[#C8F1D2]">
                    <BadgeCheck size={14} /> Verified seller
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F2D66C]/25 bg-[#F2D66C]/10 px-3 py-1.5 text-[10px] font-black uppercase tracking-[.12em] text-[#F2D66C]">
                    <Clock3 size={14} /> {subscriptionLabel}
                  </span>
                )}
                <span className="rounded-full border border-white/15 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.1em] text-white/65">
                  Kaduna, Nigeria
                </span>
              </div>
              <h2 className="mt-5 max-w-2xl text-3xl font-black leading-[1.05] tracking-[-.05em] sm:text-5xl">
                {application.businessName}
                <span className="text-[#E8D35C]">.</span>
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-7 text-white/70">
                {application.businessDescription}
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold text-white/70">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin size={14} /> {application.city}, Kaduna
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck size={14} /> Business approved
                </span>
              </div>
            </div>
            <div className="relative mx-auto flex w-full max-w-[340px] items-center justify-center lg:w-[310px] lg:max-w-none">
              {storeBranding.banner?.url ? (
                <div className="relative h-40 w-full overflow-hidden rounded-2xl border border-white/20 bg-white/10 shadow-xl sm:h-48">
                  <OptimizedImage
                    src={storeBranding.banner.url}
                    alt={`${storeProfileName || application.businessName} store cover`}
                    fill
                    sizes="(max-width: 1024px) 90vw, 310px"
                    quality={90}
                    className="object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#10271D]/65 via-transparent to-transparent" />
                  <div className="absolute bottom-3 left-3 flex items-center gap-2.5">
                    <span className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-white/80 bg-[#F4F1E5] shadow-lg">
                      {storeBranding.logo?.url ? (
                        <OptimizedImage
                          src={storeBranding.logo.url}
                          alt={`${storeProfileName || application.businessName} logo`}
                          fill
                          sizes="48px"
                          quality={90}
                          className="object-cover"
                        />
                      ) : (
                        <Store size={22} className="text-[#315B43]" />
                      )}
                    </span>
                    <span className="min-w-0 text-xs font-extrabold text-white drop-shadow-md">
                      {storeProfileName || application.businessName}
                    </span>
                  </div>
                </div>
              ) : storeBranding.logo?.url ? (
                <div className="flex h-40 w-full items-center justify-center rounded-2xl border border-white/15 bg-white/10 p-5 sm:h-48">
                  <span className="relative h-28 w-28 overflow-hidden rounded-2xl border-4 border-white/80 bg-white shadow-xl">
                    <OptimizedImage
                      src={storeBranding.logo.url}
                      alt={`${storeProfileName || application.businessName} logo`}
                      fill
                      sizes="112px"
                      quality={90}
                      className="object-cover"
                    />
                  </span>
                </div>
              ) : (
                <div className="flex h-40 w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/25 bg-white/5 text-center sm:h-48">
                  <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 text-[#E8D35C]">
                    <Store size={27} />
                  </span>
                  <span className="text-xs font-bold text-white/75">
                    Your store branding
                  </span>
                  <Link
                    href="/marketplace/seller/store-profile"
                    className="text-[11px] font-extrabold text-[#F2D66C] underline underline-offset-4"
                  >
                    Add logo and cover
                  </Link>
                </div>
              )}
            </div>
          </div>
          <svg
            className="pointer-events-none absolute bottom-4 left-6 h-5 w-48 text-[#E8D35C] opacity-80 sm:left-10"
            viewBox="0 0 220 20"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M3 13C45 3 81 18 122 10s69-7 95-2"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray="3 5"
            />
          </svg>
        </section>

        <nav
          aria-label="Seller workspace sections"
          className="sticky top-[76px] z-20 -mx-4 mt-6 flex gap-2 overflow-x-auto border-b border-[#E5EAE2] bg-[#F7F8F3]/95 px-4 py-3 backdrop-blur-xl sm:mx-0 sm:rounded-2xl sm:border sm:bg-white/90 sm:px-3"
        >
          {[
            ["overview", "Overview"],
            ["products", "Products"],
            ["insights", "Insights"],
            ["reviews", "Reviews"],
            ["shop", "Business details"],
            ["subscription", "Subscription"],
          ].map(([id, label]) => (
            <a
              key={id}
              href={`#${id}`}
              aria-current={activeSection === id ? "location" : undefined}
              onClick={() => setActiveSection(id)}
              className={`shrink-0 rounded-full px-4 py-2 text-[11px] font-extrabold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A88722] focus-visible:ring-offset-2 ${activeSection === id ? "bg-[#1E382C] text-white shadow-sm" : "text-[#607166] hover:bg-[#EAF1E8] hover:text-[#244B35]"}`}
            >
              {label}
            </a>
          ))}
          <Link
            href="/marketplace/seller/store-profile"
            className="shrink-0 rounded-full px-4 py-2 text-[11px] font-extrabold text-[#607166] transition hover:bg-[#EAF1E8] hover:text-[#244B35] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A88722] focus-visible:ring-offset-2"
          >
            Store Profile
          </Link>
        </nav>

        <section id="overview" className="scroll-mt-32 pt-6" data-reveal>
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <span className="text-[10px] font-black uppercase tracking-[.17em] text-[#9A842F]">
                SHOP PULSE
              </span>
              <h2 className="mt-1 font-serif text-2xl text-[#20372D] sm:text-3xl">
                Your overview
              </h2>
            </div>
            <span className="text-[10px] font-semibold text-[#87938A]">
              Live insights appear as your listings go live
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              {
                label: "Product views",
                value: insights?.summary?.totalViews ?? "—",
                note: "Views recorded on your product pages",
                Icon: Eye,
              },
              {
                label: "Product likes",
                value: insights?.summary?.totalLikes ?? "—",
                note: "Customers who liked your products",
                Icon: Heart,
              },
              {
                label: "Bookmarks",
                value: insights?.summary?.totalBookmarks ?? "—",
                note: "Products saved by customers",
                Icon: Bookmark,
              },
              {
                label: "Product shares",
                value: insights?.summary?.totalShares ?? "—",
                note: "Recorded product shares",
                Icon: ExternalLink,
              },
            ].map(({ label, value, note, Icon }, index) => (
              <article
                key={label}
                className="group rounded-[22px] border border-[#E5EAE2] bg-white p-5 shadow-[0_8px_24px_rgba(24,59,42,.035)] transition duration-300 hover:-translate-y-1 hover:border-[#D5E2D2] hover:shadow-[0_18px_38px_rgba(24,59,42,.08)]"
                style={{ "--reveal-delay": `${index * 70}ms` }}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-bold text-[#718077]">
                    {label}
                  </span>
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EDF3EA] text-[#376347] transition group-hover:bg-[#1E382C] group-hover:text-[#F1D85C]">
                    <Icon size={18} />
                  </span>
                </div>
                <strong className="mt-5 block text-3xl font-black tracking-tight text-[#20372D]">
                  {value}
                </strong>
                <p className="mt-1 text-[10px] leading-5 text-[#96A097]">
                  {note}
                </p>
              </article>
            ))}
          </div>
        </section>

        <section className="mt-7 grid gap-5 xl:grid-cols-[1.2fr_.8fr]">
          <article
            id="insights"
            className="scroll-mt-32 rounded-[24px] border border-[#E5EAE2] bg-white p-5 sm:p-7"
            data-reveal
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[10px] font-black uppercase tracking-[.17em] text-[#9A842F]">
                  PERFORMANCE
                </span>
                <h2 className="mt-1 font-serif text-2xl text-[#20372D]">
                  Shop insights
                </h2>
                <p className="mt-1 text-xs leading-5 text-[#87938A]">
                  Understand how customers discover and engage with your
                  products.
                </p>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F8F2DC] text-[#A18121]">
                <ChartNoAxesCombined size={19} />
              </span>
            </div>
            {insightsError ? (
              <div className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
                {insightsError}
              </div>
            ) : insightsLoading ? (
              <div className="mt-6 flex min-h-36 items-center justify-center gap-2 rounded-2xl bg-[#FAFBF7] text-sm text-[#718077]">
                <LoaderCircle className={styles.spin} size={18} /> Loading
                verified shop activity…
              </div>
            ) : (
              <div className="mt-6 space-y-4">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {[
                    {
                      label: "Approved reviews",
                      value: insights?.summary?.totalReviews ?? 0,
                    },
                    {
                      label: "Average rating",
                      value: Number(
                        insights?.summary?.averageRating || 0,
                      ).toFixed(1),
                    },
                    {
                      label: "Published products",
                      value: insights?.summary?.publishedProducts ?? 0,
                    },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-2xl bg-[#FAFBF7] p-4"
                    >
                      <span className="block text-[10px] font-bold uppercase tracking-wide text-[#87938A]">
                        {item.label}
                      </span>
                      <strong className="mt-2 block text-2xl font-black text-[#20372D]">
                        {item.value}
                      </strong>
                    </div>
                  ))}
                </div>
                <div className="overflow-x-auto rounded-2xl border border-[#E5EAE2]">
                  <table className="w-full min-w-[620px] text-left text-xs">
                    <thead className="bg-[#F5F8F2] text-[#607166]">
                      <tr>
                        {[
                          "Product",
                          "Views",
                          "Likes",
                          "Bookmarks",
                          "Shares",
                          "Reviews",
                        ].map((heading) => (
                          <th
                            key={heading}
                            className="px-3 py-3 font-extrabold"
                          >
                            {heading}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {(insights?.products || []).map((product) => (
                        <tr
                          key={product.id}
                          className="border-t border-[#EAF0E7]"
                        >
                          <td className="max-w-[220px] truncate px-3 py-3 font-bold text-[#294635]">
                            {product.name}
                          </td>
                          <td className="px-3 py-3">{product.views}</td>
                          <td className="px-3 py-3">{product.likes}</td>
                          <td className="px-3 py-3">{product.bookmarks}</td>
                          <td className="px-3 py-3">{product.shares}</td>
                          <td className="px-3 py-3">{product.reviews}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {!insights?.products?.length && (
                    <p className="px-4 py-6 text-center text-xs text-[#87938A]">
                      Your product performance will appear here once you publish
                      products and customers interact with them.
                    </p>
                  )}
                </div>
                <p className="text-[10px] leading-5 text-[#87938A]">
                  Only aggregate activity for your own shop is shown. Customer
                  identities and private information are never displayed.
                </p>
              </div>
            )}
          </article>
          <article
            id="reviews"
            className="scroll-mt-32 rounded-[24px] border border-[#E5EAE2] bg-white p-5 sm:p-7"
            data-reveal
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[10px] font-black uppercase tracking-[.17em] text-[#9A842F]">
                  CUSTOMER VOICE
                </span>
                <h2 className="mt-1 font-serif text-2xl text-[#20372D]">
                  Reviews & comments
                </h2>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F8F2DC] text-[#A18121]">
                <MessageSquareText size={19} />
              </span>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl bg-[#FAFBF7] p-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#F8F2DC] text-[#A18121]">
                <Star size={21} fill="currentColor" />
              </div>
              <div>
                <strong className="block text-2xl font-black text-[#20372D]">
                  {reviewSummary.averageRating
                    ? reviewSummary.averageRating.toFixed(1)
                    : "—"}
                </strong>
                <span className="text-[11px] text-[#87938A]">
                  {reviewSummary.totalReviews} approved customer{" "}
                  {reviewSummary.totalReviews === 1 ? "review" : "reviews"}
                </span>
              </div>
            </div>
            {reviewsLoading ? (
              <div className="flex min-h-28 items-center justify-center gap-2 text-xs text-[#718477]">
                <LoaderCircle className={styles.spin} size={16} /> Loading
                customer feedback…
              </div>
            ) : reviewsError ? (
              <p className="mt-4 rounded-xl bg-[#FFF8F5] p-4 text-xs text-[#A65A48]">
                {reviewsError}
              </p>
            ) : sellerReviews.length ? (
              <div className="mt-4 space-y-3">
                {sellerReviews.map((review) => (
                  <article
                    key={review._id}
                    className="rounded-2xl border border-[#E8EDE5] p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-extrabold text-[#294635]">
                          {review.product?.name || "Marketplace product"}
                        </p>
                        <p className="mt-1 text-[10px] text-[#87938A]">
                          {review.user?.name || "Customer"} ·{" "}
                          {formatDate(review.createdAt)}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-1 text-[9px] font-bold ${review.status === "approved" ? "bg-[#EAF4E9] text-[#376347]" : review.status === "pending" ? "bg-[#FBF3D9] text-[#947321]" : "bg-[#F2ECE9] text-[#80685D]"}`}
                      >
                        {review.status.replace("_", " ")}
                      </span>
                    </div>
                    <div
                      className="mt-2 flex items-center gap-1 text-[#B18C2C]"
                      aria-label={`${review.rating} out of 5 stars`}
                    >
                      {Array.from({ length: 5 }, (_, index) => (
                        <Star
                          key={index}
                          size={13}
                          fill={index < review.rating ? "currentColor" : "none"}
                        />
                      ))}
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-xs leading-6 text-[#52645A]">
                      {review.text}
                    </p>
                    {review.status === "pending" && (
                      <p className="mt-2 text-[10px] text-[#9A842F]">
                        This review is awaiting moderation and is not yet
                        public.
                      </p>
                    )}
                  </article>
                ))}
              </div>
            ) : (
              <div className="mt-4 flex min-h-32 flex-col items-center justify-center rounded-2xl border border-dashed border-[#DCE5D9] bg-[#FAFBF7] px-5 text-center">
                <MessageSquareText size={24} className="text-[#78927A]" />
                <h3 className="mt-3 text-sm font-extrabold text-[#294635]">
                  Your first customer review is on its way
                </h3>
                <p className="mt-1 max-w-sm text-xs leading-5 text-[#87938A]">
                  When customers leave feedback on your published products, you
                  will see it here.
                </p>
              </div>
            )}
          </article>
        </section>

        <section
          id="products"
          className="scroll-mt-32 mt-7 rounded-[24px] border border-[#E5EAE2] bg-white p-5 sm:p-7"
          data-reveal
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-[10px] font-black uppercase tracking-[.17em] text-[#9A842F]">
                YOUR CATALOGUE
              </span>
              <h2 className="mt-1 font-serif text-2xl text-[#20372D]">
                Products
              </h2>
              <p className="mt-1 text-xs leading-5 text-[#87938A]">
                Your product listings, availability and photos will be managed
                here.
              </p>
            </div>
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EDF3EA] text-[#376347]">
              <Package size={20} />
            </span>
          </div>
          <div className="mt-5">
            {productsLoading ? (
              <div className="flex min-h-40 items-center justify-center gap-2 rounded-2xl bg-[#FAFBF7] text-xs font-semibold text-[#718477]">
                <LoaderCircle className={styles.spin} size={17} /> Loading your
                catalogue…
              </div>
            ) : productsError ? (
              <div className="rounded-2xl border border-[#F0D8D0] bg-[#FFF8F5] p-5 text-center">
                <p className="text-xs text-[#A65A48]">{productsError}</p>
                <button
                  type="button"
                  className="mt-3 text-xs font-extrabold text-[#376347]"
                  onClick={() => loadApplication(true)}
                >
                  Refresh workspace
                </button>
              </div>
            ) : products.length ? (
              <>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs font-semibold text-[#7C8B80]">
                    {products.length}{" "}
                    {products.length === 1 ? "product" : "products"} in your
                    catalogue
                  </p>
                  <button
                    type="button"
                    onClick={handleAddProduct}
                    className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[#214B35] px-4 text-[11px] font-extrabold text-white transition hover:-translate-y-0.5 hover:bg-[#173B2A]"
                  >
                    <Plus size={15} /> Add product
                  </button>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {products.slice(0, 6).map((product) => (
                    <article
                      key={product._id}
                      className="group overflow-hidden rounded-2xl border border-[#E5EAE2] bg-[#FCFDF9] transition duration-300 hover:-translate-y-1 hover:shadow-[0_16px_35px_rgba(24,59,42,.08)]"
                    >
                      <div className="relative aspect-square overflow-hidden bg-[#F4F5EF]">
                        {product.images?.[product.coverImage] ? (
                          <OptimizedImage
                            src={product.images[product.coverImage].url}
                            alt={
                              product.images[product.coverImage].alt ||
                              product.name
                            }
                            fill
                            sizes="(max-width:640px) 90vw, 360px"
                            className="object-contain p-3 sm:p-4 transition duration-500"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-[#78927A]">
                            <Package size={25} />
                          </div>
                        )}
                        <span className="absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1 text-[9px] font-black uppercase tracking-wide text-[#42634A]">
                          {String(product.status || "draft").replaceAll(
                            "_",
                            " ",
                          )}
                        </span>
                      </div>
                      <div className="p-3 sm:p-4">
                        <p className="text-[9px] font-black uppercase tracking-[.13em] text-[#A1843D]">
                          {product.category}
                        </p>
                        <h3 className="mt-1 line-clamp-2 text-[13px] leading-5 font-extrabold text-[#294635] sm:text-sm">
                          {product.name}
                        </h3>
                        <div className="mt-3 flex items-center justify-between gap-2">
                          <strong className="text-[13px] text-[#20372D] sm:text-sm">
                            ₦
                            {Number(
                              product.discountPrice ?? product.price,
                            ).toLocaleString("en-NG")}
                          </strong>
                          <span className="text-[10px] font-semibold text-[#849087]">
                            {product.images?.length || 0} photos
                          </span>
                        </div>
                        <Link
                          href={`/marketplace/seller/products/${product._id}/edit`}
                          className="mt-3 inline-flex items-center gap-1.5 text-[10px] font-extrabold text-[#376347] transition hover:text-[#A27A35]"
                        >
                          <Pencil size={13} /> Edit listing
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>
                {products.length > 6 && (
                  <p className="mt-4 text-center text-[11px] text-[#829087]">
                    Showing 6 of {products.length} products. Full catalogue
                    management is coming next.
                  </p>
                )}
              </>
            ) : (
              <div className="flex flex-col items-center rounded-2xl border border-dashed border-[#DCE5D9] bg-[#FAFBF7] px-5 py-9 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EDF3EA] text-[#52785A]">
                  <ImagePlus size={23} />
                </span>
                <h3 className="mt-3 font-serif text-xl text-[#294635]">
                  Your first product deserves a beautiful debut.
                </h3>
                <p className="mt-1 max-w-md text-xs leading-5 text-[#87938A]">
                  Add clear photos, thoughtful details and accurate pricing.
                  Your listing will be reviewed before it appears in
                  Marketplace.
                </p>
                <button
                  type="button"
                  onClick={handleAddProduct}
                  className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-[#214B35] px-5 text-xs font-extrabold text-white transition hover:-translate-y-0.5 hover:bg-[#173B2A]"
                >
                  <Plus size={16} /> Add your first product{" "}
                  <ArrowRight size={15} />
                </button>
              </div>
            )}
          </div>
        </section>

        <section
          id="shop"
          className="scroll-mt-32 mt-7 grid gap-5 lg:grid-cols-[1fr_.8fr]"
        >
          <article
            className="rounded-[24px] border border-[#E5EAE2] bg-white p-5 sm:p-7"
            data-reveal
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-black uppercase tracking-[.17em] text-[#9A842F]">
                  YOUR BUSINESS
                </span>
                <h2 className="mt-1 font-serif text-2xl text-[#20372D]">
                  Business details
                </h2>
              </div>
              <Building2 className="text-[#6C8A70]" size={21} />
            </div>
            <dl className="mt-5 grid gap-4 sm:grid-cols-2">
              {[
                [
                  "Business name",
                  sellerStore?.name || application.businessName,
                ],
                ["Category", sellerStore?.category || application.category],
                [
                  "Shop location",
                  [
                    sellerStore?.address || application.address,
                    sellerStore?.city || application.city,
                    sellerStore?.lga,
                  ]
                    .filter(Boolean)
                    .join(", "),
                ],
                ["Business email", application.contactEmail || "Not provided"],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="min-w-0 border-b border-[#EEF1EB] pb-3"
                >
                  <dt className="text-[10px] font-bold uppercase tracking-wide text-[#95A096]">
                    {label}
                  </dt>
                  <dd className="mt-1 break-words text-sm font-semibold leading-6 text-[#304B39]">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="flex min-w-0 flex-1 items-start gap-2 text-[11px] leading-5 text-[#819086]">
                <ShieldCheck size={15} className="mt-0.5 shrink-0" /> Your
                administrative contact details remain private and are not
                displayed publicly.
              </p>
              <Link
                href="/marketplace/seller/store-profile"
                className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-full border border-[#D8E5D4] bg-[#F4F8F0] px-4 text-[11px] font-extrabold text-[#315B43] transition hover:bg-[#EAF2E6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A88722] focus-visible:ring-offset-2"
              >
                Edit public shop <ArrowUpRight size={14} />
              </Link>
            </div>
          </article>
          <article
            id="subscription"
            className="scroll-mt-32 rounded-[24px] border border-[#E5EAE2] bg-white p-5 sm:p-7"
            data-reveal
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-black uppercase tracking-[.17em] text-[#9A842F]">
                  SELLER MEMBERSHIP
                </span>
                <h2 className="mt-1 font-serif text-2xl text-[#20372D]">
                  Subscription
                </h2>
              </div>
              <Sparkles className="text-[#B08C27]" size={21} />
            </div>
            <div className="mt-5 rounded-2xl bg-[#F8F8F1] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong className="text-sm text-[#294635]">
                  {application.subscriptionPlan?.name || "No package selected"}
                </strong>
                <span
                  className={`rounded-full px-3 py-1 text-[10px] font-black uppercase ${subscriptionActive ? "bg-[#E2F3E6] text-[#2D7544]" : "bg-[#F7EED5] text-[#8A6B1E]"}`}
                >
                  {subscriptionLabel}
                </span>
              </div>
              <p className="mt-2 text-2xl font-black tracking-tight text-[#20372D]">
                {application.subscriptionPlan?.amount
                  ? `₦${Number(application.subscriptionPlan.amount).toLocaleString("en-NG")}`
                  : "—"}
              </p>
              <div className="mt-4 border-t border-[#E8E9DD] pt-4">
                <h3 className="text-[10px] font-black uppercase tracking-[.14em] text-[#9A842F]">
                  Your package allowances
                </h3>
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {[
                    [
                      "Product listings",
                      "productListingLimit",
                      "productListingsEnabled",
                    ],
                    [
                      "Images per product",
                      "imagesPerProduct",
                      "imagesPerProductEnabled",
                    ],
                    ["Store images", "storeImages", "storeImagesEnabled"],
                    [
                      "Total Marketplace images",
                      "totalMarketplaceImages",
                      "totalMarketplaceImagesEnabled",
                    ],
                  ].map(([label, valueKey, enabledKey]) => {
                    const plan = application.subscriptionPlan || {};
                    const enabled = plan[enabledKey] !== false;
                    const fallback =
                      valueKey === "productListingLimit"
                        ? 50
                        : valueKey === "imagesPerProduct"
                          ? 5
                          : valueKey === "totalMarketplaceImages"
                            ? 100
                            : 1;
                    return (
                      <div
                        key={valueKey}
                        className="rounded-xl bg-white p-3 ring-1 ring-[#E8E9DD]"
                      >
                        <span className="block text-[10px] leading-4 text-[#87938A]">
                          {label}
                        </span>
                        <strong className="mt-1 block text-sm text-[#20372D]">
                          {enabled
                            ? (plan[valueKey] ?? fallback)
                            : "Not included"}
                        </strong>
                      </div>
                    );
                  })}
                </div>
                {(application.subscriptionPlan?.freeHomepageAdvertEnabled ||
                  application.subscriptionPlan?.freeStoreAdvertEnabled) && (
                  <p className="mt-3 text-[11px] leading-5 text-[#65766A]">
                    Included advertising:{" "}
                    {[
                      application.subscriptionPlan?.freeHomepageAdvertEnabled
                        ? `Homepage advert (${application.subscriptionPlan.freeHomepageAdvertHours || 0} hours)`
                        : "",
                      application.subscriptionPlan?.freeStoreAdvertEnabled
                        ? `Store advert (${application.subscriptionPlan.freeStoreAdvertHours || 0} hours)`
                        : "",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                )}
              </div>
              <div className="mt-3 grid gap-3 border-t border-[#E8E9DD] pt-3 text-xs sm:grid-cols-2">
                <div>
                  <span className="block text-[#8A968D]">Expires</span>
                  <strong className="mt-1 block text-[#304B39]">
                    {formatDate(application.subscriptionExpiresAt)}
                  </strong>
                </div>
                <div>
                  <span className="block text-[#8A968D]">Payment</span>
                  <strong className="mt-1 block capitalize text-[#304B39]">
                    {String(
                      application.paymentStatus || "awaiting payment",
                    ).replaceAll("_", " ")}
                  </strong>
                </div>
              </div>
            </div>
            {!subscriptionActive ? (
              <p className="mt-3 text-xs leading-5 text-[#87938A]">
                {subscriptionPaused
                  ? "Your remaining paid subscription time is safely paused during the review. It will resume when Kaduna Explorer restores your seller access."
                  : subscriptionAwaitingPayment
                    ? "Your business is approved. Your shop will become publicly visible as soon as Kaduna Explorer administration confirms your payment and activates your subscription. No renewal is due yet."
                    : subscriptionExpired
                      ? "Your seller subscription has expired. Contact Kaduna Explorer administration to arrange renewal and restore your shop visibility."
                      : subscriptionDeactivated
                        ? "Your seller subscription is currently inactive. Please contact Kaduna Explorer administration for assistance."
                        : "Your public seller badge and shop visibility require an approved business and a confirmed active subscription. Contact Kaduna Explorer administration for subscription setup."}
              </p>
            ) : (
              <p className="mt-3 text-xs leading-5 text-[#87938A]">
                Your seller subscription is active. Your verified seller badge
                is displayed while this subscription remains valid.
              </p>
            )}
            {subscriptionActive && application.isStoreVisible === false && (
              <p className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs leading-5 text-slate-600">
                Your store is currently hidden from Marketplace customers by the
                administration team. You can still use your seller dashboard,
                and your subscription countdown continues normally.
              </p>
            )}
          </article>
        </section>
        <section
          className={`${styles.supportCard} mt-7 rounded-2xl border p-5 shadow-sm sm:p-6`}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className={styles.supportIcon}>
                <MessageCircle size={19} />
              </span>
              <div>
                <h2 className={styles.supportTitle}>
                  Need help with your seller account?
                </h2>
                <p className={styles.supportText}>
                  Contact the official Kaduna Explorer administration support
                  channel for application, subscription, storefront or listing
                  assistance. This is seller-to-administration support only, not
                  a buyer contact feature.
                </p>
              </div>
            </div>
            <a
              href="https://wa.me/2348134923314?text=Hello%20Kaduna%20Explorer%20Seller%20Support.%20I%20need%20assistance%20with%20my%20seller%20account."
              target="_blank"
              rel="noopener noreferrer"
              className={styles.supportLink}
            >
              Contact seller support <ExternalLink size={13} />
            </a>
          </div>
        </section>
      </div>
    </main>
  );
}
