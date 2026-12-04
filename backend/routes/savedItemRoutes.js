const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const { getMySavedItems } = require("../controllers/savedItemController");

const router = express.Router();

router.use(protect);
router.get("/", getMySavedItems);

module.exports = router;
