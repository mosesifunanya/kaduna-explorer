const mongoose = require("mongoose");
const marketplaceAdPlanSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, trim: true, maxlength: 30000, default: "" },
    amount: { type: Number, required: true, min: 1 },
    currency: { type: String, enum: ["NGN"], default: "NGN" },
    durationUnit: {
      type: String,
      enum: ["days", "months", "combined"],
      default: "months",
    },
    durationValue: { type: Number, min: 1, max: 3650, default: undefined },
    durationMonths: { type: Number, min: 1, max: 12, default: undefined },
    durationDays: { type: Number, min: 1, max: 3650, default: undefined },
    isActive: { type: Boolean, default: true, index: true },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true },
);
marketplaceAdPlanSchema.index({
  isActive: 1,
  durationUnit: 1,
  durationValue: 1,
});
module.exports = mongoose.model("MarketplaceAdPlan", marketplaceAdPlanSchema);
