const express = require("express");
const { protect, restrictTo } = require("../middleware/authMiddleware");
const {
  createProduct,
  getMyProducts,
  getMyImageUsage,
  getMyProduct,
  updateMyProduct,
  deleteMyProduct,
  getPublicProducts,
  getPublicProduct,
  getAdminProducts,
  moderateProduct,
} = require("../controllers/marketplaceProductController");

const router = express.Router();
const {
  marketplaceEngagementLimiter,
} = require("../middleware/marketplaceRateLimiters");
const {
  addLike,
  removeLike,
  addBookmark,
  removeBookmark,
  getMyProductEngagement,
  getMySavedProducts,
  recordProductShare,
} = require("../controllers/marketplaceProductEngagementController");

// Saved-product and per-product engagement routes must precede /:id.
router.get("/saved", protect, getMySavedProducts);
router.get("/:id/engagement", protect, getMyProductEngagement);
router.post("/:id/like", protect, marketplaceEngagementLimiter, addLike);
router.delete("/:id/like", protect, removeLike);
router.post(
  "/:id/bookmark",
  protect,
  marketplaceEngagementLimiter,
  addBookmark,
);
router.delete("/:id/bookmark", protect, removeBookmark);
router.post("/:id/share", marketplaceEngagementLimiter, recordProductShare);

// Fixed paths must be registered before the public /:id matcher.
router.get("/admin", protect, restrictTo("admin"), getAdminProducts);
router.patch(
  "/admin/:id/moderate",
  protect,
  restrictTo("admin"),
  moderateProduct,
);
router.get("/mine", protect, getMyProducts);
router.get("/mine/image-usage", protect, getMyImageUsage);
router.post("/mine", protect, createProduct);
router.get("/mine/:id", protect, getMyProduct);
router.patch("/mine/:id", protect, updateMyProduct);
router.delete("/mine/:id", protect, deleteMyProduct);
router.get("/", getPublicProducts);
router.get("/:id", getPublicProduct);

module.exports = router;
