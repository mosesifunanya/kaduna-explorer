const SavedItem = require("../models/savedItemModel");
const Favorite = require("../models/favoriteModel");
const EventFavorite = require("../models/eventFavoriteModel");
const catchAsync = require("../utils/catchAsync");
const {
  saveUnifiedItem,
  migrateLegacyProductBookmarks,
} = require("../utils/savedItems");

const fallbackItem = (saved) => ({
  _id: String(saved.targetId),
  name: saved.snapshot?.name || "Saved item",
  description: saved.snapshot?.description || "",
  category: saved.snapshot?.category || "",
  price: saved.snapshot?.price ?? 0,
  discountPrice: saved.snapshot?.discountPrice ?? null,
  images: saved.snapshot?.imageUrl ? [{ url: saved.snapshot.imageUrl }] : [],
  isUnavailable: true,
  savedItemType: saved.type,
});

exports.getMySavedItems = catchAsync(async (req, res) => {
  const userId = req.user._id;

  // One-time, idempotent migration from the legacy destination, event and
  // Marketplace bookmark collections into the unified SavedItem collection.
  const [legacyDestinations, legacyEvents] = await Promise.all([
    Favorite.find({ user: userId }).populate("destination"),
    EventFavorite.find({ user: userId }).populate("event"),
  ]);
  await Promise.all([
    ...legacyDestinations
      .filter((item) => item.destination)
      .map((item) => saveUnifiedItem(userId, "destination", item.destination)),
    ...legacyEvents
      .filter((item) => item.event)
      .map((item) => saveUnifiedItem(userId, "event", item.event)),
    migrateLegacyProductBookmarks(userId),
  ]);

  const filter = { user: userId };
  if (["destination", "event", "product"].includes(req.query.type)) {
    filter.type = req.query.type;
  }
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50));
  const [saved, total] = await Promise.all([
    SavedItem.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate("destination")
      .populate("event")
      .populate({
        path: "product",
        populate: {
          path: "seller",
          select:
            "businessName city status isStoreVisible subscriptionStatus subscriptionExpiresAt subscriptionTransitionEndsAt",
        },
      })
      .lean(),
    SavedItem.countDocuments(filter),
  ]);

  const items = saved.map((entry) => {
    const target = entry[entry.type] || null;
    let isAvailable = Boolean(target);
    if (entry.type === "destination" && target) {
      isAvailable = target.isPublished !== false;
    } else if (entry.type === "event" && target) {
      const retentionCutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
      isAvailable =
        target.isPublished !== false &&
        (!target.endDate || new Date(target.endDate) >= retentionCutoff);
    } else if (entry.type === "product" && target) {
      const seller = target.seller;
      const subscriptionAvailable =
        seller?.subscriptionStatus === "active"
          ? new Date(seller.subscriptionExpiresAt) > new Date()
          : seller?.subscriptionStatus === "expired" &&
            new Date(seller.subscriptionTransitionEndsAt) > new Date();
      isAvailable =
        target.status === "published" &&
        target.availability !== "out_of_stock" &&
        seller?.status === "approved" &&
        seller?.isStoreVisible !== false &&
        subscriptionAvailable;
    }
    return {
      _id: String(entry._id),
      type: entry.type,
      targetId: String(entry.targetId),
      createdAt: entry.createdAt,
      availability: isAvailable ? "available" : "unavailable",
      isAvailable,
      item: target || fallbackItem(entry),
      snapshot: entry.snapshot,
    };
  });

  res.status(200).json({
    status: "success",
    results: items.length,
    data: {
      items,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    },
  });
});
