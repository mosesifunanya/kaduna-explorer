const mongoose = require("mongoose");
const Favorite = require("../models/favoriteModel");
const Destination = require("../models/destinationModel");
const AppError = require("../utils/appError");
const catchAsync = require("../utils/catchAsync");
const { saveUnifiedItem, removeUnifiedItem } = require("../utils/savedItems");
const SavedItem = require("../models/savedItemModel");

// Validate a MongoDB document ID before querying.
const validateDestinationId = (destinationId, next) => {
  if (
    typeof destinationId !== "string" ||
    !mongoose.isValidObjectId(destinationId)
  ) {
    next(new AppError("Please provide a valid destination ID", 400));
    return false;
  }

  return true;
};

// GET your saved, published destinations.
exports.getMyFavorites = catchAsync(async (req, res) => {
  const legacy = await Favorite.find({ user: req.user.id }).populate(
    "destination",
  );
  await Promise.all(
    legacy
      .filter((favorite) => favorite.destination)
      .map((favorite) =>
        saveUnifiedItem(req.user._id, "destination", favorite.destination),
      ),
  );
  const saved = await SavedItem.find({
    user: req.user._id,
    type: "destination",
  })
    .sort({ createdAt: -1 })
    .populate("destination")
    .lean();
  const favorites = saved.map((entry) => ({
    _id: String(entry._id),
    user: req.user._id,
    createdAt: entry.createdAt,
    isUnavailable:
      !entry.destination || entry.destination.isPublished === false,
    destination: entry.destination || {
      _id: String(entry.targetId),
      name: entry.snapshot?.name || "Unavailable destination",
      shortDescription: entry.snapshot?.description || "",
      category: entry.snapshot?.category || "Destination",
      images: entry.snapshot?.imageUrl
        ? [{ url: entry.snapshot.imageUrl }]
        : [],
      isUnavailable: true,
    },
  }));
  res.status(200).json({
    status: "success",
    results: favorites.length,
    data: { favorites },
  });
});

// ADD a published destination to your favorites.
exports.addFavorite = catchAsync(async (req, res, next) => {
  const { destination } = req.body;

  if (!validateDestinationId(destination, next)) return;

  const destinationExists = await Destination.findOne({
    _id: destination,
    isPublished: true,
  }).select("_id");

  if (!destinationExists) {
    return next(
      new AppError("No published destination found with that ID", 404),
    );
  }

  const [existingFavorite, existingLegacyFavorite] = await Promise.all([
    SavedItem.findOne({
      user: req.user._id,
      type: "destination",
      targetId: destination,
    }).select("_id"),
    Favorite.findOne({ user: req.user.id, destination }).select("_id"),
  ]);

  if (existingFavorite || existingLegacyFavorite) {
    return next(
      new AppError("This destination is already in your favorites", 409),
    );
  }

  try {
    const favorite = await Favorite.create({
      user: req.user.id,
      destination,
    });
    const destinationDocument = await Destination.findById(destination);
    await saveUnifiedItem(req.user._id, "destination", destinationDocument);

    return res.status(201).json({
      status: "success",
      data: { favorite },
    });
  } catch (error) {
    // A concurrent request may have created the same favorite.
    if (error.code === 11000) {
      return next(
        new AppError("This destination is already in your favorites", 409),
      );
    }

    throw error;
  }
});

// REMOVE a destination from your favorites.
exports.removeFavorite = catchAsync(async (req, res, next) => {
  const { destinationId } = req.params;

  if (!validateDestinationId(destinationId, next)) return;

  const [favorite, savedItem] = await Promise.all([
    Favorite.findOneAndDelete({
      user: req.user.id,
      destination: destinationId,
    }),
    removeUnifiedItem(req.user._id, "destination", destinationId),
  ]);
  if (!favorite && !savedItem) {
    return next(
      new AppError("Favorite not found in your saved destinations", 404),
    );
  }

  return res.status(204).end();
});
