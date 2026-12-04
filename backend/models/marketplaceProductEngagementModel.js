const mongoose = require("mongoose");

const marketplaceProductEngagementSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "MarketplaceProduct",
      required: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ["like", "bookmark"],
      required: true,
    },
  },
  { timestamps: true },
);

marketplaceProductEngagementSchema.index(
  { product: 1, user: 1, type: 1 },
  { unique: true },
);
marketplaceProductEngagementSchema.index({ user: 1, type: 1, createdAt: -1 });

module.exports = mongoose.model(
  "MarketplaceProductEngagement",
  marketplaceProductEngagementSchema,
);
