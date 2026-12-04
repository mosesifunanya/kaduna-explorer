const mongoose = require("mongoose");

const marketplaceReportSchema = new mongoose.Schema(
  {
    reporter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    targetType: {
      type: String,
      enum: ["product", "review", "seller"],
      required: true,
      index: true,
    },
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "MarketplaceProduct",
      default: null,
      index: true,
    },
    review: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "MarketplaceProductReview",
      default: null,
      index: true,
    },
    seller: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "MarketplaceSeller",
      default: null,
      index: true,
    },
    reason: {
      type: String,
      enum: [
        "misleading",
        "prohibited",
        "scam",
        "inappropriate",
        "wrong_information",
        "other",
      ],
      required: true,
    },
    details: { type: String, trim: true, maxlength: 1000, default: "" },
    status: {
      type: String,
      enum: ["pending", "under_review", "resolved", "dismissed"],
      default: "pending",
      index: true,
    },
    moderator: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    moderatorNote: { type: String, trim: true, maxlength: 1000, default: "" },
    moderatedAt: { type: Date, default: null },
    moderationHistory: {
      type: [
        {
          status: {
            type: String,
            enum: ["under_review", "resolved", "dismissed"],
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
  },
  { timestamps: true },
);
marketplaceReportSchema.index({
  reporter: 1,
  targetType: 1,
  product: 1,
  review: 1,
  seller: 1,
  status: 1,
});
module.exports = mongoose.model("MarketplaceReport", marketplaceReportSchema);
