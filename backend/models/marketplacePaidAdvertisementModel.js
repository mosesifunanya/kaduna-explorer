const mongoose = require("mongoose");

const marketplacePaidAdvertisementSchema = new mongoose.Schema(
  {
    seller: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "MarketplaceSeller",
      default: null,
      index: true,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    advertiserName: { type: String, trim: true, maxlength: 120, default: "" },
    advertiserEmail: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 160,
      default: "",
    },
    advertiserPhone: { type: String, trim: true, maxlength: 40, default: "" },
    businessName: { type: String, trim: true, maxlength: 160, default: "" },
    advertisementType: {
      type: String,
      enum: ["product", "store", "banner", "homepage", "category", "other"],
      default: "other",
    },
    brief: { type: String, trim: true, maxlength: 3000, default: "" },
    preferredPlacement: {
      type: String,
      trim: true,
      maxlength: 160,
      default: "",
    },
    productId: { type: String, trim: true, maxlength: 100, default: "" },
    productName: { type: String, trim: true, maxlength: 160, default: "" },
    packageSnapshot: {
      planId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "MarketplaceAdPlan",
        default: null,
      },
      name: { type: String, required: true, trim: true, maxlength: 80 },
      amount: { type: Number, required: true, min: 0 },
      currency: { type: String, enum: ["NGN"], default: "NGN" },
      durationUnit: {
        type: String,
        enum: ["days", "months", "combined"],
        required: true,
      },
      durationValue: {
        type: Number,
        required: true,
        min: 0,
        max: 3650,
        default: 0,
      },
      durationMonths: { type: Number, min: 0, max: 12, default: 0 },
      durationDays: { type: Number, min: 0, max: 3650, default: 0 },
    },
    status: {
      type: String,
      enum: [
        "awaiting_quote",
        "awaiting_payment",
        "active",
        "expired",
        "cancelled",
      ],
      default: "awaiting_payment",
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: ["awaiting_payment", "payment_confirmed", "payment_rejected"],
      default: "awaiting_payment",
      index: true,
    },
    paymentReference: { type: String, trim: true, maxlength: 120, default: "" },
    requestedAt: { type: Date, default: Date.now },
    startedAt: { type: Date, default: null, index: true },
    expiresAt: { type: Date, default: null, index: true },
    activatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    activationEmailSentAt: { type: Date, default: null },
    reminder3DaysSentAt: { type: Date, default: null },
    reminder2DaysSentAt: { type: Date, default: null },
    reminder1DaySentAt: { type: Date, default: null },
    expiredEmailSentAt: { type: Date, default: null },
    history: [
      {
        action: {
          type: String,
          enum: [
            "requested",
            "reviewed",
            "payment_confirmed",
            "activated",
            "expired",
            "cancelled",
          ],
          required: true,
        },
        note: { type: String, trim: true, maxlength: 500, default: "" },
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

marketplacePaidAdvertisementSchema.index({ status: 1, expiresAt: 1 });
marketplacePaidAdvertisementSchema.index({ owner: 1, createdAt: -1 });

module.exports =
  mongoose.models.MarketplacePaidAdvertisement ||
  mongoose.model(
    "MarketplacePaidAdvertisement",
    marketplacePaidAdvertisementSchema,
  );
