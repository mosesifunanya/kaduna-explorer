"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Building2,
  CheckCircle2,
  CircleAlert,
  LoaderCircle,
  MapPin,
  Phone,
  Send,
  ShieldCheck,
  Store,
  ImagePlus,
  X,
} from "lucide-react";
import { apiRequest } from "@/lib/api";
import { uploadImagesDirectly } from "@/lib/cloudinaryUploads";
import { notify } from "@/lib/notify";
import { useAuth } from "@/components/AuthProvider";
import MarketplaceRevealController from "@/components/marketplace/MarketplaceRevealController";
import MarketplaceSellerLocationPicker from "@/components/marketplace/MarketplaceSellerLocationPicker";
import MarketplaceAddressAutocomplete from "@/components/marketplace/MarketplaceAddressAutocomplete";
import styles from "./seller-apply.module.css";

const KADUNA_LGAS = [
  "Birnin Gwari",
  "Chikun",
  "Giwa",
  "Igabi",
  "Ikara",
  "Jaba",
  "Jema'a",
  "Kachia",
  "Kaduna North",
  "Kaduna South",
  "Kagarko",
  "Kaura",
  "Kauru",
  "Kubau",
  "Kudan",
  "Lere",
  "Makarfi",
  "Sabon Gari",
  "Sanga",
  "Soba",
  "Zangon Kataf",
  "Zaria",
  "Kajuru",
];

const initialForm = {
  businessName: "",
  businessDescription: "",
  category: "",
  contactPhone: "",
  contactEmail: "",
  city: "",
  lga: "",
  cacRegistrationNumber: "",
  address: "",
  applicationNote: "",
};

const MAX_ORIGINAL_IMAGE_SIZE_MB = 50;

const TIPTAP_DESCRIPTION_PREFIX = "tiptap:v1:";

function renderTiptapDescription(source) {
  let doc;
  try {
    doc = JSON.parse(String(source).slice(TIPTAP_DESCRIPTION_PREFIX.length));
  } catch {
    return null;
  }
  const renderMarks = (content, marks = [], key = "mark") => {
    let node = content;
    for (const [index, mark] of (marks || []).entries()) {
      const markKey = `${key}-${index}`;
      if (mark.type === "bold") node = <strong key={markKey}>{node}</strong>;
      else if (mark.type === "italic") node = <em key={markKey}>{node}</em>;
      else if (mark.type === "underline") node = <u key={markKey}>{node}</u>;
      else if (mark.type === "strike") node = <s key={markKey}>{node}</s>;
      else if (mark.type === "link") {
        const href = String(mark.attrs?.href || "");
        const safeHref = /^(https?:|mailto:|tel:)/i.test(href) ? href : "#";
        node = (
          <a
            key={markKey}
            href={safeHref}
            rel="noreferrer"
            target="_blank"
            className="underline"
          >
            {node}
          </a>
        );
      } else if (mark.type === "textStyle" && mark.attrs?.color)
        node = (
          <span key={markKey} style={{ color: mark.attrs.color }}>
            {node}
          </span>
        );
      else if (mark.type === "highlight")
        node = (
          <mark
            key={markKey}
            style={{
              backgroundColor: mark.attrs?.color || "#ffff00",
              borderRadius: 2,
              padding: "0 2px",
            }}
          >
            {node}
          </mark>
        );
    }
    return node;
  };
  const renderNode = (node, key) => {
    if (!node) return null;
    if (node.type === "text")
      return renderMarks(node.text || "", node.marks, key);
    const children = (node.content || []).map((child, index) =>
      renderNode(child, `${key}-${index}`),
    );
    switch (node.type) {
      case "doc":
        return (
          <div key={key} className="space-y-2 break-words text-left">
            {children}
          </div>
        );
      case "paragraph":
        return (
          <p
            key={key}
            style={{ textAlign: node.attrs?.textAlign || "left" }}
            className="whitespace-pre-wrap"
          >
            {children}
          </p>
        );
      case "bulletList":
        return (
          <ul key={key} className="my-1.5 list-disc space-y-1 pl-5">
            {children}
          </ul>
        );
      case "orderedList":
        return (
          <ol key={key} className="my-1.5 list-decimal space-y-1 pl-5">
            {children}
          </ol>
        );
      case "listItem":
        return (
          <li key={key} className="pl-0.5">
            {children}
          </li>
        );
      case "hardBreak":
        return <br key={key} />;
      case "blockquote":
        return (
          <blockquote key={key} className="border-l-2 border-slate-300 pl-3">
            {children}
          </blockquote>
        );
      default:
        return <span key={key}>{children}</span>;
    }
  };
  return renderNode(doc, "tiptap-description");
}

const renderInlineDescription = (text, keyPrefix = "inline") => {
  const pattern =
    /(\[\[(?:color|mark)=#[0-9a-fA-F]{6}\]\][\s\S]*?\[\[\/(?:color|mark)\]\]|\*\*[\s\S]+?\*\*|~~[\s\S]+?~~|__[\s\S]+?__|\*[^*\n]+\*)/g;
  const tokens = String(text ?? "")
    .split(pattern)
    .filter(Boolean);

  return tokens.map((token, index) => {
    const key = `${keyPrefix}-${index}`;
    const styled = token.match(
      /^\[\[(color|mark)=(#[0-9a-fA-F]{6})\]\]([\s\S]*?)\[\[\/\1\]\]$/,
    );
    if (styled) {
      return (
        <span
          key={key}
          style={
            styled[1] === "color"
              ? { color: styled[2] }
              : {
                  backgroundColor: styled[2],
                  borderRadius: "2px",
                  padding: "0 2px",
                  boxDecorationBreak: "clone",
                  WebkitBoxDecorationBreak: "clone",
                }
          }
        >
          {renderInlineDescription(styled[3], key)}
        </span>
      );
    }
    if (token.startsWith("**") && token.endsWith("**")) {
      return (
        <strong key={key}>
          {renderInlineDescription(token.slice(2, -2), key)}
        </strong>
      );
    }
    if (token.startsWith("~~") && token.endsWith("~~")) {
      return (
        <s key={key}>{renderInlineDescription(token.slice(2, -2), key)}</s>
      );
    }
    if (token.startsWith("__") && token.endsWith("__")) {
      return (
        <u key={key}>{renderInlineDescription(token.slice(2, -2), key)}</u>
      );
    }
    if (token.startsWith("*") && token.endsWith("*")) {
      return (
        <em key={key}>{renderInlineDescription(token.slice(1, -1), key)}</em>
      );
    }
    return token;
  });
};

const renderPackageDescription = (source = "") => {
  if (String(source).startsWith(TIPTAP_DESCRIPTION_PREFIX)) {
    const structured = renderTiptapDescription(source);
    if (structured) return structured;
  }
  const lines = String(source).replace(/\r\n?/g, "\n").split("\n");
  const blocks = [];
  let paragraph = [];
  let list = null;

  const flushParagraph = () => {
    if (!paragraph.length) return;
    blocks.push(
      <p key={`p-${blocks.length}`} className="my-1.5 whitespace-pre-wrap">
        {renderInlineDescription(paragraph.join(" "), `p-${blocks.length}`)}
      </p>,
    );
    paragraph = [];
  };

  const flushList = () => {
    if (!list) return;
    const renderItems = (items, ordered, key) => {
      const Tag = ordered ? "ol" : "ul";
      return (
        <Tag
          key={key}
          className={`${ordered ? "list-decimal" : "list-disc"} my-1.5 space-y-1 pl-5`}
        >
          {items.map((item, index) => (
            <li key={`${key}-${index}`} className="pl-0.5">
              {renderInlineDescription(item.text, `${key}-${index}`)}
              {item.children?.length
                ? renderItems(
                    item.children,
                    item.children[0]?.ordered ?? false,
                    `${key}-${index}-nested`,
                  )
                : null}
            </li>
          ))}
        </Tag>
      );
    };
    blocks.push(renderItems(list.items, list.ordered, `list-${blocks.length}`));
    list = null;
  };

  for (const rawLine of lines) {
    const line = rawLine.replace(/\s+$/, "");
    if (!line.trim()) {
      flushParagraph();
      flushList();
      continue;
    }

    const match = line.match(/^(\s*)(?:([-*•])|(\d+)[.)])\s+(.+)$/);
    if (match) {
      flushParagraph();
      const indent = match[1].replace(/\t/g, "  ").length;
      const ordered = Boolean(match[3]);
      const item = { text: match[4], indent, ordered, children: [] };

      if (!list) {
        list = { items: [], ordered };
        list.items.push(item);
      } else {
        let current = list.items[list.items.length - 1];
        let currentIndent = current.indent;
        while (indent < currentIndent && current.parent) {
          current = current.parent;
          currentIndent = current.indent;
        }
        if (indent > currentIndent) {
          item.parent = current;
          current.children.push(item);
        } else {
          list.items.push(item);
        }
      }
      continue;
    }

    flushList();
    paragraph.push(line.trim());
  }

  flushParagraph();
  flushList();

  if (!blocks.length && String(source).trim()) {
    return (
      <p className="whitespace-pre-wrap">
        {renderInlineDescription(String(source), "fallback")}
      </p>
    );
  }
  return (
    <div className="space-y-1.5 break-words text-left [&_ul]:marker:text-[#28563C] [&_ol]:marker:text-[#28563C]">
      {blocks}
    </div>
  );
};

export default function MarketplaceSellerApplicationPage() {
  const router = useRouter();
  const { user, authStatus } = useAuth();
  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [existing, setExisting] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [businessLocation, setBusinessLocation] = useState(null);
  const [addressSearchEnabled, setAddressSearchEnabled] = useState(false);
  const [verificationPhotos, setVerificationPhotos] = useState([]);
  const [activeCategories, setActiveCategories] = useState([]);
  const [subscriptionPlans, setSubscriptionPlans] = useState([]);
  const [subscriptionPlanId, setSubscriptionPlanId] = useState("");
  const selectedPlan = subscriptionPlans.find(
    (plan) => String(plan._id) === String(subscriptionPlanId),
  );
  const [sellerAgreementAccepted, setSellerAgreementAccepted] = useState(false);
  const [correctionNoticeOpen, setCorrectionNoticeOpen] = useState(false);

  const loadApplication = useCallback(async () => {
    try {
      const [response, plansResponse] = await Promise.all([
        apiRequest("marketplace-sellers/me"),
        apiRequest("marketplace-sellers/subscription-plans"),
      ]);
      const categoryResponse = await apiRequest("marketplace-mood-categories");
      const categoryItems = (categoryResponse?.data?.categories || [])
        .filter((item) => item.isActive !== false)
        .map((item) => item.name)
        .filter(Boolean);
      setActiveCategories(categoryItems);
      const plans = plansResponse?.data?.plans || [];
      setSubscriptionPlans(plans);
      const application = response?.data?.application || null;
      if (application?.subscriptionPlan?.planId) {
        setSubscriptionPlanId(String(application.subscriptionPlan.planId));
      } else if (plans.length) {
        setSubscriptionPlanId(String(plans[0]._id));
      }
      setExisting(application);
      if (
        application?.status === "pending" &&
        application?.reapplicationRequested
      ) {
        setCorrectionNoticeOpen(true);
        setSellerAgreementAccepted(true);
      }
      if (application) {
        setForm({
          businessName: application.businessName || "",
          businessDescription: application.businessDescription || "",
          category: categoryItems.includes(application.category)
            ? application.category
            : "",
          contactPhone: application.contactPhone || "",
          contactEmail: application.contactEmail || "",
          city: application.city || "",
          lga: application.lga || "",
          cacRegistrationNumber: application.cacRegistrationNumber || "",
          address: application.address || "",
          applicationNote: application.applicationNote || "",
        });
        const coordinates = application.location?.coordinates;
        if (Array.isArray(coordinates) && coordinates.length === 2) {
          setBusinessLocation({
            longitude: Number(coordinates[0]),
            latitude: Number(coordinates[1]),
          });
        }
      }
    } catch (requestError) {
      setError(
        requestError.message || "We couldn't load your application details.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authStatus === "unauthenticated") {
      router.replace(
        `/login?returnTo=${encodeURIComponent("/marketplace/seller/apply")}`,
      );
      return;
    }
    if (authStatus === "authenticated") loadApplication();
  }, [authStatus, loadApplication, router]);

  const updateField = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    if (name === "address") {
      setBusinessLocation(null);
      setAddressSearchEnabled(true);
    }
    setError("");
    setSuccess("");
  };

  const normalizeLgaName = (value) =>
    String(value || "")
      .toLowerCase()
      .replace(/[’`]/g, "'")
      .replace(/\b(local government area|lga)\b/g, "")
      .replace(/[^a-z0-9']/g, "")
      .trim();

  const matchKadunaLga = (value) => {
    const candidate = normalizeLgaName(value);
    return KADUNA_LGAS.find((lga) => normalizeLgaName(lga) === candidate) || "";
  };

  // Reverse geocoding can return several administrative-area candidates.
  // Check every candidate instead of trusting Google's first component.
  const matchKadunaLgaFromPlace = (place) => {
    const candidates = [
      place?.lga,
      ...(Array.isArray(place?.lgaCandidates) ? place.lgaCandidates : []),
    ];

    for (const candidate of candidates) {
      const matched = matchKadunaLga(candidate);
      if (matched) return matched;
    }

    return "";
  };

  const handleAddressSelect = (place) => {
    const latitude = Number(place?.latitude ?? place?.location?.latitude);
    const longitude = Number(place?.longitude ?? place?.location?.longitude);

    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < 9.0 ||
      latitude > 11.5 ||
      longitude < 7.0 ||
      longitude > 9.5
    ) {
      setError(
        "We found the address, but Google did not return a valid location within Kaduna State. Please choose another address or pin your shop manually.",
      );
      return;
    }

    setAddressSearchEnabled(false);
    const matchedLga = matchKadunaLgaFromPlace(place);
    setForm((current) => ({
      ...current,
      address: place.address || current.address,
      ...(place.city ? { city: place.city } : {}),
      ...(matchedLga ? { lga: matchedLga } : {}),
    }));
    setBusinessLocation({ latitude, longitude });
    setError("");
    setSuccess("");
  };

  const handleGpsAddress = (place) => {
    if (!place) {
      return;
    }
    const matchedLga = matchKadunaLgaFromPlace(place);

    setAddressSearchEnabled(false);
    setForm((current) => ({
      ...current,
      ...(place.address ? { address: place.address } : {}),
      ...(place.city ? { city: place.city } : {}),
      ...(matchedLga ? { lga: matchedLga } : {}),
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");
    const reportError = (message) => {
      setSubmitting(false);
      setError(message);
      notify.error("Please check your application", message);
    };
    if (submitting) return;
    setSubmitting(true);

    if (!sellerAgreementAccepted) {
      reportError(
        "Please read and accept the Seller Agreement before submitting your application.",
      );
      return;
    }

    if (form.businessDescription.trim().length < 20) {
      reportError("Please describe your business in at least 20 characters.");
      return;
    }

    if (!form.lga) {
      reportError("Please select your Local Government Area.");
      return;
    }
    if (!verificationPhotos.length && !existing?.verificationPhotoCount) {
      reportError(
        "Please upload at least 1 photo of your physical shop for verification.",
      );
      return;
    }
    let submissionLocation = businessLocation;
    if (!submissionLocation && form.address.trim()) {
      try {
        // Resolve a typed address at submission as a final safeguard. This also
        // handles users who enter an address and immediately press Submit.
        const suggestionsResponse = await apiRequest(
          `marketplace-sellers/address-suggestions?input=${encodeURIComponent(form.address.trim())}`,
        );
        const firstSuggestion = suggestionsResponse?.data?.suggestions?.[0];
        if (firstSuggestion?.placeId) {
          const detailsResponse = await apiRequest(
            `marketplace-sellers/address-details/${encodeURIComponent(firstSuggestion.placeId)}`,
          );
          const place = detailsResponse?.data?.place;
          const latitude = Number(place?.latitude ?? place?.location?.latitude);
          const longitude = Number(
            place?.longitude ?? place?.location?.longitude,
          );
          if (
            place &&
            Number.isFinite(latitude) &&
            Number.isFinite(longitude) &&
            latitude >= 9.0 &&
            latitude <= 11.5 &&
            longitude >= 7.0 &&
            longitude <= 9.5
          ) {
            submissionLocation = { latitude, longitude };
            setBusinessLocation(submissionLocation);
            setAddressSearchEnabled(false);
            setForm((current) => ({
              ...current,
              address: place.address || current.address,
              ...(place.city ? { city: place.city } : {}),
              ...(matchKadunaLgaFromPlace(place)
                ? { lga: matchKadunaLgaFromPlace(place) }
                : {}),
            }));
          }
        }
      } catch (locationError) {
        reportError(
          locationError.message ||
            "We couldn't locate this address automatically. Please select an address suggestion or pin the map manually.",
        );
        return;
      }
    }
    if (!submissionLocation) {
      reportError(
        "We couldn't place a map pin for this address. Please choose a matching address suggestion or adjust the pin on the map.",
      );
      return;
    }
    if (
      !subscriptionPlanId &&
      !(existing?.status === "pending" && existing?.reapplicationRequested)
    ) {
      reportError("Please select a seller subscription package.");
      return;
    }

    let verificationAssets = [];
    try {
      verificationAssets = verificationPhotos.length
        ? await uploadImagesDirectly(verificationPhotos, {
            folder: "kaduna-explorer/marketplace/seller-verification",
            uploadType: "authenticated",
            concurrency: 2,
          })
        : [];
      const payload = {
        ...form,
        subscriptionAccepted: sellerAgreementAccepted,
        subscriptionPlanId,
        state: "Kaduna",
        location: {
          type: "Point",
          coordinates: [
            submissionLocation.longitude,
            submissionLocation.latitude,
          ],
        },
        verificationPhotos: verificationAssets,
      };
      const response = await apiRequest("marketplace-sellers/apply", {
        method: "POST",
        body: payload,
      });
      const application = response?.data?.application || null;
      setExisting(application);
      const successMessage =
        response?.message ||
        "Your seller application has been submitted for review.";
      setSuccess(successMessage);
      notify.success("Application submitted", successMessage);
      if (application) {
        setForm((current) => ({
          ...current,
          businessName: application.businessName || current.businessName,
        }));
      }
    } catch (requestError) {
      if (verificationAssets.length) {
        await apiRequest("uploads/cleanup-verification", {
          method: "POST",
          body: { assets: verificationAssets },
        }).catch(() => {});
      }
      const message =
        requestError.message ||
        "We couldn't submit your application. Please try again.";
      setError(message);
      notify.error("Application could not be submitted", message);
    } finally {
      setSubmitting(false);
    }
  };

  if (authStatus === "checking" || loading) {
    return (
      <main className={styles.page}>
        <div className={styles.loading}>
          <LoaderCircle className={styles.spin} size={25} /> Loading your
          application…
        </div>
      </main>
    );
  }

  const isCorrectionResubmission =
    (existing?.status === "pending" &&
      existing?.reapplicationRequested === true) ||
    (existing?.status === "rejected" &&
      existing?.subscriptionStatus === "paused" &&
      existing?.subscriptionPausedReason === "corrections");

  if (
    (existing?.status === "pending" && !isCorrectionResubmission) ||
    existing?.status === "approved" ||
    existing?.status === "suspended"
  ) {
    const approved = existing.status === "approved";
    const suspended = existing.status === "suspended";
    return (
      <main className={styles.page}>
        <MarketplaceRevealController />
        <section className={styles.resultCard} data-marketplace-reveal-root>
          <span className={styles.resultIcon}>
            {approved ? (
              <BadgeCheck size={27} />
            ) : suspended ? (
              <CircleAlert size={27} />
            ) : (
              <CheckCircle2 size={27} />
            )}
          </span>
          <span className={styles.eyebrow}>SELLER APPLICATION</span>
          <h1>
            {approved
              ? "Your shop is approved."
              : suspended
                ? "Your seller account is paused."
                : "Your application is under review."}
          </h1>
          <p>
            {approved
              ? "Your Kaduna business has been approved. Visit your seller workspace to manage your shop."
              : suspended
                ? "Your seller account is currently suspended. Please contact Kaduna Explorer support for assistance."
                : "Thanks for applying. Our team is reviewing your business details. We'll make your seller tools available once your shop is approved."}
          </p>
          <div className={styles.resultActions}>
            <Link
              className={styles.primaryButton}
              href={approved ? "/marketplace/seller" : "/marketplace"}
            >
              {approved ? "Open seller workspace" : "Back to Marketplace"}{" "}
              <ArrowRight size={16} />
            </Link>
            {approved && (
              <Link className={styles.secondaryButton} href="/marketplace">
                Explore Marketplace
              </Link>
            )}
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className={styles.page}>
      <MarketplaceRevealController />
      {isCorrectionResubmission && correctionNoticeOpen && (
        <div className={styles.correctionOverlay} role="presentation">
          <section
            className={styles.correctionDialog}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="correction-dialog-title"
          >
            <span className={styles.correctionDialogIcon}>
              <CircleAlert size={25} />
            </span>
            <span className={styles.eyebrow}>
              ACTION REQUIRED · SELLER APPLICATION
            </span>
            <h2 id="correction-dialog-title">
              Your application needs your attention
            </h2>
            <p>
              {existing?.adminNote ||
                "Our review team has requested a few changes. Please check your business details and update the information before resubmitting."}
            </p>
            <div className={styles.correctionDialogActions}>
              <button
                type="button"
                className={styles.primaryButton}
                onClick={() => {
                  setCorrectionNoticeOpen(false);
                  document
                    .getElementById("seller-application-form")
                    ?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
              >
                Review and fix now <ArrowRight size={16} />
              </button>
              <button
                type="button"
                className={styles.secondaryButton}
                onClick={() => setCorrectionNoticeOpen(false)}
              >
                I’ll do this later
              </button>
            </div>
          </section>
        </div>
      )}
      <div className={styles.shell} data-marketplace-reveal-root>
        <Link href="/marketplace" className={styles.backLink}>
          <ArrowLeft size={15} /> Back to Marketplace
        </Link>
        {isCorrectionResubmission && (
          <div className={styles.correctionBanner} role="alert">
            <CircleAlert size={19} />
            <div>
              <strong>Corrections requested by Kaduna Explorer</strong>
              <p>
                {existing?.adminNote ||
                  "Please review your business information, make the necessary changes and resubmit."}
              </p>
            </div>
          </div>
        )}
        <header className={styles.hero} data-reveal>
          <div className={styles.heroIcon}>
            <Store size={24} />
          </div>
          <span className={styles.eyebrow}>MADE FOR KADUNA BUSINESSES</span>
          <h1>
            {isCorrectionResubmission ? (
              <>
                Let’s update your <span>shop details.</span>
              </>
            ) : (
              <>
                Bring your shop to <span>Kaduna Explorer.</span>
              </>
            )}
          </h1>
          <p>
            {isCorrectionResubmission
              ? "Make the changes requested by our review team. Your existing subscription and payment history will be preserved."
              : "Tell us about your business. Once approved, you can showcase your products to people discovering local shops across Kaduna State."}
          </p>
          <div className={styles.trustLine}>
            <ShieldCheck size={15} /> Seller applications are reviewed before
            shops go live.
          </div>
        </header>

        <form
          id="seller-application-form"
          className={styles.formCard}
          onSubmit={handleSubmit}
          data-reveal
        >
          <div className={styles.formHeading}>
            <div>
              <span className={styles.eyebrow}>SELLER APPLICATION</span>
              <h2>
                {isCorrectionResubmission
                  ? "Update business details"
                  : "Business details"}
              </h2>
              <p>Fields marked with * are required.</p>
            </div>
            <span className={styles.formHeadingIcon}>
              <Building2 size={21} />
            </span>
          </div>

          {error && (
            <div className={styles.alertError} role="alert">
              <CircleAlert size={17} /> {error}
            </div>
          )}
          {success && (
            <div className={styles.alertSuccess} role="status">
              <CheckCircle2 size={17} /> {success}
            </div>
          )}

          <div className={styles.formGrid}>
            <label className={styles.field}>
              <span>Business name *</span>
              <input
                name="businessName"
                value={form.businessName}
                onChange={updateField}
                placeholder="e.g. Arewa Fashion House"
                minLength={2}
                maxLength={100}
                required
              />
            </label>
            <label className={styles.field}>
              <span>Business category *</span>
              <select
                name="category"
                value={form.category}
                onChange={updateField}
                required
              >
                <option value="">Choose a category</option>
                {activeCategories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </label>
            <label className={`${styles.field} ${styles.full}`}>
              <span>About your business *</span>
              <textarea
                name="businessDescription"
                value={form.businessDescription}
                onChange={updateField}
                placeholder="What do you sell? Tell customers what makes your business useful to the Kaduna community."
                minLength={20}
                maxLength={1200}
                rows={5}
                required
              />
              <small>
                {form.businessDescription.length}/1200 characters (minimum 20)
              </small>
            </label>
            <label className={styles.field}>
              <span>Business phone number *</span>
              <div className={styles.inputWithIcon}>
                <Phone size={16} />
                <input
                  name="contactPhone"
                  type="tel"
                  value={form.contactPhone}
                  onChange={updateField}
                  placeholder="e.g. 08012345678"
                  maxLength={30}
                  required
                />
              </div>
              <small>
                Your phone number is collected for verification and is not
                displayed publicly.
              </small>
            </label>
            <label className={styles.field}>
              <span>Business email</span>
              <input
                name="contactEmail"
                type="email"
                value={form.contactEmail}
                onChange={updateField}
                placeholder="business@example.com"
                maxLength={254}
              />
            </label>
            <label className={styles.field}>
              <span>City or town in Kaduna *</span>
              <div className={styles.inputWithIcon}>
                <MapPin size={16} />
                <input
                  name="city"
                  value={form.city}
                  onChange={updateField}
                  placeholder="e.g. Kaduna, Zaria, Kafanchan"
                  maxLength={100}
                  required
                />
              </div>
            </label>
            <label className={styles.field}>
              <span>Local Government Area (LGA) *</span>
              <select
                name="lga"
                value={form.lga}
                onChange={updateField}
                required
              >
                <option value="">Select your LGA</option>
                {KADUNA_LGAS.map((lga) => (
                  <option key={lga} value={lga}>
                    {lga}
                  </option>
                ))}
              </select>
              <small>
                Select the Kaduna State LGA where your physical shop is located.
              </small>
            </label>
            <label className={styles.field}>
              <span>
                CAC registration number <em>Optional</em>
              </span>
              <input
                name="cacRegistrationNumber"
                value={form.cacRegistrationNumber}
                onChange={updateField}
                placeholder="e.g. RC 1234567"
                maxLength={60}
              />
              <small>You can apply without CAC registration.</small>
            </label>
            <label className={`${styles.field} ${styles.full}`}>
              <span>Business address *</span>
              <MarketplaceAddressAutocomplete
                value={form.address}
                searchEnabled={addressSearchEnabled}
                onChange={(value) => {
                  setAddressSearchEnabled(true);
                  updateField({ target: { name: "address", value } });
                }}
                onSelect={handleAddressSelect}
              />
            </label>
            <div className={styles.full}>
              <MarketplaceSellerLocationPicker
                value={businessLocation}
                onChange={setBusinessLocation}
                onAddressResolved={handleGpsAddress}
              />
            </div>
            <section
              className={`${styles.full} rounded-2xl border border-[#dfe7dc] bg-[#f8faf6] p-4`}
            >
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#e7f0e6] text-[#28563C]">
                  <ImagePlus size={19} />
                </span>
                <div>
                  <h3 className="text-sm font-extrabold text-[#18352A]">
                    Shop verification photos *
                  </h3>
                  <p className="mt-1 text-xs leading-5 text-slate-600">
                    Upload clear photos showing your physical shop or business
                    premises. These photos are private and visible only to
                    Kaduna Explorer administrators for verification. They will
                    not appear on your public storefront.
                  </p>
                  {existing?.verificationPhotoCount ? (
                    <p className="mt-1 text-xs font-semibold text-[#28563C]">
                      {existing.verificationPhotoCount} verification photo(s)
                      already on your application.
                    </p>
                  ) : null}
                </div>
              </div>
              <input
                className="mt-3 block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-[#204b37] file:px-3 file:py-2 file:text-xs file:font-bold file:text-white"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={(event) => {
                  const selected = Array.from(event.target.files || []);
                  if (selected.length > 2) {
                    const message =
                      "You can upload a maximum of 2 shop verification photos.";
                    setError(message);
                    notify.warning("Shop photo limit", message);
                    event.target.value = "";
                    return;
                  }
                  if (
                    selected.some(
                      (file) =>
                        ![
                          "image/jpeg",
                          "image/png",
                          "image/webp",
                          "image/avif",
                        ].includes(file.type),
                    )
                  ) {
                    setError("Please choose JPG, PNG, WebP or AVIF images.");
                    event.target.value = "";
                    return;
                  }
                  const maxBytes = MAX_ORIGINAL_IMAGE_SIZE_MB * 1024 * 1024;
                  const oversized = selected.find(
                    (file) => file.size > maxBytes,
                  );
                  if (oversized) {
                    const message = `${oversized.name} exceeds the platform maximum of ${MAX_ORIGINAL_IMAGE_SIZE_MB} MB.`;
                    setError(message);
                    notify.warning("Image too large", message);
                    event.target.value = "";
                    return;
                  }
                  setVerificationPhotos(selected);
                  setError("");
                }}
              />
              <p className="mt-1 text-[10px] text-slate-500">
                JPG, PNG, WebP or AVIF. Maximum 2 original shop photos,{" "}
                {MAX_ORIGINAL_IMAGE_SIZE_MB} MB per photo. Photos upload
                directly to secure Cloudinary storage.
              </p>
              {verificationPhotos.length ? (
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-2">
                  {verificationPhotos.map((file, index) => (
                    <div
                      key={`${file.name}-${index}`}
                      className="relative overflow-hidden rounded-lg border border-[#dfe7dc] bg-white p-1"
                    >
                      <img
                        src={URL.createObjectURL(file)}
                        alt={`Shop verification preview ${index + 1}`}
                        className="h-20 w-full rounded-md object-cover"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setVerificationPhotos((current) =>
                            current.filter(
                              (_, itemIndex) => itemIndex !== index,
                            ),
                          )
                        }
                        className="absolute right-2 top-2 grid h-6 w-6 place-items-center rounded-full bg-white/95 text-rose-700 shadow"
                        aria-label="Remove photo"
                      >
                        <X size={13} />
                      </button>
                      <span className="block truncate px-1 py-1 text-[9px] text-slate-500">
                        {file.name}
                      </span>
                    </div>
                  ))}
                </div>
              ) : null}
            </section>
            <label className={`${styles.field} ${styles.full}`}>
              <span>
                Additional note <em>Optional</em>
              </span>
              <textarea
                name="applicationNote"
                value={form.applicationNote}
                onChange={updateField}
                placeholder="Anything else our review team should know?"
                rows={3}
                maxLength={1000}
              />
            </label>
          </div>

          <section
            className={`${styles.full} ${styles.subscriptionSection} mt-6 rounded-2xl border border-[#e8e2d0] bg-[#faf8f0] p-4 sm:p-5`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <span className="text-[10px] font-black uppercase tracking-[.16em] text-[#9A7624]">
                  SELLER SUBSCRIPTION
                </span>
                <h3 className="mt-1 text-lg font-extrabold text-[#18352A]">
                  Choose your seller package
                </h3>
                <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600">
                  See the price and coverage period before applying. Your shop
                  becomes publicly active only after approval and manual payment
                  confirmation by Kaduna Explorer administration.
                </p>
              </div>
              <span className="rounded-full bg-white px-3 py-1.5 text-[10px] font-bold text-[#28563C]">
                Manual payment confirmation
              </span>
            </div>
            {subscriptionPlans.length ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {subscriptionPlans.map((plan) => (
                  <label
                    key={plan._id}
                    className={`${styles.subscriptionPackage} ${subscriptionPlanId === String(plan._id) ? styles.subscriptionPackageSelected : ""} cursor-pointer rounded-xl border p-4 transition ${subscriptionPlanId === String(plan._id) ? "border-[#28563C] bg-white ring-2 ring-[#28563C]/10" : "border-[#e5e1d5] bg-white/60 hover:border-[#9baa9b]"}`}
                  >
                    <input
                      className="sr-only"
                      type="radio"
                      name="subscriptionPlan"
                      value={plan._id}
                      checked={subscriptionPlanId === String(plan._id)}
                      onChange={() => setSubscriptionPlanId(String(plan._id))}
                    />
                    <span className="flex items-start justify-between gap-2">
                      <strong className="text-sm text-[#18352A]">
                        {plan.name}
                      </strong>
                      <span className="text-sm font-black text-[#9A7624]">
                        ₦{Number(plan.amount).toLocaleString("en-NG")}
                      </span>
                    </span>
                    <span className="mt-1 block text-xs text-slate-500">
                      {[
                        Number(plan.durationMonths) > 0
                          ? `${plan.durationMonths} ${Number(plan.durationMonths) === 1 ? "month" : "months"}`
                          : "",
                        Number(plan.durationDays) > 0
                          ? `${plan.durationDays} ${Number(plan.durationDays) === 1 ? "day" : "days"}`
                          : "",
                      ]
                        .filter(Boolean)
                        .join(" + ") ||
                        (plan.durationUnit === "months"
                          ? `${plan.durationValue || 1} month(s)`
                          : `${plan.durationValue || 1} day(s)`)}
                    </span>
                    <span className="mt-3 grid grid-cols-2 gap-2 rounded-lg bg-[#F7F8F4] p-3 text-[11px] text-slate-600">
                      {[
                        [
                          "Product listings",
                          plan.productListingLimit ?? 50,
                          plan.productListingsEnabled !== false,
                        ],
                        [
                          "Images per product",
                          plan.imagesPerProduct ?? 5,
                          plan.imagesPerProductEnabled !== false,
                        ],
                        [
                          "Store images",
                          Math.max(0, Number(plan.storeImages ?? 5)),
                          plan.storeImagesEnabled !== false,
                        ],
                        [
                          "Total Marketplace images",
                          Math.max(
                            1,
                            Number(plan.totalMarketplaceImages ?? 100),
                          ),
                          plan.totalMarketplaceImagesEnabled !== false,
                        ],
                        [
                          "Free homepage advert",
                          plan.freeHomepageAdvertEnabled
                            ? `${plan.freeHomepageAdvertHours || 0} hours`
                            : "",
                          plan.freeHomepageAdvertEnabled === true,
                        ],
                        [
                          "Free store advert",
                          plan.freeStoreAdvertEnabled
                            ? `${plan.freeStoreAdvertHours || 0} hours`
                            : "",
                          plan.freeStoreAdvertEnabled === true,
                        ],
                      ]
                        .filter(([, , enabled]) => enabled)
                        .map(([label, value]) => (
                          <span key={label}>
                            {label}
                            <strong className="block text-sm text-[#18352A]">
                              {value}
                            </strong>
                          </span>
                        ))}
                    </span>
                    {plan.description ? (
                      <span className="mt-2 block text-xs leading-5 text-slate-600">
                        {renderPackageDescription(plan.description)}
                      </span>
                    ) : null}
                  </label>
                ))}
              </div>
            ) : (
              <p className="mt-3 rounded-xl bg-white p-3 text-sm text-amber-800">
                Seller packages are not available yet. Please contact Kaduna
                Explorer administration.
              </p>
            )}
            <p className="mt-3 text-xs leading-5 text-slate-500">
              Selecting a package does not mean payment has been made or your
              seller account is active. The admin will confirm payment and
              activate your subscription after reviewing your application.
            </p>
          </section>

          <section
            className={`${styles.full} ${styles.agreementCard} mt-5 rounded-2xl border border-[#dfe7dc] bg-white p-4 sm:p-5`}
            aria-labelledby="seller-agreement-heading"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#edf4ed] text-[#28563C]">
                <ShieldCheck size={19} />
              </span>
              <div>
                <span className="text-[10px] font-black uppercase tracking-[.16em] text-[#9A7624]">
                  PLEASE READ BEFORE SUBMITTING
                </span>
                <h3
                  id="seller-agreement-heading"
                  className="mt-1 text-lg font-extrabold text-[#18352A]"
                >
                  Kaduna Explorer Seller Agreement
                </h3>
                <p className="mt-1 text-sm leading-6 text-slate-600">
                  These terms explain the responsibilities that come with
                  listing your business on Kaduna Explorer Marketplace.
                </p>
              </div>
            </div>

            <div
              className={`${styles.agreementTerms} ${sellerAgreementAccepted ? styles.agreementTermsAccepted : ""} mt-4 max-h-64 space-y-3 overflow-y-auto rounded-xl border border-[#e7e9e3] bg-[#fbfcfa] p-4 text-xs leading-5 text-slate-700 sm:text-sm`}
              tabIndex={0}
              aria-label="Seller Agreement terms"
            >
              <section>
                <h4 className="font-bold text-[#18352A]">
                  1. Accurate business information
                </h4>
                <p>
                  {" "}
                  You agree to provide truthful, current and complete
                  information about your business, contact details, location,
                  products and services. You must update information that
                  becomes inaccurate.
                </p>
              </section>
              <section>
                <h4 className="font-bold text-[#18352A]">
                  2. Products and marketplace conduct
                </h4>
                <p>
                  You may only list genuine products and lawful services that
                  you are authorised to offer. You must not list counterfeit,
                  stolen, deceptive, unsafe or otherwise prohibited goods,
                  misrepresent prices or product condition, or use misleading
                  images or descriptions.
                </p>
              </section>
              <section>
                <h4 className="font-bold text-[#18352A]">
                  3. Customer service and transactions
                </h4>
                <p>
                  You are responsible for communicating honestly with customers,
                  honouring the prices and descriptions you publish, and
                  handling your sales, payments, fulfilment, returns and
                  customer complaints fairly. Kaduna Explorer provides a
                  marketplace platform and is not a party to transactions
                  between sellers and buyers.
                </p>
              </section>
              <section>
                <h4 className="font-bold text-[#18352A]">
                  4. Subscription and activation
                </h4>
                <p>
                  Selecting a seller package is an application choice, not proof
                  of payment or approval. Your seller access is activated only
                  after the application is approved and the required payment has
                  been manually confirmed by Kaduna Explorer administration.
                  Package duration and applicable fees are those shown when the
                  package is selected.
                </p>
              </section>
              <section>
                <h4 className="font-bold text-[#18352A]">
                  5. Reviews, complaints and disputes
                </h4>
                <p>
                  You must not manipulate reviews, harass customers, submit
                  false complaints or interfere with another user's marketplace
                  experience. You should make reasonable efforts to resolve
                  customer concerns. Kaduna Explorer may review reported conduct
                  but does not guarantee or arbitrate private transactions.
                </p>
              </section>
              <section>
                <h4 className="font-bold text-[#18352A]">
                  6. Monitoring and enforcement
                </h4>
                <p>
                  Kaduna Explorer may review business information and listings,
                  request clarification, restrict or remove content, decline an
                  application, or suspend or terminate marketplace access where
                  there is a suspected breach of these terms, applicable law or
                  marketplace rules. Where appropriate, we may contact you
                  before taking action.
                </p>
              </section>
              <section>
                <h4 className="font-bold text-[#18352A]">
                  7. Information and privacy
                </h4>
                <p>
                  You confirm that you are authorised to provide the business
                  and contact information in your application. Kaduna Explorer
                  uses this information to assess and administer your seller
                  application and marketplace account in line with its privacy
                  practices.
                </p>
              </section>
              <section>
                <h4 className="font-bold text-[#18352A]">
                  8. Your confirmation
                </h4>
                <p>
                  By accepting this agreement, you confirm that the information
                  you submit is accurate, that you understand your
                  responsibilities as a seller, and that you agree to follow
                  these terms and the marketplace rules that apply to your
                  account.
                </p>
              </section>
            </div>

            <label
              className={`${styles.agreementAccept} mt-4 flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-all duration-200 ${sellerAgreementAccepted ? "border-[#b9c98c] bg-[#edf3e8]" : "border-[#dfe7dc] bg-[#f5f8f3]"}`}
            >
              <input
                type="checkbox"
                checked={sellerAgreementAccepted}
                onChange={(event) => {
                  setSellerAgreementAccepted(event.target.checked);
                  setError("");
                }}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#28563C]"
                required
              />
              <span
                className={`text-sm font-semibold leading-5 transition-colors duration-200 ${sellerAgreementAccepted ? "text-[#647568]" : "text-[#18352A]"}`}
              >
                I have read, understood and agree to the Kaduna Explorer Seller
                Agreement and Marketplace Terms.
                <span
                  className={`mt-1 block text-xs font-normal transition-colors duration-200 ${sellerAgreementAccepted ? "text-slate-400" : "text-slate-500"}`}
                >
                  You must accept these terms before submitting your seller
                  application.
                </span>
              </span>
            </label>
          </section>

          <div className={styles.formFooter}>
            <p>
              <ShieldCheck size={16} /> Your information is used to review and
              manage your seller application.
            </p>
            <button
              className={styles.primaryButton}
              type="submit"
              disabled={
                submitting ||
                (!isCorrectionResubmission &&
                  (subscriptionPlans.length === 0 || !subscriptionPlanId)) ||
                !sellerAgreementAccepted
              }
            >
              {submitting ? (
                <>
                  <LoaderCircle className={styles.spin} size={17} /> Submitting…
                </>
              ) : (
                <>
                  {isCorrectionResubmission
                    ? "Resubmit corrected application"
                    : "Submit application"}{" "}
                  <Send size={16} />
                </>
              )}
            </button>
          </div>
        </form>
        <p className={styles.accountNote}>
          Signed in as{" "}
          {user?.email || user?.name || "your Kaduna Explorer account"}.
        </p>
      </div>
    </main>
  );
}
