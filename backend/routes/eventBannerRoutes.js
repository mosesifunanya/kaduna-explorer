const express = require("express");

const {
  getEventBanner,
  getEventBannerAdmin,
  updateEventBanner,
} = require("../controllers/eventBannerController");

const { protect, restrictTo } = require("../middleware/authMiddleware");

const router = express.Router();

// ============================================
// PUBLIC EVENT BANNER
// ============================================

// Get the 3 Events page banner slides.
router.get("/", getEventBanner);

// ============================================
// ADMIN EVENT BANNER MANAGEMENT
// ============================================

// Get the current banner configuration.
router.get("/admin", protect, restrictTo("admin"), getEventBannerAdmin);

// Replace or remove individual banner slides.
router.patch("/admin", protect, restrictTo("admin"), updateEventBanner);

module.exports = router;
