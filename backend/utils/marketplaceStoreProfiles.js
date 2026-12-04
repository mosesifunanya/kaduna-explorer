const MarketplaceSeller = require("../models/marketplaceSellerModel");
const MarketplaceProduct = require("../models/marketplaceProductModel");

const slugify = (value = "") =>
  String(value)
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 90) || "kaduna-store";

exports.ensureDefaultStoreProfile = async (seller) => {
  if (!seller) return null;
  if (!Array.isArray(seller.storeProfiles)) seller.storeProfiles = [];
  let store = seller.storeProfiles.find((item) => item.isDefault);
  if (!store) store = seller.storeProfiles[0];
  let shouldMigrateProducts = false;

  if (!store) {
    shouldMigrateProducts = true;
    const suffix = String(seller._id).slice(-7).toLowerCase();
    seller.storeProfiles.push({
      name: seller.businessName,
      slug: `${slugify(seller.businessName)}-${suffix}`,
      description: seller.businessDescription,
      category: seller.category,
      address: seller.address,
      city: seller.city || "Kaduna",
      lga: seller.lga || "",
      location: seller.location,
      isDefault: true,
      isActive: true,
    });
    await seller.save();
    store = seller.storeProfiles[seller.storeProfiles.length - 1];
  } else if (!store.isDefault) {
    store.isDefault = true;
    shouldMigrateProducts = true;
    await seller.save();
  }

  // Legacy products created before store profiles are attached to the default store.
  if (shouldMigrateProducts) {
    await MarketplaceProduct.updateMany(
      {
        seller: seller._id,
        $or: [{ storeId: null }, { storeId: { $exists: false } }],
      },
      { $set: { storeId: store._id } },
    );
  }
  return store;
};

exports.slugifyMarketplaceStore = slugify;
