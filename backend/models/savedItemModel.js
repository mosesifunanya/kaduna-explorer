const mongoose = require("mongoose");

const savedItemSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ["destination", "event", "product"],
      required: true,
    },
    targetId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    destination: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Destination",
      default: null,
    },
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Event",
      default: null,
    },
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "MarketplaceProduct",
      default: null,
    },
    snapshot: {
      name: { type: String, trim: true, default: "" },
      description: { type: String, trim: true, default: "" },
      imageUrl: { type: String, trim: true, default: "" },
      category: { type: String, trim: true, default: "" },
      href: { type: String, trim: true, default: "" },
      price: { type: Number, default: null },
      discountPrice: { type: Number, default: null },
      sellerName: { type: String, trim: true, default: "" },
    },
    availability: {
      type: String,
      enum: ["available", "unavailable"],
      default: "available",
    },
  },
  { timestamps: true },
);

savedItemSchema.index({ user: 1, type: 1, targetId: 1 }, { unique: true });
savedItemSchema.index({ user: 1, createdAt: -1 });
savedItemSchema.index({ type: 1, targetId: 1 });

module.exports =
  mongoose.models.SavedItem || mongoose.model("SavedItem", savedItemSchema);
