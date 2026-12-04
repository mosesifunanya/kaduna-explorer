const express = require("express");
const { protect, restrictTo } = require("../middleware/authMiddleware");
const {
  getProductReviews,
  createProductReview,
  updateMyProductReview,
  deleteMyProductReview,
  getMyProductReview,
  getAdminProductReviews,
  getSellerProductReviews,
  moderateProductReview,
  getMyHelpfulProductReviewVotes,
  addHelpfulProductReviewVote,
  removeHelpfulProductReviewVote,
} = require("../controllers/marketplaceProductReviewController");

const router = express.Router();
const {
  marketplaceReviewLimiter,
} = require("../middleware/marketplaceRateLimiters");
router.get("/helpful/mine/:productId", protect, getMyHelpfulProductReviewVotes);
router.post(
  "/:productId/:reviewId/helpful",
  protect,
  addHelpfulProductReviewVote,
);
router.delete(
  "/:productId/:reviewId/helpful",
  protect,
  removeHelpfulProductReviewVote,
);
router.get("/admin", protect, restrictTo("admin"), getAdminProductReviews);
router.patch(
  "/admin/:reviewId/moderate",
  protect,
  restrictTo("admin"),
  moderateProductReview,
);
router.get("/mine", protect, getSellerProductReviews);
router.get("/:productId", getProductReviews);
router.get("/:productId/mine", protect, getMyProductReview);
router.post(
  "/:productId",
  protect,
  marketplaceReviewLimiter,
  createProductReview,
);
router.patch(
  "/:productId/:reviewId",
  protect,
  marketplaceReviewLimiter,
  updateMyProductReview,
);
router.delete(
  "/:productId/:reviewId",
  protect,
  marketplaceReviewLimiter,
  deleteMyProductReview,
);
module.exports = router;
