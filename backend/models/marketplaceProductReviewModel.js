const mongoose = require("mongoose");

const marketplaceProductReviewSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "MarketplaceProduct",
      required: true,
      index: true,
    },
    seller: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "MarketplaceSeller",
      required: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
      validate: Number.isInteger,
    },
    text: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 2000,
    },
    status: {
      type: String,
      enum: ["pending", "approved", "hidden", "rejected"],
      // Clean reviews are published immediately. `pending` remains supported
      // only for legacy records created before automatic publication.
      default: "approved",
      index: true,
    },
    moderationReason: { type: String, trim: true, maxlength: 500, default: "" },
    moderatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    moderatedAt: { type: Date, default: null },
    moderationHistory: {
      type: [
        {
          status: {
            type: String,
            enum: ["approved", "hidden", "rejected"],
            required: true,
          },
          moderator: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
          },
          reason: { type: String, trim: true, maxlength: 500, default: "" },
          actedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    reportCount: { type: Number, default: 0, min: 0 },
    helpfulCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
);

marketplaceProductReviewSchema.index({ product: 1, user: 1 }, { unique: true });
marketplaceProductReviewSchema.index({ product: 1, status: 1, createdAt: -1 });
marketplaceProductReviewSchema.index({ seller: 1, status: 1, createdAt: -1 });

module.exports = mongoose.model(
  "MarketplaceProductReview",
  marketplaceProductReviewSchema,
);
