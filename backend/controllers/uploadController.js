const crypto = require("crypto");
const cloudinary = require("../config/cloudinary");
const AppError = require("../utils/appError");
const {
  destroyCloudinaryAssetIfUnreferenced,
} = require("../utils/cloudinaryCleanup");
const catchAsync = require("../utils/catchAsync");
const MarketplaceSeller = require("../models/marketplaceSellerModel");

const ADMIN_FOLDERS = new Set([
  "kaduna-explorer/destinations",
  "kaduna-explorer/events",
  "kaduna-explorer/event-banners",
  "kaduna-explorer/homepage",
  "kaduna-explorer/reviews",
  "kaduna-explorer/marketplace/advertisements",
  "kaduna-explorer/marketplace/mood-categories",
  "kaduna-explorer/marketplace/content",
]);
const USER_FOLDERS = new Set([
  "kaduna-explorer/users/profile",
  "kaduna-explorer/reviews",
]);
const SELLER_FOLDERS = new Set([
  "kaduna-explorer/marketplace/products",
  "kaduna-explorer/marketplace/stores",
  "kaduna-explorer/marketplace/store-branding",
]);
const VERIFICATION_FOLDER = "kaduna-explorer/marketplace/seller-verification";
const ALLOWED_FORMATS = new Set(["jpg", "jpeg", "png", "webp", "avif"]);

exports.createSignedUpload = catchAsync(async (req, res, next) => {
  const {
    folder,
    fileName,
    contentType,
    type: requestedType = "upload",
  } = req.body || {};
  const normalizedFolder = String(folder || "").replace(/^\/+|\/+$/g, "");
  let uploadFolder = normalizedFolder;
  let uploadType = "upload";
  if (normalizedFolder === VERIFICATION_FOLDER) {
    uploadFolder = `${VERIFICATION_FOLDER}/${req.user._id}`;
    uploadType = "authenticated";
  } else if (SELLER_FOLDERS.has(normalizedFolder)) {
    if (requestedType !== "upload")
      return next(
        new AppError(
          "This upload location only allows public image uploads.",
          403,
        ),
      );
    uploadFolder = `${normalizedFolder}/${req.user._id}`;
  } else if (requestedType !== "upload") {
    return next(
      new AppError(
        "This upload location does not allow private asset uploads.",
        403,
      ),
    );
  }
  const format = String(fileName || "")
    .split(".")
    .pop()
    .toLowerCase();

  if (!ALLOWED_FORMATS.has(format)) {
    return next(new AppError("Upload a JPG, PNG, WebP or AVIF image.", 400));
  }
  if (contentType && !/^image\/(jpeg|png|webp|avif)$/.test(contentType)) {
    return next(
      new AppError("Only supported image files can be uploaded.", 400),
    );
  }

  let authorizedFolder =
    (ADMIN_FOLDERS.has(normalizedFolder) && req.user.role === "admin") ||
    USER_FOLDERS.has(normalizedFolder) ||
    normalizedFolder === VERIFICATION_FOLDER;

  if (SELLER_FOLDERS.has(normalizedFolder)) {
    const seller = await MarketplaceSeller.findOne({
      owner: req.user._id,
    }).select("status subscriptionStatus subscriptionExpiresAt");
    const approved = seller?.status === "approved";
    const activeSubscription = Boolean(
      seller?.subscriptionStatus === "active" &&
      seller?.subscriptionExpiresAt &&
      new Date(seller.subscriptionExpiresAt) > new Date(),
    );
    // Custom logo/cover uploads are free for every approved seller. Product and
    // additional store-gallery uploads require an active subscription.
    authorizedFolder =
      approved &&
      (normalizedFolder === "kaduna-explorer/marketplace/store-branding" ||
        activeSubscription);
  }

  if (!authorizedFolder) {
    return next(
      new AppError(
        "You are not authorized to upload images to this location.",
        403,
      ),
    );
  }

  if (
    !process.env.CLOUDINARY_CLOUD_NAME ||
    !process.env.CLOUDINARY_API_KEY ||
    !process.env.CLOUDINARY_API_SECRET
  ) {
    return next(
      new AppError("Cloudinary is not configured on the server.", 503),
    );
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const publicId = `${crypto.randomUUID()}`;
  const paramsToSign = {
    folder: uploadFolder,
    public_id: publicId,
    timestamp,
    type: uploadType,
    overwrite: false,
  };
  const signature = cloudinary.utils.api_sign_request(
    paramsToSign,
    process.env.CLOUDINARY_API_SECRET,
  );

  res.status(200).json({
    status: "success",
    data: {
      cloudName: process.env.CLOUDINARY_CLOUD_NAME,
      apiKey: process.env.CLOUDINARY_API_KEY,
      timestamp,
      signature,
      folder: uploadFolder,
      publicId,
      resourceType: "image",
      type: uploadType,
    },
  });
});

exports.cleanupMyVerificationUploads = catchAsync(async (req, res) => {
  const assets = Array.isArray(req.body.assets) ? req.body.assets : [];
  if (assets.length > 2)
    throw new AppError(
      "You can clean up a maximum of 2 pending verification uploads.",
      400,
    );
  const prefix = `kaduna-explorer/marketplace/seller-verification/${req.user._id}/`;
  const results = await Promise.all(
    assets.map(async (asset) => {
      const publicId = String(asset?.publicId || "");
      if (!publicId.startsWith(prefix))
        return { deleted: false, reason: "not_owned" };
      return destroyCloudinaryAssetIfUnreferenced({
        publicId,
        type: "authenticated",
        resourceType: "image",
      });
    }),
  );
  res.status(200).json({ status: "success", data: { results } });
});

exports.cleanupMyMarketplaceUploads = catchAsync(async (req, res) => {
  const assets = Array.isArray(req.body.assets) ? req.body.assets : [];
  if (assets.length > 30)
    throw new AppError(
      "You can clean up a maximum of 30 pending uploads at a time.",
      400,
    );
  const userId = String(req.user._id);
  const allowedPrefixes = [
    `kaduna-explorer/marketplace/products/${userId}/`,
    `kaduna-explorer/marketplace/stores/${userId}/`,
    `kaduna-explorer/marketplace/store-branding/${userId}/`,
    `kaduna-explorer/marketplace/seller-verification/${userId}/`,
  ];
  const results = await Promise.all(
    assets.map(async (asset) => {
      const publicId = String(asset?.publicId || "");
      if (!allowedPrefixes.some((prefix) => publicId.startsWith(prefix)))
        return { deleted: false, reason: "not_owned" };
      return destroyCloudinaryAssetIfUnreferenced({
        publicId,
        type: asset.type || "upload",
        resourceType: "image",
      });
    }),
  );
  res.status(200).json({ status: "success", data: { results } });
});
