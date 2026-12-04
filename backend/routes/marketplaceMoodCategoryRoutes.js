const express = require("express");
const { protect, restrictTo } = require("../middleware/authMiddleware");
const {
  getPublicMoodCategories,
  getAdminMoodCategories,
  createMoodCategory,
  updateMoodCategory,
  deleteMoodCategory,
} = require("../controllers/marketplaceMoodCategoryController");
const router = express.Router();
router.get("/", getPublicMoodCategories);
router.use("/admin", protect, restrictTo("admin"));
router.get("/admin", getAdminMoodCategories);
router.post("/admin", createMoodCategory);
router.patch("/admin/:id", updateMoodCategory);
router.delete("/admin/:id", deleteMoodCategory);
module.exports = router;
