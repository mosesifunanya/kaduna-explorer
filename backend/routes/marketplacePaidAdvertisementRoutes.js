const express = require("express");
const { protect, restrictTo } = require("../middleware/authMiddleware");
const controller = require("../controllers/marketplacePaidAdvertisementController");
const router = express.Router();
router.post("/enquiries", controller.createPublicAdvertisementEnquiry);
router.use(protect);
router.get("/me", controller.getMyAdvertisementRequests);
router.post("/me", controller.createMyAdvertisementRequest);
router.get(
  "/admin",
  restrictTo("admin"),
  controller.getAdminPaidAdvertisements,
);
router.patch(
  "/admin/:id/quote",
  restrictTo("admin"),
  controller.setAdvertisementQuote,
);
router.patch(
  "/admin/:id/activate",
  restrictTo("admin"),
  controller.activatePaidAdvertisement,
);
module.exports = router;
