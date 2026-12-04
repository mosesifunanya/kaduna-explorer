const mongoose = require("mongoose");

const productImageSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    publicId: { type: String, required: true },
    alt: { type: String, trim: true, maxlength: 180, default: "" },
    width: { type: Number, default: 0 },
    height: { type: Number, default: 0 },
    format: { type: String, default: "" },
    bytes: { type: Number, default: 0 },
  },
  { _id: true },
);

const productVariantSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true, maxlength: 40, required: true },
    options: [{ type: String, trim: true, maxlength: 80 }],
  },
  { _id: false },
);

const marketplaceProductSchema = new mongoose.Schema(
  {
    seller: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "MarketplaceSeller",
      required: true,
      index: true,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    storeId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    slug: { type: String, required: true, trim: true, lowercase: true },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 5000,
    },
    category: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
      index: true,
    },
    subcategory: { type: String, trim: true, maxlength: 80, default: "" },
    price: { type: Number, required: true, min: 0 },
    discountPrice: { type: Number, min: 0, default: null },
    condition: { type: String, enum: ["new", "used"], default: "new" },
    variants: { type: [productVariantSchema], default: [] },
    availability: {
      type: String,
      enum: ["in_stock", "out_of_stock", "availability_check"],
      default: "in_stock",
      index: true,
    },
    images: {
      type: [productImageSchema],
      validate: [
        (items) => items.length >= 1,
        "Please upload at least one product image.",
      ],
    },
    coverImage: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: [
        "draft",
        "pending_review",
        "published",
        "unpublished",
        "expired",
        "rejected",
        "removed",
      ],
      default: "draft",
      index: true,
    },
    adminNote: { type: String, trim: true, maxlength: 1000, default: "" },
    lastModeratedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    lastModeratedAt: { type: Date, default: null },
    moderationHistory: {
      type: [
        {
          action: {
            type: String,
            enum: ["approve", "reject", "hide", "remove"],
            required: true,
          },
          moderator: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
          },
          note: { type: String, trim: true, maxlength: 1000, default: "" },
          actedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    publishedAt: { type: Date, default: null },
    viewCount: { type: Number, default: 0, min: 0 },
    likeCount: { type: Number, default: 0, min: 0 },
    bookmarkCount: { type: Number, default: 0, min: 0 },
    shareCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
);

marketplaceProductSchema.index({ status: 1, category: 1, createdAt: -1 });
marketplaceProductSchema.index({ seller: 1, status: 1, createdAt: -1 });
marketplaceProductSchema.index({
  name: "text",
  description: "text",
  category: "text",
  subcategory: "text",
});
marketplaceProductSchema.index({ slug: 1, seller: 1 }, { unique: true });

module.exports = mongoose.model("MarketplaceProduct", marketplaceProductSchema);
