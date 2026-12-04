const cloudinary = require("../config/cloudinary");
const MarketplaceProduct = require("../models/marketplaceProductModel");
const MarketplaceSeller = require("../models/marketplaceSellerModel");
const Destination = require("../models/destinationModel");
const Event = require("../models/eventModel");

/**
 * Remove a Cloudinary image only after the database no longer references it.
 * Marketplace assets are checked against seller branding/galleries and products;
 * destination/event references are checked as a cross-module safety guard.
 */
exports.destroyCloudinaryAssetIfUnreferenced = async (asset, options = {}) => {
  const publicId = String(asset?.publicId || "");
  if (!publicId) return { deleted: false, reason: "missing_public_id" };

  const [productRef, sellerRef, destinationRef, eventRef] = await Promise.all([
    MarketplaceProduct.exists({ "images.publicId": publicId }),
    MarketplaceSeller.exists({
      $or: [
        { "storeLogo.publicId": publicId },
        { "storeBanner.publicId": publicId },
        { "storeProfiles.gallery.publicId": publicId },
        { "verificationPhotos.publicId": publicId },
      ],
    }),
    Destination.exists({
      $or: [{ "images.publicId": publicId }, { coverImagePublicId: publicId }],
    }),
    Event.exists({
      $or: [{ "images.publicId": publicId }, { coverImagePublicId: publicId }],
    }),
  ]);

  if (productRef || sellerRef || destinationRef || eventRef)
    return { deleted: false, reason: "still_referenced" };

  try {
    const result = await cloudinary.uploader.destroy(publicId, {
      resource_type: options.resourceType || asset.resourceType || "image",
      type: options.type || asset.type || "upload",
      invalidate: true,
    });
    return { deleted: result?.result === "ok", result: result?.result };
  } catch (error) {
    console.error("Cloudinary orphan cleanup failed:", publicId, error.message);
    return { deleted: false, reason: "cleanup_failed" };
  }
};
