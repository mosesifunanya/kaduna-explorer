const MarketplaceSeller = require("../models/marketplaceSellerModel");
const MarketplaceProduct = require("../models/marketplaceProductModel");
const MarketplaceReport = require("../models/marketplaceReportModel");
const MarketplaceProductReview = require("../models/marketplaceProductReviewModel");
const catchAsync = require("../utils/catchAsync");

exports.getMarketplaceSellerAdminInsights = catchAsync(async (req, res) => {
  const [sellerRows, productRows, reportRows, reviewRows, totals] =
    await Promise.all([
      MarketplaceSeller.find({
        applicationDeletedAt: null,
        permanentDeleteAt: null,
      })
        .select(
          "businessName category status isStoreVisible subscriptionStatus subscriptionExpiresAt subscriptionPlan createdAt owner storeProfiles",
        )
        .populate("owner", "name email")
        .sort({ createdAt: -1 })
        .lean(),
      MarketplaceProduct.aggregate([
        {
          $group: {
            _id: "$seller",
            products: { $sum: 1 },
            published: {
              $sum: { $cond: [{ $eq: ["$status", "published"] }, 1, 0] },
            },
            images: { $sum: { $size: { $ifNull: ["$images", []] } } },
            views: { $sum: { $ifNull: ["$viewCount", 0] } },
            likes: { $sum: { $ifNull: ["$likeCount", 0] } },
            bookmarks: { $sum: { $ifNull: ["$bookmarkCount", 0] } },
            shares: { $sum: { $ifNull: ["$shareCount", 0] } },
          },
        },
      ]),
      MarketplaceReport.aggregate([
        { $match: { status: { $in: ["pending", "under_review"] } } },
        {
          $group: {
            _id: { seller: "$seller", targetType: "$targetType" },
            count: { $sum: 1 },
          },
        },
      ]),
      MarketplaceProductReview.aggregate([
        { $match: { status: "approved" } },
        { $group: { _id: "$seller", reviews: { $sum: 1 } } },
      ]),
      Promise.all([
        MarketplaceSeller.countDocuments({
          applicationDeletedAt: null,
          permanentDeleteAt: null,
        }),
        MarketplaceSeller.countDocuments({
          status: "approved",
          applicationDeletedAt: null,
        }),
        MarketplaceSeller.countDocuments({
          status: "suspended",
          applicationDeletedAt: null,
        }),
        MarketplaceReport.countDocuments({
          status: { $in: ["pending", "under_review"] },
        }),
      ]),
    ]);
  const products = new Map(productRows.map((row) => [String(row._id), row]));
  const reviews = new Map(
    reviewRows.map((row) => [String(row._id), row.reviews]),
  );
  const reports = new Map();
  for (const row of reportRows) {
    const key = String(row._id.seller || "");
    if (!key) continue;
    reports.set(key, (reports.get(key) || 0) + row.count);
  }
  const sellers = sellerRows.map((seller) => {
    const usage = products.get(String(seller._id)) || {};
    const storeGalleryImages = (seller.storeProfiles || []).reduce(
      (sum, store) => sum + (store.gallery?.length || 0),
      0,
    );
    const totalImageUsage = (usage.images || 0) + storeGalleryImages;
    const limit = Math.max(
      0,
      Number(seller.subscriptionPlan?.totalMarketplaceImages || 0),
    );
    const subscriptionIsActive =
      seller.subscriptionStatus === "active" &&
      (!seller.subscriptionExpiresAt ||
        new Date(seller.subscriptionExpiresAt) >= new Date());
    const displayStatus =
      seller.status === "suspended"
        ? "Suspended"
        : seller.status === "approved" && seller.subscriptionStatus === "paused"
          ? "Paused"
          : seller.status === "approved" && seller.isStoreVisible === false
            ? "Visibility off"
            : seller.status === "approved" && subscriptionIsActive
              ? "Active"
              : seller.status === "approved"
                ? "Approved"
                : seller.status === "rejected"
                  ? "Rejected"
                  : "Pending";
    return {
      id: seller._id,
      businessName: seller.businessName,
      category: seller.category,
      ownerName: seller.owner?.name || "",
      ownerEmail: seller.owner?.email || "",
      status: seller.status,
      displayStatus,
      stores: (seller.storeProfiles || []).filter(
        (store) => store.isActive !== false,
      ).length,
      storeLimit: Number(seller.subscriptionPlan?.storeLimit || 1),
      reviews: reviews.get(String(seller._id)) || 0,
      subscriptionStatus: seller.subscriptionStatus,
      isStoreVisible: seller.isStoreVisible !== false,
      subscriptionExpiresAt: seller.subscriptionExpiresAt,
      planName: seller.subscriptionPlan?.name || "No package",
      productLimit: Number(seller.subscriptionPlan?.productListingLimit || 0),
      products: usage.products || 0,
      publishedProducts: usage.published || 0,
      marketplaceImages: totalImageUsage,
      productImages: usage.images || 0,
      storeGalleryImages,
      freeBrandingImages:
        Number(Boolean(seller.storeLogo?.publicId)) +
        Number(Boolean(seller.storeBanner?.publicId)),
      imageLimit: limit,
      views: usage.views || 0,
      likes: usage.likes || 0,
      bookmarks: usage.bookmarks || 0,
      shares: usage.shares || 0,
      openReports: reports.get(String(seller._id)) || 0,
      createdAt: seller.createdAt,
    };
  });
  res.status(200).json({
    status: "success",
    data: {
      summary: {
        totalSellers: totals[0],
        approvedSellers: totals[1],
        suspendedSellers: totals[2],
        openReports: totals[3],
        totalStores: sellers.reduce((n, s) => n + s.stores, 0),
        totalProducts: sellers.reduce((n, s) => n + s.products, 0),
        totalReviews: sellers.reduce((n, s) => n + s.reviews, 0),
        totalMarketplaceImages: sellers.reduce(
          (n, s) => n + s.marketplaceImages,
          0,
        ),
      },
      sellers,
    },
  });
});
