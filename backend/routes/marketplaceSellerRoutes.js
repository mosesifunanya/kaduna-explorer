const express = require("express");
const {
  getPublicMarketplaceSellers,
  getPublicMarketplaceStore,
  getMyStoreProfiles,
  createMyStoreProfile,
  updateMyStoreProfile,
  updateMyStoreBranding,
  getMarketplaceSocialPlatforms,
  getAdminMarketplaceSocialPlatforms,
  updateMarketplaceSocialPlatforms,
  getAdminMarketplaceSocialLinks,
  moderateMarketplaceSocialLink,
  getSellerAddressSuggestions,
  getSellerAddressDetails,
  reverseGeocodeSellerLocation,
  getMySellerApplication,
  submitSellerApplication,
  getSellerApplications,
  reviewSellerApplication,
  deleteSellerApplication,
  restoreSellerApplication,
  getSubscriptionPlans,
  getAdminSubscriptionPlans,
  createSubscriptionPlan,
  updateSubscriptionPlan,
  deleteSubscriptionPlan,
  manageSellerSubscription,
} = require("../controllers/marketplaceSellerController");
const { protect, restrictTo } = require("../middleware/authMiddleware");
const paidAdvertisementController = require("../controllers/marketplacePaidAdvertisementController");
const {
  getMyMarketplaceInsights,
} = require("../controllers/marketplaceSellerInsightsController");
const {
  getMarketplaceSellerAdminInsights,
} = require("../controllers/marketplaceSellerAdminInsightsController");

const router = express.Router();

// Public directory and package catalogue.
router.get("/", getPublicMarketplaceSellers);
router.get("/stores/:storeId", getPublicMarketplaceStore);
router.get("/social-platforms", getMarketplaceSocialPlatforms);
router.get("/subscription-plans", getSubscriptionPlans);

// All remaining routes require the shared Kaduna Explorer account.
router.use(protect);
router.get("/address-suggestions", getSellerAddressSuggestions);
router.get("/address-details/:placeId", getSellerAddressDetails);
router.get("/address-reverse-geocode", reverseGeocodeSellerLocation);
router.get("/me", getMySellerApplication);
router.get("/me/stores", getMyStoreProfiles);
router.post("/me/stores", createMyStoreProfile);
router.patch("/me/stores/:storeId", updateMyStoreProfile);
router.patch("/me/store-branding", updateMyStoreBranding);
router.get(
  "/admin/social-platforms",
  restrictTo("admin"),
  getAdminMarketplaceSocialPlatforms,
);
router.patch(
  "/admin/social-platforms",
  restrictTo("admin"),
  updateMarketplaceSocialPlatforms,
);
router.get(
  "/admin/social-links",
  restrictTo("admin"),
  getAdminMarketplaceSocialLinks,
);
router.patch(
  "/admin/social-links/:sellerId/:storeId/:linkId",
  restrictTo("admin"),
  moderateMarketplaceSocialLink,
);
router.get("/me/insights", getMyMarketplaceInsights);
router.post("/apply", submitSellerApplication);

router.post(
  "/me/advertisements",
  paidAdvertisementController.createMyAdvertisementRequest,
);
router.get(
  "/me/advertisements",
  paidAdvertisementController.getMyAdvertisementRequests,
);

// Marketplace administration.
router.get("/admin", restrictTo("admin"), getSellerApplications);
router.get(
  "/admin/insights",
  restrictTo("admin"),
  getMarketplaceSellerAdminInsights,
);
router.patch("/admin/:id/review", restrictTo("admin"), reviewSellerApplication);
router.delete("/admin/:id", restrictTo("admin"), deleteSellerApplication);
router.patch(
  "/admin/:id/restore",
  restrictTo("admin"),
  restoreSellerApplication,
);
router.patch(
  "/admin/:id/subscription",
  restrictTo("admin"),
  manageSellerSubscription,
);
router.get(
  "/admin/subscription-plans",
  restrictTo("admin"),
  getAdminSubscriptionPlans,
);
router.post(
  "/admin/subscription-plans",
  restrictTo("admin"),
  createSubscriptionPlan,
);
router.delete(
  "/admin/subscription-plans/:planId",
  restrictTo("admin"),
  deleteSubscriptionPlan,
);
router.patch(
  "/admin/subscription-plans/:planId",
  restrictTo("admin"),
  updateSubscriptionPlan,
);

module.exports = router;
