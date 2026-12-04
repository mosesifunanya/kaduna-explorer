const mongoose = require("mongoose");

const marketplaceProductReviewHelpfulVoteSchema = new mongoose.Schema(
  {
    review: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "MarketplaceProductReview",
      required: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
  },
  { timestamps: true },
);

marketplaceProductReviewHelpfulVoteSchema.index(
  { review: 1, user: 1 },
  { unique: true },
);
marketplaceProductReviewHelpfulVoteSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model(
  "MarketplaceProductReviewHelpfulVote",
  marketplaceProductReviewHelpfulVoteSchema,
);
