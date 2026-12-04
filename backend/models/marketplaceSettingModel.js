const mongoose = require("mongoose");

const DEFAULT_SOCIAL_PLATFORMS = [
  {
    platform: "instagram",
    domains: ["instagram.com", "www.instagram.com"],
    enabled: true,
  },
  {
    platform: "facebook",
    domains: ["facebook.com", "www.facebook.com", "fb.com"],
    enabled: true,
  },
  {
    platform: "tiktok",
    domains: ["tiktok.com", "www.tiktok.com"],
    enabled: true,
  },
  {
    platform: "youtube",
    domains: ["youtube.com", "www.youtube.com", "youtu.be"],
    enabled: true,
  },
  {
    platform: "x",
    domains: ["x.com", "www.x.com", "twitter.com", "www.twitter.com"],
    enabled: true,
  },
  {
    platform: "linkedin",
    domains: ["linkedin.com", "www.linkedin.com"],
    enabled: true,
  },
];

const marketplaceSettingSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: "marketplace" },
    socialPlatforms: {
      type: [
        {
          platform: {
            type: String,
            enum: DEFAULT_SOCIAL_PLATFORMS.map((item) => item.platform),
            required: true,
          },
          domains: { type: [String], default: [] },
          enabled: { type: Boolean, default: true },
        },
      ],
      default: DEFAULT_SOCIAL_PLATFORMS,
    },
  },
  { timestamps: true },
);

module.exports =
  mongoose.models.MarketplaceSetting ||
  mongoose.model("MarketplaceSetting", marketplaceSettingSchema);
