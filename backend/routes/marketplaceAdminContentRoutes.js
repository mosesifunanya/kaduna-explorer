const express = require("express");
const { protect, restrictTo } = require("../middleware/authMiddleware");
const controller = require("../controllers/marketplaceAdminContentController");
const router = express.Router();
router.get("/mood-categories", controller.getMoodCategories);
router.get(
  "/admin/mood-categories",
  protect,
  restrictTo("admin"),
  controller.getAdminMoodCategories,
);
router.post(
  "/admin/mood-categories",
  protect,
  restrictTo("admin"),
  controller.createMoodCategory,
);
router.patch(
  "/admin/mood-categories/:id",
  protect,
  restrictTo("admin"),
  controller.updateMoodCategory,
);
router.delete(
  "/admin/mood-categories/:id",
  protect,
  restrictTo("admin"),
  controller.deleteMoodCategory,
);
router.get("/advertisement-plans", controller.getAdPlans);
router.get(
  "/admin/advertisement-plans",
  protect,
  restrictTo("admin"),
  controller.getAdminAdPlans,
);
router.post(
  "/admin/advertisement-plans",
  protect,
  restrictTo("admin"),
  controller.createAdPlan,
);
router.patch(
  "/admin/advertisement-plans/:id",
  protect,
  restrictTo("admin"),
  controller.updateAdPlan,
);
router.delete(
  "/admin/advertisement-plans/:id",
  protect,
  restrictTo("admin"),
  controller.deleteAdPlan,
);
module.exports = router;
