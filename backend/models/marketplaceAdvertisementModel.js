const mongoose = require("mongoose");

const marketplaceAdvertisementSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    eyebrow: {
      type: String,
      trim: true,
      maxlength: 80,
      default: "FEATURED ON KADUNA EXPLORER",
    },
    description: { type: String, trim: true, maxlength: 280, default: "" },
    // Optional public event details. These are separate from campaign scheduling.
    // Store date/time inputs as strings to preserve the admin-entered local values.
    eventStartDate: { type: String, trim: true, default: "", maxlength: 10 },
    eventEndDate: { type: String, trim: true, default: "", maxlength: 10 },
    eventStartTime: { type: String, trim: true, default: "", maxlength: 20 },
    eventEndTime: { type: String, trim: true, default: "", maxlength: 20 },
    eventVenue: { type: String, trim: true, default: "", maxlength: 180 },
    // Public event metadata can be hidden without deleting the saved values.
    showEventDetails: { type: Boolean, default: true },
    buttonText: {
      type: String,
      trim: true,
      maxlength: 40,
      default: "Discover more",
    },
    targetUrl: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "/marketplace/products",
    },
    placement: {
      type: String,
      enum: ["homepage", "store_directory"],
      default: "homepage",
      index: true,
    },
    openInNewTab: { type: Boolean, default: false },
    startsAt: { type: Date, default: Date.now, index: true },
    endsAt: { type: Date, default: null, index: true },
    expiredAt: { type: Date, default: null, index: true },
    deleteAfter: { type: Date, default: null, index: true },
    palette: {
      background: { type: String, default: "#1D3D2D" },
      secondary: { type: String, default: "#31543D" },
      foreground: { type: String, default: "#FFFFFF" },
      accent: { type: String, default: "#F0D45D" },
      accentForeground: { type: String, default: "#17251E" },
    },
    isActive: { type: Boolean, default: true, index: true },
    isFeatured: { type: Boolean, default: false, index: true },
    displayOrder: { type: Number, default: 0, index: true },
    image: {
      url: { type: String, required: true },
      publicId: { type: String, required: true },
      alt: { type: String, trim: true, maxlength: 200, default: "" },
      width: { type: Number, default: 0, min: 0 },
      height: { type: Number, default: 0, min: 0 },
      format: { type: String, trim: true, default: "" },
      bytes: { type: Number, default: 0, min: 0 },
    },
    images: {
      type: [
        {
          url: { type: String, required: true },
          publicId: { type: String, required: true },
          alt: { type: String, trim: true, maxlength: 200, default: "" },
          width: { type: Number, default: 0, min: 0 },
          height: { type: Number, default: 0, min: 0 },
          format: { type: String, trim: true, default: "" },
          bytes: { type: Number, default: 0, min: 0 },
        },
      ],
      default: [],
      validate: {
        validator: (items) => items.length <= 3,
        message: "An advertisement can contain a maximum of 3 images.",
      },
    },
    impressions: { type: Number, default: 0, min: 0 },
    clicks: { type: Number, default: 0, min: 0 },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true },
);

marketplaceAdvertisementSchema.index({
  placement: 1,
  isActive: 1,
  startsAt: 1,
  endsAt: 1,
  displayOrder: 1,
});

module.exports = mongoose.model(
  "MarketplaceAdvertisement",
  marketplaceAdvertisementSchema,
);
