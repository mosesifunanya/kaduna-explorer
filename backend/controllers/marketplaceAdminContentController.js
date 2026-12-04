const cloudinary = require("../config/cloudinary");
const AppError = require("../utils/appError");
const { readCloudinaryAsset } = require("../utils/cloudinaryAsset");
const catchAsync = require("../utils/catchAsync");
const AdPlan = require("../models/marketplaceAdPlanModel");
const MoodCategory = require("../models/marketplaceMoodCategoryModel");

const uploadImage = (file, folder) =>
  new Promise((resolve, reject) => {
    if (!file?.buffer)
      return reject(new AppError("Please upload an image.", 400));
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: "image", quality: "auto", fetch_format: "auto" },
      (err, result) => {
        if (err) return reject(err);
        if (!result?.secure_url || !result?.public_id)
          return reject(new Error("Cloudinary image upload failed."));
        resolve({
          url: result.secure_url,
          publicId: result.public_id,
          alt: file.originalname || "",
        });
      },
    );
    stream.end(file.buffer);
  });
const removeImage = async (id) => {
  if (!id) return { result: "not found" };
  const result = await cloudinary.uploader.destroy(id, {
    resource_type: "image",
    invalidate: true,
  });
  if (!result || !["ok", "not found"].includes(result.result)) {
    throw new Error(`Cloudinary did not confirm image deletion for ${id}.`);
  }
  return result;
};
const parseBool = (v, fallback = false) =>
  v === undefined ? fallback : v === true || v === "true";
const normalizeSlug = (v) =>
  String(v || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

exports.getMoodCategories = catchAsync(async (_req, res) => {
  const categories = await MoodCategory.find({ isActive: true })
    .select("name slug description image displayOrder")
    .sort({ displayOrder: 1, name: 1 })
    .lean();
  // Mood imagery is admin-managed. Never let the browser/CDN retain an old
  // category list after an admin adds, replaces, hides or deletes a category.
  res.set(
    "Cache-Control",
    "private, no-store, no-cache, must-revalidate, proxy-revalidate",
  );
  res.set("Pragma", "no-cache");
  res.set("Expires", "0");
  res.status(200).json({
    status: "success",
    results: categories.length,
    data: { categories },
  });
});
exports.getAdminMoodCategories = catchAsync(async (_req, res) => {
  const categories = await MoodCategory.find()
    .sort({ displayOrder: 1, name: 1 })
    .lean();
  res.set("Cache-Control", "private, no-store");
  res.status(200).json({ status: "success", data: { categories } });
});
exports.createMoodCategory = catchAsync(async (req, res, next) => {
  const name = String(req.body.name || "").trim();
  const slug = normalizeSlug(req.body.slug || name);
  if (!name || !slug)
    return next(new AppError("Category name is required.", 400));
  const image = await uploadImage(
    req.file,
    "kaduna-explorer/marketplace/moods",
  );
  try {
    const category = await MoodCategory.create({
      name,
      slug,
      description: req.body.description || "",
      image: { ...image, alt: req.body.alt || image.alt },
      displayOrder: Number(req.body.displayOrder || 0),
      isActive: parseBool(req.body.isActive, true),
      createdBy: req.user.id,
      updatedBy: req.user.id,
    });
    res.status(201).json({ status: "success", data: { category } });
  } catch (error) {
    await removeImage(image.publicId).catch(() => {});
    if (error.code === 11000)
      return next(
        new AppError("A category with this name already exists.", 409),
      );
    throw error;
  }
});
exports.updateMoodCategory = catchAsync(async (req, res, next) => {
  const category = await MoodCategory.findById(req.params.id);
  if (!category) return next(new AppError("Mood category was not found.", 404));
  for (const field of ["name", "description", "displayOrder"])
    if (req.body[field] !== undefined)
      category[field] =
        field === "displayOrder"
          ? Number(req.body[field])
          : String(req.body[field]).trim();
  if (req.body.slug !== undefined || req.body.name !== undefined)
    category.slug = normalizeSlug(
      req.body.slug || req.body.name || category.name,
    );
  if (req.body.isActive !== undefined)
    category.isActive = parseBool(req.body.isActive);
  let cleanupWarning = "";
  if (req.file) {
    const nextImage = await uploadImage(
      req.file,
      "kaduna-explorer/marketplace/moods",
    );
    const previousId = category.image?.publicId;
    category.image = { ...nextImage, alt: req.body.alt || nextImage.alt };
    category.updatedBy = req.user.id;
    try {
      await category.save();
    } catch (error) {
      await removeImage(nextImage.publicId).catch(() => {});
      throw error;
    }
    // Keep the new database reference safe first; then remove the superseded
    // Cloudinary asset. Surface cleanup failure instead of silently hiding it.
    if (previousId) {
      try {
        await removeImage(previousId);
      } catch (error) {
        cleanupWarning =
          "The new image was saved, but the previous Cloudinary image could not be removed. Please retry cleanup.";
        console.error(
          "Marketplace mood image cleanup failed:",
          previousId,
          error.message,
        );
      }
    }
  } else {
    category.updatedBy = req.user.id;
    await category.save();
  }
  res.status(200).json({
    status: "success",
    data: { category },
    ...(cleanupWarning ? { cleanupWarning } : {}),
  });
});
exports.deleteMoodCategory = catchAsync(async (req, res, next) => {
  const category = await MoodCategory.findById(req.params.id);
  if (!category) return next(new AppError("Mood category was not found.", 404));
  // Delete from Cloudinary before deleting the MongoDB record. If Cloudinary
  // fails, the category remains available so the admin can retry safely.
  try {
    await removeImage(category.image?.publicId);
  } catch (error) {
    console.error(
      "Marketplace mood image deletion failed:",
      category.image?.publicId,
      error.message,
    );
    return next(
      new AppError(
        "The category image could not be removed from Cloudinary. The category was kept; please retry.",
        502,
      ),
    );
  }
  await MoodCategory.findByIdAndDelete(category._id);
  res.status(204).json({ status: "success" });
});

exports.getAdPlans = catchAsync(async (_req, res) => {
  const plans = await AdPlan.find({ isActive: true })
    .select(
      "name description amount currency durationUnit durationValue durationMonths durationDays",
    )
    .sort({ durationUnit: 1, durationValue: 1, amount: 1 })
    .lean();
  res.set("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
  res.status(200).json({ status: "success", data: { plans } });
});
exports.getAdminAdPlans = catchAsync(async (_req, res) => {
  const plans = await AdPlan.find()
    .sort({ durationUnit: 1, durationValue: 1, createdAt: -1 })
    .lean();
  res.set("Cache-Control", "private, no-store");
  res.status(200).json({ status: "success", data: { plans } });
});
exports.createAdPlan = catchAsync(async (req, res, next) => {
  const {
    name,
    description = "",
    amount,
    durationUnit = "months",
    durationValue,
    durationMonths,
    durationDays,
  } = req.body || {};
  const price = Number(amount);
  const months = Number(
    durationMonths ?? (durationUnit === "months" ? (durationValue ?? 1) : 0),
  );
  const days = Number(
    durationDays ?? (durationUnit === "days" ? (durationValue ?? 0) : 0),
  );
  if (
    !String(name || "").trim() ||
    !Number.isFinite(price) ||
    price < 1 ||
    !Number.isInteger(months) ||
    !Number.isInteger(days) ||
    months < 0 ||
    months > 12 ||
    days < 0 ||
    days > 3650 ||
    (!months && !days)
  )
    return next(
      new AppError(
        "Enter a package name, valid NGN price and at least one duration: 1–12 months and/or 1–3650 days.",
        400,
      ),
    );
  const unit = months && days ? "combined" : months ? "months" : "days";
  const plan = await AdPlan.create({
    name: String(name).trim(),
    description,
    amount: price,
    durationUnit: unit,
    durationValue: months || days,
    durationMonths: months || undefined,
    durationDays: days || undefined,
    isActive: parseBool(req.body.isActive, true),
    createdBy: req.user.id,
    updatedBy: req.user.id,
  });
  res.status(201).json({ status: "success", data: { plan } });
});
exports.updateAdPlan = catchAsync(async (req, res, next) => {
  const plan = await AdPlan.findById(req.params.id);
  if (!plan)
    return next(new AppError("Advertisement package was not found.", 404));
  if (req.body.name !== undefined) plan.name = String(req.body.name).trim();
  if (req.body.description !== undefined)
    plan.description = String(req.body.description).trim();
  if (req.body.amount !== undefined) {
    const price = Number(req.body.amount);
    if (!Number.isFinite(price) || price < 1)
      return next(new AppError("Enter a valid package price.", 400));
    plan.amount = price;
  }
  if (
    req.body.durationMonths !== undefined ||
    req.body.durationDays !== undefined ||
    req.body.durationUnit !== undefined ||
    req.body.durationValue !== undefined
  ) {
    const months = Number(
      req.body.durationMonths ??
        (req.body.durationUnit === "months"
          ? req.body.durationValue
          : plan.durationMonths ||
            (plan.durationUnit === "months" ? plan.durationValue : 0)),
    );
    const days = Number(
      req.body.durationDays ??
        (req.body.durationUnit === "days"
          ? req.body.durationValue
          : plan.durationDays ||
            (plan.durationUnit === "days" ? plan.durationValue : 0)),
    );
    if (
      !Number.isInteger(months) ||
      !Number.isInteger(days) ||
      months < 0 ||
      months > 12 ||
      days < 0 ||
      days > 3650 ||
      (!months && !days)
    )
      return next(
        new AppError(
          "Duration must include 1–12 months and/or 1–3650 days.",
          400,
        ),
      );
    plan.durationUnit =
      months && days ? "combined" : months ? "months" : "days";
    plan.durationValue = months || days;
    plan.durationMonths = months || undefined;
    plan.durationDays = days || undefined;
  }
  if (req.body.isActive !== undefined)
    plan.isActive = parseBool(req.body.isActive);
  plan.updatedBy = req.user.id;
  await plan.save();
  res.status(200).json({ status: "success", data: { plan } });
});

exports.deleteAdPlan = catchAsync(async (req, res, next) => {
  const plan = await AdPlan.findByIdAndDelete(req.params.id);
  if (!plan)
    return next(new AppError("Advertisement package was not found.", 404));
  res.status(204).json({ status: "success" });
});
