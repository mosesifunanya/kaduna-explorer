const MarketplaceAdvertisement = require("../models/marketplaceAdvertisementModel");
const cloudinary = require("../config/cloudinary");
const AppError = require("../utils/appError");
const { readCloudinaryAsset } = require("../utils/cloudinaryAsset");
const catchAsync = require("../utils/catchAsync");

const uploadImage = (file) =>
  new Promise((resolve, reject) => {
    if (!file?.buffer)
      return reject(new AppError("Please upload an advertisement image.", 400));
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "kaduna-explorer/marketplace/advertisements",
        resource_type: "image",
      },
      (error, result) => {
        if (error) return reject(error);
        if (!result?.secure_url || !result?.public_id)
          return reject(
            new Error("Cloudinary returned an invalid image response."),
          );
        resolve({
          url: result.secure_url,
          publicId: result.public_id,
          alt: file.originalname || "",
        });
      },
    );
    stream.end(file.buffer);
  });

const removeImage = async (publicId) => {
  if (!publicId) return;
  await cloudinary.uploader.destroy(publicId, { resource_type: "image" });
};

const removeImages = async (items = []) => {
  const publicIds = [
    ...new Set(items.map((item) => item?.publicId).filter(Boolean)),
  ];
  await Promise.all(
    publicIds.map((publicId) => removeImage(publicId).catch(() => {})),
  );
};

const readImageAssets = (assets) => {
  if (!Array.isArray(assets) || assets.length < 1 || assets.length > 3) {
    throw new AppError("Upload between 1 and 3 advert images.", 400);
  }
  return assets.map((asset) =>
    readCloudinaryAsset(asset, "kaduna-explorer/marketplace/advertisements", {
      required: true,
    }),
  );
};

const parseBoolean = (value, fallback = false) => {
  if (value === undefined) return fallback;
  return value === true || value === "true";
};

const parsePalette = (value) => {
  if (!value) return undefined;
  let palette = value;
  if (typeof value === "string") {
    try {
      palette = JSON.parse(value);
    } catch {
      throw new AppError("Invalid advert colour palette.", 400);
    }
  }
  if (!palette || typeof palette !== "object" || Array.isArray(palette)) {
    throw new AppError("Invalid advert colour palette.", 400);
  }
  const fields = [
    "background",
    "secondary",
    "foreground",
    "accent",
    "accentForeground",
  ];
  const normalized = {};
  for (const field of fields) {
    if (palette[field] === undefined) continue;
    const color = String(palette[field]).trim();
    if (!/^#[0-9a-f]{6}$/i.test(color)) {
      throw new AppError(
        "Advert palette colours must be valid 6-digit hex values.",
        400,
      );
    }
    normalized[field] = color;
  }
  return normalized;
};

const validateTargetUrl = (value) => {
  const target = String(value || "/marketplace/products").trim();
  if (target.startsWith("/") && !target.startsWith("//")) return target;
  try {
    const url = new URL(target);
    if (["https:", "http:"].includes(url.protocol)) return url.toString();
  } catch {}
  throw new AppError(
    "Enter a valid website URL or an internal Kaduna Explorer path.",
    400,
  );
};

exports.getActiveAdvertisements = catchAsync(async (req, res) => {
  const now = new Date();
  const placement =
    req.query.placement === "store_directory" ? "store_directory" : "homepage";
  const placementFilter =
    placement === "homepage"
      ? { $or: [{ placement: "homepage" }, { placement: { $exists: false } }] }
      : { placement };
  const advertisements = await MarketplaceAdvertisement.find({
    ...placementFilter,
    isActive: true,
    startsAt: { $lte: now },
    $and: [{ $or: [{ endsAt: null }, { endsAt: { $gt: now } }] }],
  })
    .select(
      "title eyebrow description eventStartDate eventEndDate eventStartTime eventEndTime eventVenue showEventDetails buttonText targetUrl placement openInNewTab image images isFeatured displayOrder palette",
    )
    .sort({ isFeatured: -1, displayOrder: 1, createdAt: -1 })
    .lean();

  res.status(200).json({
    status: "success",
    results: advertisements.length,
    data: { advertisements },
  });
});

exports.trackAdvertisementEvent = catchAsync(async (req, res, next) => {
  const field =
    req.body?.event === "click"
      ? "clicks"
      : req.body?.event === "impression"
        ? "impressions"
        : null;
  if (!field)
    return next(new AppError("A valid advert event is required.", 400));
  const advert = await MarketplaceAdvertisement.findOneAndUpdate(
    {
      _id: req.params.id,
      isActive: true,
      $or: [{ endsAt: null }, { endsAt: { $gt: new Date() } }],
    },
    { $inc: { [field]: 1 } },
    { new: true, projection: "_id" },
  );
  if (!advert) return next(new AppError("Advertisement was not found.", 404));
  res.status(204).json({ status: "success" });
});

exports.getAdminAdvertisements = catchAsync(async (req, res) => {
  const advertisements = await MarketplaceAdvertisement.find().sort({
    createdAt: -1,
  });
  res.status(200).json({
    status: "success",
    results: advertisements.length,
    data: { advertisements },
  });
});

exports.createAdvertisement = catchAsync(async (req, res) => {
  const images = Array.isArray(req.body.imageAssets)
    ? readImageAssets(req.body.imageAssets)
    : req.body.imageAsset
      ? readImageAssets([req.body.imageAsset])
      : [await uploadImage(req.file)];
  const image = images[0];
  try {
    const advertisement = await MarketplaceAdvertisement.create({
      title: req.body.title,
      eyebrow: req.body.eyebrow,
      description: req.body.description,
      eventStartDate: String(req.body.eventStartDate || "").trim(),
      eventEndDate: String(req.body.eventEndDate || "").trim(),
      eventStartTime: String(req.body.eventStartTime || "").trim(),
      eventEndTime: String(req.body.eventEndTime || "").trim(),
      eventVenue: String(req.body.eventVenue || "").trim(),
      showEventDetails: parseBoolean(req.body.showEventDetails, true),
      buttonText: req.body.buttonText,
      targetUrl: validateTargetUrl(req.body.targetUrl),
      placement:
        req.body.placement === "store_directory"
          ? "store_directory"
          : "homepage",
      openInNewTab: parseBoolean(req.body.openInNewTab),
      startsAt: req.body.startsAt || new Date(),
      endsAt: req.body.endsAt || null,
      isActive: parseBoolean(req.body.isActive, true),
      isFeatured: parseBoolean(req.body.isFeatured),
      displayOrder: Number(req.body.displayOrder || 0),
      image,
      images,
      palette: parsePalette(req.body.palette),
      expiredAt: null,
      deleteAfter: null,
      createdBy: req.user.id,
    });
    res.status(201).json({ status: "success", data: { advertisement } });
  } catch (error) {
    await removeImages(images);
    throw error;
  }
});

exports.updateAdvertisement = catchAsync(async (req, res, next) => {
  const advertisement = await MarketplaceAdvertisement.findById(req.params.id);
  if (!advertisement)
    return next(new AppError("Advertisement was not found.", 404));
  const originalRecoveryDeadline =
    advertisement.deleteAfter ||
    (advertisement.endsAt
      ? new Date(new Date(advertisement.endsAt).getTime() + 5 * 60 * 60 * 1000)
      : null);

  const updates = [
    "title",
    "eyebrow",
    "description",
    "eventStartDate",
    "eventEndDate",
    "eventStartTime",
    "eventEndTime",
    "eventVenue",
    "buttonText",
    "startsAt",
    "endsAt",
    "displayOrder",
    "placement",
  ];
  for (const field of updates) {
    if (req.body[field] !== undefined) {
      if (field === "endsAt" && req.body[field] === "")
        advertisement[field] = null;
      else if (field === "startsAt" && req.body[field] === "") continue;
      else if (
        [
          "eventStartDate",
          "eventEndDate",
          "eventStartTime",
          "eventEndTime",
          "eventVenue",
        ].includes(field)
      )
        advertisement[field] = String(req.body[field] || "").trim();
      else if (field === "placement")
        advertisement[field] =
          req.body[field] === "store_directory"
            ? "store_directory"
            : "homepage";
      else advertisement[field] = req.body[field];
    }
  }
  if (req.body.targetUrl !== undefined)
    advertisement.targetUrl = validateTargetUrl(req.body.targetUrl);
  if (req.body.palette !== undefined) {
    advertisement.palette = parsePalette(req.body.palette);
  }
  if (req.body.reactivate === "true" || req.body.reactivate === true) {
    if (originalRecoveryDeadline && originalRecoveryDeadline <= new Date()) {
      return next(
        new AppError(
          "The 5-hour recovery period has ended. This advert can no longer be reposted.",
          410,
        ),
      );
    }
    if (!req.body.endsAt || new Date(req.body.endsAt) <= new Date()) {
      return next(
        new AppError(
          "Choose a new future end date and time before reposting.",
          400,
        ),
      );
    }
    advertisement.isActive = true;
    advertisement.expiredAt = null;
    advertisement.deleteAfter = null;
    advertisement.startsAt = new Date();
  }
  for (const field of [
    "openInNewTab",
    "isActive",
    "isFeatured",
    "showEventDetails",
  ]) {
    if (req.body[field] !== undefined)
      advertisement[field] = parseBoolean(req.body[field]);
  }
  if (req.body.imageAssets || req.body.imageAsset || req.file) {
    const newImages = Array.isArray(req.body.imageAssets)
      ? readImageAssets(req.body.imageAssets)
      : req.body.imageAsset
        ? readImageAssets([req.body.imageAsset])
        : [await uploadImage(req.file)];
    const oldImages = advertisement.images?.length
      ? advertisement.images
      : advertisement.image
        ? [advertisement.image]
        : [];
    advertisement.images = newImages;
    advertisement.image = newImages[0];
    await advertisement.save();

    // Removing an image here only detaches it from this advertisement.
    // Keep the original Cloudinary asset untouched so it can be reused later.
    // Cloudinary cleanup for deleting the entire advertisement remains unchanged.
  } else {
    await advertisement.save();
  }
  res.status(200).json({ status: "success", data: { advertisement } });
});

exports.deleteAdvertisement = catchAsync(async (req, res, next) => {
  const advertisement = await MarketplaceAdvertisement.findByIdAndDelete(
    req.params.id,
  );
  if (!advertisement)
    return next(new AppError("Advertisement was not found.", 404));
  await removeImages(
    advertisement.images?.length
      ? advertisement.images
      : advertisement.image
        ? [advertisement.image]
        : [],
  );
  res.status(204).json({ status: "success", data: null });
});
