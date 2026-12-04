const MarketplaceProduct = require("../models/marketplaceProductModel");
const MarketplaceProductReview = require("../models/marketplaceProductReviewModel");
const MarketplaceProductReviewHelpfulVote = require("../models/marketplaceProductReviewHelpfulVoteModel");
const AppError = require("../utils/appError");
const catchAsync = require("../utils/catchAsync");
const {
  validateBuyerReviewText,
} = require("../utils/marketplaceContentModeration");

const getProduct = async (productId) => {
  const product = await MarketplaceProduct.findById(productId)
    .select("_id seller status")
    .populate(
      "seller",
      "status isStoreVisible subscriptionStatus subscriptionExpiresAt subscriptionTransitionEndsAt",
    );
  const subscriptionAvailable =
    (product?.seller?.subscriptionStatus === "active" &&
      new Date(product.seller.subscriptionExpiresAt) > new Date()) ||
    (product?.seller?.subscriptionStatus === "expired" &&
      new Date(product.seller.subscriptionTransitionEndsAt) > new Date());
  if (
    !product ||
    product.status !== "published" ||
    product.seller?.status !== "approved" ||
    product.seller?.isStoreVisible === false ||
    !subscriptionAvailable
  )
    throw new AppError("Product not found.", 404);
  return product;
};

const getProductReviewSummary = async (productId) => {
  const rows = await MarketplaceProductReview.aggregate([
    { $match: { product: productId, status: "approved" } },
    {
      $group: {
        _id: "$rating",
        count: { $sum: 1 },
        ratingTotal: { $sum: "$rating" },
      },
    },
  ]);
  const ratingBreakdown = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let totalReviews = 0;
  let totalRating = 0;
  for (const row of rows) {
    ratingBreakdown[row._id] = row.count;
    totalReviews += row.count;
    totalRating += row.ratingTotal;
  }
  return {
    averageRating: totalReviews
      ? Math.round((totalRating / totalReviews) * 10) / 10
      : 0,
    totalReviews,
    ratingBreakdown,
  };
};

exports.getProductReviews = catchAsync(async (req, res) => {
  const product = await getProduct(req.params.productId);
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(30, Math.max(1, Number(req.query.limit) || 10));
  const filter = { product: product._id, status: "approved" };
  if (req.query.rating !== undefined) {
    const rating = Number(req.query.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5)
      throw new AppError("Rating filter must be between 1 and 5.", 400);
    filter.rating = rating;
  }
  const [reviews, total, summary] = await Promise.all([
    MarketplaceProductReview.find(filter)
      .populate("user", "name photo")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    MarketplaceProductReview.countDocuments(filter),
    getProductReviewSummary(product._id),
  ]);
  res.status(200).json({
    status: "success",
    results: reviews.length,
    data: {
      reviews,
      summary,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    },
  });
});

exports.createProductReview = catchAsync(async (req, res) => {
  const product = await getProduct(req.params.productId);
  const rating = Number(req.body.rating);
  const text = String(req.body.text || "").trim();
  if (!Number.isInteger(rating) || rating < 1 || rating > 5)
    throw new AppError("Please select a rating from 1 to 5 stars.", 400);
  if (text.length < 3 || text.length > 2000)
    throw new AppError(
      "Your review must contain between 3 and 2,000 characters.",
      400,
    );
  const moderation = validateBuyerReviewText(text);
  if (!moderation.allowed) {
    throw new AppError(moderation.message, 400);
  }
  let review;
  try {
    review = await MarketplaceProductReview.create({
      product: product._id,
      seller: product.seller,
      user: req.user._id,
      rating,
      text,
      status: "approved",
      moderationReason: "",
      moderatedBy: null,
      moderatedAt: null,
    });
  } catch (error) {
    if (error?.code === 11000)
      throw new AppError(
        "You have already reviewed this product. Edit your existing review instead.",
        409,
      );
    throw error;
  }
  res.status(201).json({
    status: "success",
    message:
      "Your review is now published. Thank you for sharing your experience.",
    data: { review },
  });
});

exports.updateMyProductReview = catchAsync(async (req, res) => {
  const review = await MarketplaceProductReview.findOne({
    _id: req.params.reviewId,
    product: req.params.productId,
    user: req.user._id,
  });
  if (!review) throw new AppError("Review not found.", 404);
  if (review.status === "rejected") {
    throw new AppError(
      "This review was removed by Marketplace moderation and cannot be republished through editing. Please contact Kaduna Explorer support if you believe this was a mistake.",
      403,
    );
  }
  const rating =
    req.body.rating === undefined ? review.rating : Number(req.body.rating);
  const text =
    req.body.text === undefined ? review.text : String(req.body.text).trim();
  if (!Number.isInteger(rating) || rating < 1 || rating > 5)
    throw new AppError("Please select a rating from 1 to 5 stars.", 400);
  if (text.length < 3 || text.length > 2000)
    throw new AppError(
      "Your review must contain between 3 and 2,000 characters.",
      400,
    );
  const moderation = validateBuyerReviewText(text);
  if (!moderation.allowed) throw new AppError(moderation.message, 400);
  review.rating = rating;
  review.text = text;
  // A corrected review is published immediately after the backend policy check.
  // This also lets an author restore a review that was auto-hidden after reports.
  review.status = "approved";
  review.moderationReason = "";
  review.moderatedBy = null;
  review.moderatedAt = null;
  review.reportCount = 0;
  await review.save();
  res.status(200).json({
    status: "success",
    message: "Your updated review is now published.",
    data: { review },
  });
});

exports.getMyProductReview = catchAsync(async (req, res) => {
  const review = await MarketplaceProductReview.findOne({
    product: req.params.productId,
    user: req.user._id,
  });
  res.status(200).json({ status: "success", data: { review } });
});

exports.deleteMyProductReview = catchAsync(async (req, res) => {
  const review = await MarketplaceProductReview.findOne({
    _id: req.params.reviewId,
    product: req.params.productId,
    user: req.user._id,
  }).select("_id");
  if (!review) throw new AppError("Review not found.", 404);

  await MarketplaceProductReviewHelpfulVote.deleteMany({ review: review._id });
  await MarketplaceProductReview.deleteOne({
    _id: review._id,
    user: req.user._id,
  });

  res.status(200).json({
    status: "success",
    message: "Your review has been deleted.",
  });
});

exports.getMyHelpfulProductReviewVotes = catchAsync(async (req, res) => {
  const product = await getProduct(req.params.productId);
  const approvedReviewIds = await MarketplaceProductReview.find({
    product: product._id,
    status: "approved",
  }).distinct("_id");
  const votes = await MarketplaceProductReviewHelpfulVote.find({
    user: req.user._id,
    review: { $in: approvedReviewIds },
  }).select("review -_id");
  res.status(200).json({
    status: "success",
    data: { reviewIds: votes.map((vote) => String(vote.review)) },
  });
});

exports.addHelpfulProductReviewVote = catchAsync(async (req, res) => {
  const review = await MarketplaceProductReview.findOne({
    _id: req.params.reviewId,
    product: req.params.productId,
    status: "approved",
  }).select("_id");
  if (!review) throw new AppError("Approved review not found.", 404);
  try {
    await MarketplaceProductReviewHelpfulVote.create({
      review: review._id,
      user: req.user._id,
    });
    await MarketplaceProductReview.updateOne(
      { _id: review._id },
      { $inc: { helpfulCount: 1 } },
    );
  } catch (error) {
    if (error?.code !== 11000) throw error;
  }
  const current = await MarketplaceProductReview.findById(review._id).select(
    "helpfulCount",
  );
  res.status(200).json({
    status: "success",
    data: { helpful: true, helpfulCount: current?.helpfulCount || 0 },
  });
});

exports.removeHelpfulProductReviewVote = catchAsync(async (req, res) => {
  const review = await MarketplaceProductReview.findOne({
    _id: req.params.reviewId,
    product: req.params.productId,
    status: { $in: ["approved", "hidden"] },
  }).select("_id");
  if (!review) throw new AppError("Review not found.", 404);
  const removed = await MarketplaceProductReviewHelpfulVote.findOneAndDelete({
    review: review._id,
    user: req.user._id,
  });
  if (removed) {
    await MarketplaceProductReview.updateOne(
      { _id: review._id, helpfulCount: { $gt: 0 } },
      { $inc: { helpfulCount: -1 } },
    );
  }
  const current = await MarketplaceProductReview.findById(review._id).select(
    "helpfulCount",
  );
  res.status(200).json({
    status: "success",
    data: { helpful: false, helpfulCount: current?.helpfulCount || 0 },
  });
});

exports.moderateProductReview = catchAsync(async (req, res) => {
  const { status, reason = "" } = req.body;
  if (!["approved", "hidden", "rejected"].includes(status))
    throw new AppError("Choose a valid review moderation status.", 400);
  const review = await MarketplaceProductReview.findById(req.params.reviewId);
  if (!review) throw new AppError("Review not found.", 404);
  const cleanReason = String(reason).trim().slice(0, 500);
  review.status = status;
  review.moderationReason = cleanReason;
  review.moderatedBy = req.user._id;
  review.moderatedAt = new Date();
  review.moderationHistory.push({
    status,
    moderator: req.user._id,
    reason: cleanReason,
    actedAt: new Date(),
  });
  await review.save();
  res.status(200).json({ status: "success", data: { review } });
});

exports.getSellerProductReviews = catchAsync(async (req, res) => {
  const MarketplaceSeller = require("../models/marketplaceSellerModel");
  const seller = await MarketplaceSeller.findOne({
    owner: req.user._id,
  }).select("_id");
  if (!seller) throw new AppError("Seller account not found.", 404);
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(40, Math.max(1, Number(req.query.limit) || 20));
  const filter = { seller: seller._id };
  if (
    ["pending", "approved", "hidden", "rejected"].includes(req.query.status)
  ) {
    filter.status = req.query.status;
  }
  const [reviews, total, summaryRows] = await Promise.all([
    MarketplaceProductReview.find(filter)
      .populate("user", "name photo")
      .populate("product", "name images coverImage")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    MarketplaceProductReview.countDocuments(filter),
    MarketplaceProductReview.aggregate([
      { $match: { seller: seller._id, status: "approved" } },
      {
        $group: {
          _id: null,
          count: { $sum: 1 },
          totalRating: { $sum: "$rating" },
        },
      },
    ]),
  ]);
  const summary = summaryRows[0] || { count: 0, totalRating: 0 };
  res.status(200).json({
    status: "success",
    results: reviews.length,
    data: {
      reviews,
      summary: {
        totalReviews: summary.count,
        averageRating: summary.count
          ? Math.round((summary.totalRating / summary.count) * 10) / 10
          : 0,
      },
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    },
  });
});

exports.getAdminProductReviews = catchAsync(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const filter = {};
  if (["pending", "approved", "hidden", "rejected"].includes(req.query.status))
    filter.status = req.query.status;
  const [reviews, total] = await Promise.all([
    MarketplaceProductReview.find(filter)
      .populate("user", "name photo")
      .populate("product", "name slug")
      .populate("seller", "businessName")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    MarketplaceProductReview.countDocuments(filter),
  ]);
  res.status(200).json({
    status: "success",
    results: reviews.length,
    data: {
      reviews,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    },
  });
});
