const mongoose = require("mongoose");
const MarketplaceProduct = require("../models/marketplaceProductModel");
const MarketplaceProductEngagement = require("../models/marketplaceProductEngagementModel");
const SavedItem = require("../models/savedItemModel");
const AppError = require("../utils/appError");
const catchAsync = require("../utils/catchAsync");
const {
  removeUnifiedItem,
  migrateLegacyProductBookmarks,
  buildSavedItemSnapshot,
} = require("../utils/savedItems");

const getProduct = async (productId, next, requirePublished = true) => {
  if (!mongoose.isValidObjectId(productId)) {
    next(new AppError("Please provide a valid product ID.", 400));
    return null;
  }
  const product = await MarketplaceProduct.findById(productId).populate(
    "seller",
    "status isStoreVisible subscriptionStatus subscriptionExpiresAt subscriptionTransitionEndsAt",
  );
  if (!product) {
    next(new AppError("Product not found.", 404));
    return null;
  }
  if (requirePublished) {
    const subscriptionAvailable =
      (product.seller?.subscriptionStatus === "active" &&
        new Date(product.seller.subscriptionExpiresAt) > new Date()) ||
      (product.seller?.subscriptionStatus === "expired" &&
        new Date(product.seller.subscriptionTransitionEndsAt) > new Date());
    if (
      product.status !== "published" ||
      product.availability === "out_of_stock" ||
      product.seller?.status !== "approved" ||
      product.seller?.isStoreVisible === false ||
      !subscriptionAvailable
    ) {
      next(
        new AppError(
          "This product is not currently available for engagement.",
          404,
        ),
      );
      return null;
    }
  }
  return product;
};

const addLike = catchAsync(async (req, res, next) => {
  const product = await getProduct(req.params.id, next);
  if (!product) return;
  try {
    const engagement = await MarketplaceProductEngagement.create({
      product: product._id,
      user: req.user._id,
      type: "like",
    });
    const updated = await MarketplaceProduct.findByIdAndUpdate(
      product._id,
      { $inc: { likeCount: 1 } },
      { new: true },
    ).select("likeCount");
    return res.status(201).json({
      status: "success",
      data: {
        active: true,
        likeCount: updated?.likeCount || 0,
        createdAt: engagement.createdAt,
      },
    });
  } catch (error) {
    if (error.code === 11000)
      return res.status(200).json({
        status: "success",
        data: { active: true, likeCount: product.likeCount || 0 },
      });
    throw error;
  }
});

const removeLike = catchAsync(async (req, res, next) => {
  const product = await getProduct(req.params.id, next, false);
  if (!product) return;
  const removed = await MarketplaceProductEngagement.findOneAndDelete({
    product: product._id,
    user: req.user._id,
    type: "like",
  });
  if (removed) {
    await MarketplaceProduct.updateOne(
      { _id: product._id, likeCount: { $gt: 0 } },
      { $inc: { likeCount: -1 } },
    );
  }
  const updated = await MarketplaceProduct.findById(product._id).select(
    "likeCount",
  );
  return res.status(200).json({
    status: "success",
    data: { active: false, likeCount: updated?.likeCount || 0 },
  });
});

exports.addLike = addLike;
exports.removeLike = removeLike;

exports.addBookmark = catchAsync(async (req, res, next) => {
  const product = await getProduct(req.params.id, next);
  if (!product) return;
  try {
    await SavedItem.create({
      user: req.user._id,
      type: "product",
      targetId: product._id,
      product: product._id,
      snapshot: buildSavedItemSnapshot("product", product),
      availability: "available",
    });
    const updated = await MarketplaceProduct.findByIdAndUpdate(
      product._id,
      { $inc: { bookmarkCount: 1 } },
      { new: true },
    ).select("bookmarkCount");
    return res.status(201).json({
      status: "success",
      data: { active: true, bookmarkCount: updated?.bookmarkCount || 0 },
    });
  } catch (error) {
    if (error.code === 11000)
      return res.status(200).json({
        status: "success",
        data: { active: true, bookmarkCount: product.bookmarkCount || 0 },
      });
    throw error;
  }
});

exports.removeBookmark = catchAsync(async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id))
    return next(new AppError("Please provide a valid product ID.", 400));
  await migrateLegacyProductBookmarks(req.user._id);
  const removed = await removeUnifiedItem(
    req.user._id,
    "product",
    req.params.id,
  );
  if (!removed) return next(new AppError("Saved product not found.", 404));
  const product = await MarketplaceProduct.findById(removed.targetId);
  if (product) {
    product.bookmarkCount = Math.max(0, Number(product.bookmarkCount || 0) - 1);
    await product.save();
  }
  return res.status(200).json({
    status: "success",
    data: { active: false, bookmarkCount: product?.bookmarkCount || 0 },
  });
});

exports.getMyProductEngagement = catchAsync(async (req, res, next) => {
  const product = await getProduct(req.params.id, next, false);
  if (!product) return;
  await migrateLegacyProductBookmarks(req.user._id);
  const [liked, bookmarked] = await Promise.all([
    MarketplaceProductEngagement.exists({
      product: product._id,
      user: req.user._id,
      type: "like",
    }),
    SavedItem.exists({
      user: req.user._id,
      type: "product",
      targetId: product._id,
    }),
  ]);
  return res.status(200).json({
    status: "success",
    data: { liked: Boolean(liked), bookmarked: Boolean(bookmarked) },
  });
});

exports.getMySavedProducts = catchAsync(async (req, res) => {
  await migrateLegacyProductBookmarks(req.user._id);
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const filter = { user: req.user._id, type: "product" };
  const [records, total] = await Promise.all([
    SavedItem.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate({
        path: "product",
        populate: {
          path: "seller",
          select:
            "businessName city address status isStoreVisible subscriptionStatus subscriptionExpiresAt subscriptionTransitionEndsAt",
        },
      })
      .lean(),
    SavedItem.countDocuments(filter),
  ]);
  const products = records.map((record) => {
    const product = record.product;
    if (!product) {
      return {
        _id: String(record.targetId),
        name: record.snapshot?.name || "Unavailable product",
        description: record.snapshot?.description || "",
        category: record.snapshot?.category || "",
        images: record.snapshot?.imageUrl
          ? [{ url: record.snapshot.imageUrl }]
          : [],
        price: record.snapshot?.price ?? 0,
        discountPrice: record.snapshot?.discountPrice ?? null,
        seller: {
          businessName: record.snapshot?.sellerName || "Kaduna seller",
        },
        isAvailable: false,
        isUnavailable: true,
        bookmarkCreatedAt: record.createdAt,
      };
    }
    const seller = product.seller;
    const subscriptionAvailable =
      (seller?.subscriptionStatus === "active" &&
        new Date(seller.subscriptionExpiresAt) > new Date()) ||
      (seller?.subscriptionStatus === "expired" &&
        new Date(seller.subscriptionTransitionEndsAt) > new Date());
    const isAvailable =
      product.status === "published" &&
      product.availability !== "out_of_stock" &&
      seller?.status === "approved" &&
      seller?.isStoreVisible !== false &&
      subscriptionAvailable;
    return {
      ...product,
      isAvailable,
      isUnavailable: !isAvailable,
      bookmarkCreatedAt: record.createdAt,
    };
  });
  return res.status(200).json({
    status: "success",
    results: products.length,
    data: {
      products,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    },
  });
});

exports.recordProductShare = catchAsync(async (req, res, next) => {
  const product = await getProduct(req.params.id, next);
  if (!product) return;
  const updated = await MarketplaceProduct.findOneAndUpdate(
    { _id: product._id, status: "published" },
    { $inc: { shareCount: 1 } },
    { new: true },
  ).select("shareCount");
  return res.status(200).json({
    status: "success",
    data: { shareCount: updated?.shareCount || 0 },
  });
});
