const mongoose = require("mongoose");

const marketplaceSubscriptionPlanSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, trim: true, maxlength: 30000, default: "" },
    amount: { type: Number, required: true, min: 1 },
    currency: { type: String, enum: ["NGN"], default: "NGN" },
    // New flexible duration. Existing records without these fields remain
    // readable as calendar-month plans through controller compatibility logic.
    durationUnit: {
      type: String,
      enum: ["days", "months", "combined"],
      default: "months",
    },
    durationValue: { type: Number, min: 1, max: 3650, default: undefined },
    durationMonths: { type: Number, min: 1, max: 12, default: undefined },
    durationDays: { type: Number, min: 1, max: 3650, default: undefined },
    // Marketplace v1.5 seller entitlements (admin configurable).
    storeLimit: { type: Number, min: 1, max: 100, default: 1 },
    productListingLimit: { type: Number, min: 1, max: 100000, default: 50 },
    imagesPerProduct: { type: Number, min: 1, max: 10000, default: 5 },
    maxImageSizeMB: { type: Number, min: 1, max: 100, default: 20 },
    storeImages: { type: Number, min: 0, max: 10000, default: 5 },
    totalMarketplaceImages: {
      type: Number,
      min: 1,
      max: 1000000,
      default: 100,
    },
    businessSocialLinks: { type: Number, min: 0, max: 50, default: 1 },
    storesEnabled: { type: Boolean, default: true },
    productListingsEnabled: { type: Boolean, default: true },
    imagesPerProductEnabled: { type: Boolean, default: true },
    maxImageSizeEnabled: { type: Boolean, default: true },
    storeImagesEnabled: { type: Boolean, default: true },
    totalMarketplaceImagesEnabled: { type: Boolean, default: true },
    businessSocialLinksEnabled: { type: Boolean, default: true },
    freeHomepageAdvertEnabled: { type: Boolean, default: false },
    freeHomepageAdvertHours: { type: Number, min: 0, max: 8760, default: 0 },
    freeStoreAdvertEnabled: { type: Boolean, default: false },
    freeStoreAdvertHours: { type: Number, min: 0, max: 8760, default: 0 },
    isActive: { type: Boolean, default: true, index: true },
    availableForNew: { type: Boolean, default: true },
    availableForRenewal: { type: Boolean, default: true },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true },
);

marketplaceSubscriptionPlanSchema.index({
  isActive: 1,
  durationUnit: 1,
  durationValue: 1,
});
module.exports = mongoose.model(
  "MarketplaceSubscriptionPlan",
  marketplaceSubscriptionPlanSchema,
);
