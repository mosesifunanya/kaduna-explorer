const User = require("../models/userModel");
const Notification = require("../models/notificationModel");

// Broadcast only to real, registered accounts. Guests have no notification inbox.
// Chunk writes to avoid building an oversized MongoDB operation.
module.exports = async function createBroadcastNotification({
  title,
  message,
  type = "system",
  href = "/dashboard/notifications",
  metadata = {},
  excludeUserId = null,
}) {
  try {
    if (!title || !message) return 0;

    const filter = { role: { $ne: "admin" } };
    if (excludeUserId) filter._id = { $ne: excludeUserId };

    const users = await User.find(filter).select("_id").lean();
    if (!users.length) return 0;

    let created = 0;
    for (let index = 0; index < users.length; index += 500) {
      const batch = users.slice(index, index + 500).map(({ _id }) => ({
        user: _id,
        title,
        message,
        type,
        href,
        metadata,
      }));
      const result = await Notification.insertMany(batch, { ordered: false });
      created += result.length;
    }
    return created;
  } catch (error) {
    // A notification failure must never undo a successfully published item.
    console.error(
      "Broadcast notification could not be delivered:",
      error.message,
    );
    return 0;
  }
};
