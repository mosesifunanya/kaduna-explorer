const express = require("express");

const {
  getAllReviews,
  getMyReviews,
  getReview,
  createReview,
  updateReview,
  deleteReview,
  deleteReviewAdmin,
} = require("../controllers/reviewController");

const { protect, restrictTo } = require("../middleware/authMiddleware");

const router = express.Router({ mergeParams: true });

// The authenticated user's review history must be matched before the /:id route.
router.get("/me", protect, getMyReviews);

// Get all reviews or create a review.
router.route("/").get(getAllReviews).post(protect, createReview);

// Admin-only review deletion.
router
  .route("/admin/:id")
  .delete(protect, restrictTo("admin"), deleteReviewAdmin);

// Get, update, or delete an individual review.
router
  .route("/:id")
  .get(getReview)
  .patch(protect, updateReview)
  .delete(protect, deleteReview);

module.exports = router;
