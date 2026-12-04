const mongoose = require("mongoose");

const EventFavorite = require("../models/eventFavoriteModel");
const Event = require("../models/eventModel");
const AppError = require("../utils/appError");
const catchAsync = require("../utils/catchAsync");
const { saveUnifiedItem, removeUnifiedItem } = require("../utils/savedItems");
const SavedItem = require("../models/savedItemModel");

const ENDED_EVENT_RETENTION_HOURS = 24;

// Validate a MongoDB event ID before querying.
const validateEventId = (eventId, next) => {
  if (typeof eventId !== "string" || !mongoose.isValidObjectId(eventId)) {
    next(new AppError("Please provide a valid event ID", 400));
    return false;
  }

  return true;
};

// GET your saved, published events.
exports.getMyEventFavorites = catchAsync(async (req, res) => {
  const legacy = await EventFavorite.find({ user: req.user.id }).populate(
    "event",
  );
  await Promise.all(
    legacy
      .filter((favorite) => favorite.event)
      .map((favorite) =>
        saveUnifiedItem(req.user._id, "event", favorite.event),
      ),
  );
  const saved = await SavedItem.find({
    user: req.user._id,
    type: "event",
  })
    .sort({ createdAt: -1 })
    .populate("event")
    .lean();
  const favorites = saved.map((entry) => {
    const event = entry.event || {
      _id: String(entry.targetId),
      title: entry.snapshot?.name || "Unavailable event",
      description: entry.snapshot?.description || "",
      category: entry.snapshot?.category || "Event",
      images: entry.snapshot?.imageUrl
        ? [{ url: entry.snapshot.imageUrl }]
        : [],
      isUnavailable: true,
    };
    const retentionCutoff = new Date(
      Date.now() - ENDED_EVENT_RETENTION_HOURS * 60 * 60 * 1000,
    );
    return {
      _id: String(entry._id),
      user: req.user._id,
      createdAt: entry.createdAt,
      isUnavailable:
        !entry.event ||
        event.isPublished === false ||
        (event.endDate && new Date(event.endDate) < retentionCutoff),
      event,
    };
  });
  return res.status(200).json({
    status: "success",
    results: favorites.length,
    data: { favorites },
  });
});

// ADD a published event to your favorites.
exports.addEventFavorite = catchAsync(async (req, res, next) => {
  const { event } = req.body;

  if (!validateEventId(event, next)) return;

  const retentionCutoff = new Date(
    Date.now() - ENDED_EVENT_RETENTION_HOURS * 60 * 60 * 1000,
  );

  const eventExists = await Event.findOne({
    _id: event,
    isPublished: true,
    endDate: { $gte: retentionCutoff },
  }).select("_id");

  if (!eventExists) {
    return next(
      new AppError("No available published event found with that ID", 404),
    );
  }

  const [existingFavorite, existingLegacyFavorite] = await Promise.all([
    SavedItem.findOne({
      user: req.user._id,
      type: "event",
      targetId: event,
    }).select("_id"),
    EventFavorite.findOne({ user: req.user.id, event }).select("_id"),
  ]);

  if (existingFavorite || existingLegacyFavorite) {
    return next(new AppError("This event is already in your favorites", 409));
  }

  try {
    const favorite = await EventFavorite.create({
      user: req.user.id,
      event,
    });
    const eventDocument = await Event.findById(event);
    await saveUnifiedItem(req.user._id, "event", eventDocument);

    return res.status(201).json({
      status: "success",
      data: {
        favorite,
      },
    });
  } catch (error) {
    // A concurrent request may have created the same favorite.
    if (error.code === 11000) {
      return next(new AppError("This event is already in your favorites", 409));
    }

    throw error;
  }
});

// REMOVE an event from your favorites.
exports.removeEventFavorite = catchAsync(async (req, res, next) => {
  const { eventId } = req.params;

  if (!validateEventId(eventId, next)) return;

  const [favorite, savedItem] = await Promise.all([
    EventFavorite.findOneAndDelete({ user: req.user.id, event: eventId }),
    removeUnifiedItem(req.user._id, "event", eventId),
  ]);
  if (!favorite && !savedItem) {
    return next(new AppError("Favorite not found in your saved events", 404));
  }

  return res.status(204).end();
});
