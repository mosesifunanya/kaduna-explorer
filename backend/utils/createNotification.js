const Notification = require("../models/notificationModel");

// Notification delivery must never cause a successful business operation to fail.
module.exports = async function createNotification(payload) {
  try {
    if (!payload?.user || !payload?.title || !payload?.message) return null;
    return await Notification.create(payload);
  } catch (error) {
    console.error("Notification could not be persisted:", error.message);
    return null;
  }
};
