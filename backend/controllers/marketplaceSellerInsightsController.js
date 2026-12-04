const MarketplaceSeller = require("../models/marketplaceSellerModel");
const MarketplaceProduct = require("../models/marketplaceProductModel");
const MarketplaceProductReview = require("../models/marketplaceProductReviewModel");
const MarketplaceProductEngagement = require("../models/marketplaceProductEngagementModel");
const AppError = require("../utils/appError");
const catchAsync = require("../utils/catchAsync");

// Every query is scoped to the authenticated seller's own seller record.
exports.getMyMarketplaceInsights = catchAsync(async (req, res) => {
  const seller = await MarketplaceSeller.findOne({
    owner: req.user._id,
  }).select(
    "_id status subscriptionStatus subscriptionPlan storeProfiles storeLogo storeBanner",
  );
  if (!seller) throw new AppError("Seller account not found.", 404);
  if (seller.status !== "approved")
    throw new AppError(
      "Shop insights are available after seller approval.",
      403,
    );

  const products = await MarketplaceProduct.find({ seller: seller._id })
    .select(
      "_id name status viewCount likeCount bookmarkCount shareCount createdAt images storeId",
    )
    .sort({ createdAt: -1 })
    .lean();
  const productIds = products.map((product) => product._id);

  const [engagementRows, reviewRows, ratingRows] = await Promise.all([
    MarketplaceProductEngagement.aggregate([
      { $match: { product: { $in: productIds } } },
      {
        $group: {
          _id: { product: "$product", type: "$type" },
          count: { $sum: 1 },
        },
      },
    ]),
    MarketplaceProductReview.aggregate([
      {
        $match: {
          seller: seller._id,
          product: { $in: productIds },
          status: "approved",
        },
      },
      {
        $group: {
          _id: "$product",
          count: { $sum: 1 },
          totalRating: { $sum: "$rating" },
          averageRating: { $avg: "$rating" },
        },
      },
    ]),
    MarketplaceProductReview.aggregate([
      {
        $match: {
          seller: seller._id,
          product: { $in: productIds },
          status: "approved",
        },
      },
      { $group: { _id: "$rating", count: { $sum: 1 } } },
    ]),
  ]);

  const engagementByProduct = new Map();
  for (const row of engagementRows) {
    const key = String(row._id.product);
    const current = engagementByProduct.get(key) || { likes: 0 };
    if (row._id.type === "like") current.likes = row.count;
    engagementByProduct.set(key, current);
  }
  const reviewsByProduct = new Map(
    reviewRows.map((row) => [String(row._id), row]),
  );
  const ratingBreakdown = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const row of ratingRows) ratingBreakdown[row._id] = row.count;

  const productInsights = products.map((product) => {
    const engagement = engagementByProduct.get(String(product._id)) || {
      likes: 0,
    };
    const review = reviewsByProduct.get(String(product._id));
    return {
      id: product._id,
      name: product.name,
      status: product.status,
      views: Number(product.viewCount || 0),
      likes: engagement.likes,
      bookmarks: Number(product.bookmarkCount || 0),
      shares: Number(product.shareCount || 0),
      images: product.images?.length || 0,
      storeId: product.storeId || null,
      reviews: review?.count || 0,
      averageRating: review?.averageRating
        ? Math.round(review.averageRating * 10) / 10
        : 0,
    };
  });

  const summary = productInsights.reduce(
    (total, product) => {
      total.totalViews += product.views;
      total.totalLikes += product.likes;
      total.totalBookmarks += product.bookmarks;
      total.totalShares += product.shares;
      total.totalReviews += product.reviews;
      total.totalProductImages += product.images;
      return total;
    },
    {
      totalProducts: products.length,
      publishedProducts: products.filter((p) => p.status === "published")
        .length,
      totalViews: 0,
      totalLikes: 0,
      totalBookmarks: 0,
      totalShares: 0,
      totalReviews: 0,
      totalProductImages: 0,
      totalStoreGalleryImages: (seller.storeProfiles || []).reduce(
        (sum, store) => sum + (store.gallery?.length || 0),
        0,
      ),
      totalMarketplaceImages: 0,
      totalStores: (seller.storeProfiles || []).filter(
        (store) => store.isActive !== false,
      ).length,
      storeLimit: seller.subscriptionPlan?.storeLimit ?? 1,
      totalMarketplaceImageLimit:
        seller.subscriptionPlan?.totalMarketplaceImages ?? 100,
      maxImageSizeMB: seller.subscriptionPlan?.maxImageSizeMB ?? 20,
      freeBrandingImages:
        Number(Boolean(seller.storeLogo?.publicId)) +
        Number(Boolean(seller.storeBanner?.publicId)),
      averageRating: 0,
      ratingBreakdown,
    },
  );

  summary.totalMarketplaceImages =
    summary.totalProductImages + summary.totalStoreGalleryImages;

  const totalRating = reviewRows.reduce((sum, row) => sum + row.totalRating, 0);
  summary.averageRating = summary.totalReviews
    ? Math.round((totalRating / summary.totalReviews) * 10) / 10
    : 0;

  return res
    .status(200)
    .json({ status: "success", data: { summary, products: productInsights } });
});
