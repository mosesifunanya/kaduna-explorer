const MarketplaceMoodCategory = require("../models/marketplaceMoodCategoryModel");
const MarketplaceMoodCategoryConfig = require("../models/marketplaceMoodCategoryConfigModel");
const cloudinary = require("../config/cloudinary");
const AppError = require("../utils/appError");
const { readCloudinaryAsset } = require("../utils/cloudinaryAsset");
const catchAsync = require("../utils/catchAsync");

const DEFAULT_CATEGORIES = [
  ["Fashion", "Clothing & accessories"],
  ["Electronics", "Phones & gadgets"],
  ["Home & living", "Make your space yours"],
  ["Beauty", "Care & cosmetics"],
  ["Food & groceries", "Fresh local picks"],
  ["Arts & crafts", "Made with care"],
  ["Weddings & events", "Plan every special moment"],
  ["Wedding planning", "Planners & coordinators"],
  ["Reception & venues", "Halls, gardens & spaces"],
  ["Bands & entertainment", "Live bands, DJs & MCs"],
  ["Baking & cakes", "Cakes, pastries & desserts"],
  ["Catering services", "Food, drinks & catering"],
  ["Event decoration", "Decor, styling & rentals"],
  ["Photography & video", "Capture every moment"],
  ["Bridal & groom fashion", "Wedding outfits & styling"],
  ["Sports & fitness", "Move and play"],
  ["Books & stationery", "Read, learn & create"],
  ["Automotive", "Parts & accessories"],
  ["Kids & toys", "Little things they love"],
  ["Health & wellness", "Everyday wellbeing"],
  ["Services", "Skilled local professionals"],
  ["Jewellery", "Finishing touches"],
  ["Gifts", "Something thoughtful"],
  ["Other", "Find something not listed"],
];

const slugify = (value) =>
  String(value || "")
    .toLowerCase()
    .trim()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
const parseBoolean = (value, fallback = true) =>
  value === undefined
    ? fallback
    : value === true || value === "true" || value === "1";

async function seedDefaultCategories() {
  const marker = await MarketplaceMoodCategoryConfig.findOneAndUpdate(
    { key: "default-mood-categories-v1" },
    { $setOnInsert: { key: "default-mood-categories-v1" } },
    { upsert: true, new: false },
  );
  if (marker) return;
  await MarketplaceMoodCategory.bulkWrite(
    DEFAULT_CATEGORIES.map(([name, description], index) => ({
      updateOne: {
        filter: { slug: slugify(name) },
        update: {
          $setOnInsert: {
            name,
            description,
            slug: slugify(name),
            displayOrder: index,
            isActive: true,
          },
        },
        upsert: true,
      },
    })),
    { ordered: false },
  );
}

const removeCloudinaryImage = async (publicId) => {
  if (!publicId) return { result: "not found" };

  const result = await cloudinary.uploader.destroy(publicId, {
    resource_type: "image",
    invalidate: true,
  });

  if (!result || !["ok", "not found"].includes(result.result)) {
    throw new Error(`Cloudinary did not confirm deletion for ${publicId}.`);
  }

  return result;
};

const uploadImage = (file) =>
  new Promise((resolve, reject) => {
    if (!file?.buffer?.length)
      return reject(new AppError("Please choose a category cover image.", 400));
    cloudinary.uploader
      .upload_stream(
        {
          folder: "kaduna-explorer/marketplace/mood-categories",
          resource_type: "image",
          transformation: [
            { width: 1000, height: 1000, crop: "limit" },
            { quality: "auto", fetch_format: "auto" },
          ],
        },
        (error, result) => {
          if (error) return reject(error);
          if (!result?.secure_url || !result?.public_id)
            return reject(new Error("Cloudinary image upload failed."));
          resolve({
            url: result.secure_url,
            publicId: result.public_id,
            alt: file.originalname || "Marketplace category",
          });
        },
      )
      .end(file.buffer);
  });

exports.getPublicMoodCategories = catchAsync(async (req, res) => {
  await seedDefaultCategories();
  const categories = await MarketplaceMoodCategory.find({ isActive: true })
    .select("name slug description image displayOrder")
    .sort({ displayOrder: 1, name: 1 })
    .lean();
  res.set(
    "Cache-Control",
    "no-store, no-cache, must-revalidate, proxy-revalidate",
  );
  res.set("Pragma", "no-cache");
  res.set("Expires", "0");
  res.status(200).json({
    status: "success",
    results: categories.length,
    data: { categories },
  });
});

exports.getAdminMoodCategories = catchAsync(async (req, res) => {
  await seedDefaultCategories();
  const categories = await MarketplaceMoodCategory.find().sort({
    displayOrder: 1,
    name: 1,
  });
  res.set("Cache-Control", "private, no-store");
  res.status(200).json({
    status: "success",
    results: categories.length,
    data: { categories },
  });
});

exports.createMoodCategory = catchAsync(async (req, res, next) => {
  const name = String(req.body.name || "").trim();
  if (!name) return next(new AppError("Category name is required.", 400));
  if (!req.file && !req.body.imageAsset)
    return next(new AppError("Please upload a category cover image.", 400));
  const image = req.body.imageAsset
    ? readCloudinaryAsset(
        req.body.imageAsset,
        "kaduna-explorer/marketplace/mood-categories",
        { required: true },
      )
    : await uploadImage(req.file);
  try {
    const category = await MarketplaceMoodCategory.create({
      name,
      slug: `${slugify(name)}-${Date.now().toString(36)}`,
      description: req.body.description || "",
      image: image || undefined,
      displayOrder: Number(req.body.displayOrder || 0),
      isActive: parseBoolean(req.body.isActive),
      createdBy: req.user._id,
      updatedBy: req.user._id,
    });
    res.status(201).json({ status: "success", data: { category } });
  } catch (error) {
    if (image?.publicId)
      await cloudinary.uploader.destroy(image.publicId).catch(() => {});
    if (error.code === 11000)
      return next(
        new AppError("A category with this name already exists.", 409),
      );
    return next(error);
  }
});

exports.updateMoodCategory = catchAsync(async (req, res, next) => {
  const category = await MarketplaceMoodCategory.findById(req.params.id);
  if (!category) return next(new AppError("Mood category was not found.", 404));
  const allowed = ["name", "description", "displayOrder"];
  allowed.forEach((field) => {
    if (req.body[field] !== undefined)
      category[field] =
        field === "displayOrder"
          ? Number(req.body[field])
          : String(req.body[field]).trim();
  });
  if (req.body.isActive !== undefined)
    category.isActive = parseBoolean(req.body.isActive);
  if (req.body.name !== undefined)
    category.slug = `${slugify(req.body.name)}-${category._id.toString().slice(-6)}`;
  let newImage;
  if (req.file || req.body.imageAsset)
    newImage = req.body.imageAsset
      ? readCloudinaryAsset(
          req.body.imageAsset,
          "kaduna-explorer/marketplace/mood-categories",
          { required: true },
        )
      : await uploadImage(req.file);
  const oldPublicId = category.image?.publicId;
  if (newImage) category.image = newImage;
  category.updatedBy = req.user._id;

  try {
    await category.save();
  } catch (error) {
    if (newImage?.publicId) {
      await removeCloudinaryImage(newImage.publicId).catch((cleanupError) =>
        console.error(
          "Could not clean up an uncommitted mood image:",
          cleanupError.message,
        ),
      );
    }
    throw error;
  }

  let cleanupWarning = "";
  if (newImage && oldPublicId) {
    try {
      await removeCloudinaryImage(oldPublicId);
    } catch (error) {
      cleanupWarning =
        "The new image was saved, but the previous image could not be deleted from Cloudinary. Please retry cleanup.";
      console.error("Could not remove replaced mood image:", error.message);
    }
  }

  res.status(200).json({
    status: "success",
    data: { category },
    ...(cleanupWarning ? { cleanupWarning } : {}),
  });
});

exports.deleteMoodCategory = catchAsync(async (req, res, next) => {
  const category = await MarketplaceMoodCategory.findById(req.params.id);
  if (!category) return next(new AppError("Mood category was not found.", 404));

  // Delete the Cloudinary asset first. If deletion fails, retain the database
  // record so the admin can retry without creating an orphaned image.
  try {
    await removeCloudinaryImage(category.image?.publicId);
  } catch (error) {
    console.error("Could not remove mood image:", error.message);
    return next(
      new AppError(
        "The category image could not be deleted from Cloudinary. The category was kept; please retry.",
        502,
      ),
    );
  }

  await category.deleteOne();
  res.status(204).json({ status: "success" });
});
