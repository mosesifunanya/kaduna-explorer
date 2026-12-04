const mongoose = require("mongoose");

const marketplaceStoreProfileSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 140,
    },
    description: {
      type: String,
      trim: true,
      minlength: 10,
      maxlength: 1200,
      default: "",
    },
    category: { type: String, trim: true, maxlength: 80, default: "" },
    address: { type: String, trim: true, maxlength: 240, default: "" },
    city: { type: String, trim: true, maxlength: 100, default: "Kaduna" },
    lga: { type: String, trim: true, maxlength: 100, default: "" },
    location: {
      type: { type: String, enum: ["Point"], default: "Point" },
      coordinates: {
        type: [Number],
        default: undefined,
        validate: {
          validator: (coordinates) =>
            coordinates == null ||
            (Array.isArray(coordinates) &&
              coordinates.length === 2 &&
              coordinates.every(Number.isFinite) &&
              coordinates[0] >= -180 &&
              coordinates[0] <= 180 &&
              coordinates[1] >= -90 &&
              coordinates[1] <= 90),
          message: "Please provide valid shop map coordinates.",
        },
      },
    },
    openingHours: {
      type: [
        {
          day: {
            type: String,
            enum: [
              "Monday",
              "Tuesday",
              "Wednesday",
              "Thursday",
              "Friday",
              "Saturday",
              "Sunday",
            ],
            required: true,
          },
          isClosed: { type: Boolean, default: false },
          open: { type: String, trim: true, default: "" },
          close: { type: String, trim: true, default: "" },
        },
      ],
      default: [],
    },
    gallery: {
      type: [
        {
          url: { type: String, required: true },
          publicId: { type: String, required: true },
          alt: { type: String, trim: true, maxlength: 180, default: "" },
          width: { type: Number, default: 0 },
          height: { type: Number, default: 0 },
          format: { type: String, default: "" },
          bytes: { type: Number, default: 0 },
        },
      ],
      default: [],
    },
    phoneNumber: { type: String, trim: true, maxlength: 30, default: "" },
    socialLinks: {
      type: [
        {
          platform: {
            type: String,
            enum: [
              "instagram",
              "facebook",
              "tiktok",
              "youtube",
              "x",
              "linkedin",
            ],
            required: true,
          },
          url: { type: String, required: true, trim: true, maxlength: 500 },
          isActive: { type: Boolean, default: true },
          isRemoved: { type: Boolean, default: false },
          moderatedAt: { type: Date, default: null },
          moderatedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
          },
          moderationHistory: {
            type: [
              {
                action: {
                  type: String,
                  enum: ["hidden", "restored", "removed"],
                  required: true,
                },
                moderator: {
                  type: mongoose.Schema.Types.ObjectId,
                  ref: "User",
                  required: true,
                },
                reason: {
                  type: String,
                  trim: true,
                  maxlength: 500,
                  default: "",
                },
                actedAt: { type: Date, default: Date.now },
              },
            ],
            default: [],
          },
        },
      ],
      default: [],
    },
    isDefault: { type: Boolean, default: false, index: true },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

const marketplaceSellerSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },
    businessName: {
      type: String,
      required: [true, "Please provide your business name."],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    businessDescription: {
      type: String,
      required: [true, "Please describe your business."],
      trim: true,
      minlength: 20,
      maxlength: 1200,
    },
    // One free custom logo and one free cover per seller account. These are
    // separate from subscription-controlled Store Gallery image allowances.
    storeLogo: {
      url: { type: String, default: "" },
      publicId: { type: String, default: "" },
      alt: { type: String, trim: true, maxlength: 180, default: "" },
      width: { type: Number, default: 0 },
      height: { type: Number, default: 0 },
      format: { type: String, default: "" },
      bytes: { type: Number, default: 0 },
    },
    storeBanner: {
      url: { type: String, default: "" },
      publicId: { type: String, default: "" },
      alt: { type: String, trim: true, maxlength: 180, default: "" },
      width: { type: Number, default: 0 },
      height: { type: Number, default: 0 },
      format: { type: String, default: "" },
      bytes: { type: Number, default: 0 },
    },
    storeProfiles: {
      type: [marketplaceStoreProfileSchema],
      default: [],
    },
    category: {
      type: String,
      required: [true, "Please select a business category."],
      trim: true,
      maxlength: 80,
    },
    contactPhone: {
      type: String,
      required: [true, "Please provide a business contact number."],
      trim: true,
      maxlength: 30,
    },
    contactEmail: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 254,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Please provide a valid email."],
    },
    state: {
      type: String,
      trim: true,
      default: "Kaduna",
      maxlength: 80,
    },
    city: {
      type: String,
      trim: true,
      required: [true, "Please provide your city or town."],
      maxlength: 100,
    },
    lga: {
      // Optional at schema level so legacy applications without an LGA can still
      // be reviewed, returned for correction, suspended or otherwise updated.
      // New submissions and reapplications enforce LGA in normalizeApplication().
      type: String,
      trim: true,
      maxlength: 100,
      default: "",
    },
    cacRegistrationNumber: {
      type: String,
      trim: true,
      maxlength: 60,
      default: "",
    },
    // Authenticated Cloudinary assets: never exposed through public storefront APIs.
    verificationPhotos: {
      type: [
        {
          publicId: { type: String, required: true },
          format: { type: String, default: "jpg" },
          resourceType: { type: String, default: "image" },
          uploadedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
      select: false,
    },
    address: {
      type: String,
      trim: true,
      required: [true, "Please provide your business address."],
      maxlength: 240,
    },
    location: {
      type: {
        type: String,
        enum: ["Point"],
        default: "Point",
      },
      coordinates: {
        type: [Number],
        validate: {
          validator: (coordinates) =>
            Array.isArray(coordinates) &&
            coordinates.length === 2 &&
            coordinates.every(Number.isFinite) &&
            coordinates[0] >= -180 &&
            coordinates[0] <= 180 &&
            coordinates[1] >= -90 &&
            coordinates[1] <= 90,
          message: "Please provide valid business map coordinates.",
        },
      },
    },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected", "suspended"],
      default: "pending",
      index: true,
    },
    applicationNote: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },
    adminNote: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    reviewedAt: { type: Date, default: null },
    approvedAt: { type: Date, default: null },
    suspendedAt: { type: Date, default: null },
    isStoreVisible: { type: Boolean, default: true, index: true },
    applicationCount: { type: Number, default: 1, min: 1 },
    reapplicationRequested: { type: Boolean, default: false, index: true },
    reapplicationRequestedAt: { type: Date, default: null },
    reapplicationSubmittedAt: { type: Date, default: null },
    // Admin-only 24-hour recovery window. Sellers never receive this timestamp.
    applicationDeletedAt: { type: Date, default: null, index: true },
    applicationDeletedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    applicationDeletionNote: { type: String, trim: true, default: "" },
    permanentDeleteAt: { type: Date, default: null, index: true },
    applicationStatusBeforeDeletion: {
      type: String,
      enum: ["pending", "rejected"],
      default: null,
    },
    // Seller subscription is independent of verification and product stock.
    subscriptionPlan: {
      planId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "MarketplaceSubscriptionPlan",
        default: null,
      },
      name: { type: String, trim: true, default: "" },
      amount: { type: Number, default: 0, min: 0 },
      currency: { type: String, enum: ["NGN"], default: "NGN" },
      durationUnit: {
        type: String,
        enum: ["days", "months", "combined"],
        default: "months",
      },
      durationValue: { type: Number, default: 0, min: 0, max: 3650 },
      durationMonths: { type: Number, default: 0, min: 0, max: 12 },
      durationDays: { type: Number, default: 0, min: 0, max: 3650 },
      storeLimit: { type: Number, default: 1, min: 1 },
      productListingLimit: { type: Number, default: 50, min: 1 },
      imagesPerProduct: { type: Number, default: 5, min: 1, max: 10000 },
      maxImageSizeMB: { type: Number, default: 20, min: 1, max: 100 },
      storeImages: { type: Number, default: 5, min: 0, max: 10000 },
      totalMarketplaceImages: {
        type: Number,
        default: 100,
        min: 1,
        max: 1000000,
      },
      businessSocialLinks: { type: Number, default: 1, min: 0 },
      storesEnabled: { type: Boolean, default: true },
      productListingsEnabled: { type: Boolean, default: true },
      imagesPerProductEnabled: { type: Boolean, default: true },
      maxImageSizeEnabled: { type: Boolean, default: true },
      storeImagesEnabled: { type: Boolean, default: true },
      totalMarketplaceImagesEnabled: { type: Boolean, default: true },
      businessSocialLinksEnabled: { type: Boolean, default: true },
      freeHomepageAdvertEnabled: { type: Boolean, default: false },
      freeHomepageAdvertHours: { type: Number, default: 0, min: 0 },
      freeStoreAdvertEnabled: { type: Boolean, default: false },
      freeStoreAdvertHours: { type: Number, default: 0, min: 0 },
    },
    subscriptionStatus: {
      type: String,
      enum: [
        "not_subscribed",
        "awaiting_payment",
        "active",
        "expired",
        "deactivated",
        "paused",
      ],
      default: "not_subscribed",
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: [
        "not_required",
        "awaiting_payment",
        "payment_review",
        "payment_confirmed",
        "payment_rejected",
      ],
      default: "not_required",
    },
    subscriptionStartedAt: { type: Date, default: null },
    subscriptionExpiresAt: { type: Date, default: null, index: true },
    subscriptionDurationMs: { type: Number, default: 0, min: 0 },
    subscriptionPausedAt: { type: Date, default: null },
    subscriptionPausedRemainingMs: { type: Number, default: null, min: 0 },
    subscriptionPausedReason: {
      type: String,
      enum: ["corrections", "suspension"],
      default: null,
    },
    subscriptionTransitionEndsAt: { type: Date, default: null },
    sellerWelcomeEmailSentAt: { type: Date, default: null },
    subscriptionActivationEmailSentAt: { type: Date, default: null },
    subscriptionReminder3DaysSentAt: { type: Date, default: null },
    subscriptionReminder2DaysSentAt: { type: Date, default: null },
    subscriptionReminder1DaySentAt: { type: Date, default: null },
    subscriptionExpiredEmailSentAt: { type: Date, default: null },
    subscriptionReminderEmailSentAt: { type: Date, default: null },
    paymentConfirmedAt: { type: Date, default: null },
    paymentConfirmedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    paymentReference: { type: String, trim: true, maxlength: 120, default: "" },
    subscriptionAdminNote: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },
    subscriptionHistory: [
      {
        action: {
          type: String,
          enum: [
            "package_selected",
            "payment_confirmed",
            "activated",
            "renewed",
            "deactivated",
            "expired",
            "reactivated",
            "paused",
            "resumed",
            "visibility_deactivated",
            "visibility_reactivated",
            "corrections_requested",
            "corrections_resubmitted",
            "suspended",
            "reinstated",
          ],
          required: true,
        },
        planName: { type: String, trim: true, default: "" },
        amount: { type: Number, default: 0 },
        currency: { type: String, default: "NGN" },
        durationUnit: {
          type: String,
          enum: ["days", "months", "combined"],
          default: "months",
        },
        durationValue: { type: Number, default: 0 },
        durationMonths: { type: Number, default: 0 },
        durationDays: { type: Number, default: 0 },
        startedAt: { type: Date, default: null },
        expiresAt: { type: Date, default: null },
        paymentReference: { type: String, trim: true, default: "" },
        note: { type: String, trim: true, maxlength: 1000, default: "" },
        performedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
          default: null,
        },
        performedAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true },
);

marketplaceSellerSchema.index({ status: 1, createdAt: -1 });
marketplaceSellerSchema.index({
  businessName: "text",
  businessDescription: "text",
});

module.exports = mongoose.model("MarketplaceSeller", marketplaceSellerSchema);
