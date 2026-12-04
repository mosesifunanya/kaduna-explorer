const mongoose = require("mongoose");
const marketplaceMoodCategoryConfigSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    seededAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);
module.exports = mongoose.model(
  "MarketplaceMoodCategoryConfig",
  marketplaceMoodCategoryConfigSchema,
);
