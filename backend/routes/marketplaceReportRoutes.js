const express = require("express");
const { protect, restrictTo } = require("../middleware/authMiddleware");
const {
  createMarketplaceReport,
  getAdminMarketplaceReports,
  updateAdminMarketplaceReport,
} = require("../controllers/marketplaceReportController");
const router = express.Router();
const {
  marketplaceReportLimiter,
} = require("../middleware/marketplaceRateLimiters");
router.post("/", protect, marketplaceReportLimiter, createMarketplaceReport);
router.get("/admin", protect, restrictTo("admin"), getAdminMarketplaceReports);
router.patch(
  "/admin/:reportId",
  protect,
  restrictTo("admin"),
  updateAdminMarketplaceReport,
);
module.exports = router;
