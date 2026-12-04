const SavedItem = require("../models/savedItemModel");
const MarketplaceProductEngagement = require("../models/marketplaceProductEngagementModel");

const snapshotFor = (type, document) => {
  if (!document) return {};
  const imageUrl =
    type === "product"
      ? document.images?.[document.coverImage || 0]?.url ||
        document.images?.[0]?.url ||
        ""
      : document.coverImage?.url ||
        document.images?.[0]?.url ||
        document.image?.url ||
        "";
  const name =
    document.name || document.title || document.businessName || "Saved item";
  const href =
    type === "product"
      ? `/marketplace/products/${document._id}`
      : type === "event"
        ? `/events/${document.slug || document._id}`
        : `/destinations/${document.slug || document._id}`;
  return {
    name: String(name).slice(0, 180),
    description: String(
      document.shortDescription || document.description || "",
    ).slice(0, 500),
    imageUrl: String(imageUrl || ""),
    category: String(document.category || "").slice(0, 80),
    href,
    price: Number.isFinite(Number(document.price))
      ? Number(document.price)
      : null,
    discountPrice: Number.isFinite(Number(document.discountPrice))
      ? Number(document.discountPrice)
      : null,
    sellerName: String(document.seller?.businessName || "").slice(0, 120),
  };
};

exports.buildSavedItemSnapshot = snapshotFor;

exports.saveUnifiedItem = async (userId, type, document) => {
  if (!userId || !document?._id) return null;
  const referenceField = type;
  const filter = { user: userId, type, targetId: document._id };
  try {
    return await SavedItem.findOneAndUpdate(
      filter,
      {
        $setOnInsert: {
          user: userId,
          type,
          targetId: document._id,
          [referenceField]: document._id,
          snapshot: snapshotFor(type, document),
          availability: "available",
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
  } catch (error) {
    if (error.code === 11000) return SavedItem.findOne(filter);
    throw error;
  }
};

exports.removeUnifiedItem = async (userId, type, targetId) =>
  SavedItem.findOneAndDelete({ user: userId, type, targetId });

exports.migrateLegacyProductBookmarks = async (userId) => {
  const legacy = await MarketplaceProductEngagement.find({
    user: userId,
    type: "bookmark",
  }).populate("product");
  if (!legacy.length) return;
  for (const entry of legacy) {
    if (entry.product?._id) {
      await exports.saveUnifiedItem(userId, "product", entry.product);
    }
  }
  await MarketplaceProductEngagement.deleteMany({
    user: userId,
    type: "bookmark",
  });
};
