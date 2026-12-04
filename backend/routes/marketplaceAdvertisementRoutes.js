const express = require("express");
const {
  getActiveAdvertisements,
  trackAdvertisementEvent,
  getAdminAdvertisements,
  createAdvertisement,
  updateAdvertisement,
  deleteAdvertisement,
} = require("../controllers/marketplaceAdvertisementController");
const { protect, restrictTo } = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/", getActiveAdvertisements);
router.post("/:id/track", trackAdvertisementEvent);
router.use("/admin", protect, restrictTo("admin"));
router.get("/admin", getAdminAdvertisements);
router.post("/admin", createAdvertisement);
router.patch("/admin/:id", updateAdvertisement);
router.delete("/admin/:id", deleteAdvertisement);

module.exports = router;
