const rateLimit = require("express-rate-limit");

const makeLimiter = (limit, windowMs, message) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { status: "fail", message },
  });

exports.marketplaceReviewLimiter = makeLimiter(
  8,
  60 * 60 * 1000,
  "You've submitted several reviews recently. Please wait before trying again.",
);
exports.marketplaceReportLimiter = makeLimiter(
  10,
  60 * 60 * 1000,
  "You've submitted several reports recently. Please try again later.",
);
exports.marketplaceEngagementLimiter = makeLimiter(
  60,
  10 * 60 * 1000,
  "Too many Marketplace actions in a short time. Please slow down and try again.",
);

exports.marketplaceUploadSignerLimiter = makeLimiter(
  40,
  15 * 60 * 1000,
  "Too many image upload requests. Please wait a little before uploading more.",
);
