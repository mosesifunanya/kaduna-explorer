const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const {
  marketplaceUploadSignerLimiter,
} = require("../middleware/marketplaceRateLimiters");
const {
  createSignedUpload,
  cleanupMyVerificationUploads,
  cleanupMyMarketplaceUploads,
} = require("../controllers/uploadController");

const router = express.Router();

// Signatures are short-lived and only issued to authenticated, authorized users.
router.post(
  "/sign",
  protect,
  marketplaceUploadSignerLimiter,
  createSignedUpload,
);
router.post("/cleanup-verification", protect, cleanupMyVerificationUploads);
router.post("/cleanup-marketplace", protect, cleanupMyMarketplaceUploads);

module.exports = router;
