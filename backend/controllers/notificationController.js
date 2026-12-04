const Notification = require("../models/notificationModel");
const AppError = require("../utils/appError");
const catchAsync = require("../utils/catchAsync");

exports.getMyNotifications = catchAsync(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(
    50,
    Math.max(1, Number.parseInt(req.query.limit, 10) || 20),
  );
  const filter = { user: req.user.id };
  const [notifications, unreadCount, total] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Notification.countDocuments({ ...filter, readAt: null }),
    Notification.countDocuments(filter),
  ]);
  res.status(200).json({
    status: "success",
    results: notifications.length,
    data: {
      notifications,
      unreadCount,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    },
  });
});

exports.markNotificationRead = catchAsync(async (req, res, next) => {
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, user: req.user.id },
    { $set: { readAt: new Date() } },
    { new: true },
  );
  if (!notification)
    return next(new AppError("Notification was not found.", 404));
  res.status(200).json({ status: "success", data: { notification } });
});

exports.markAllNotificationsRead = catchAsync(async (req, res) => {
  await Notification.updateMany(
    { user: req.user.id, readAt: null },
    { $set: { readAt: new Date() } },
  );
  res
    .status(200)
    .json({ status: "success", message: "All notifications marked as read." });
});
