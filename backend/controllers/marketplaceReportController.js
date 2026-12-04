const MarketplaceReport = require("../models/marketplaceReportModel");
const MarketplaceProduct = require("../models/marketplaceProductModel");
const MarketplaceProductReview = require("../models/marketplaceProductReviewModel");
const MarketplaceSeller = require("../models/marketplaceSellerModel");
const AppError = require("../utils/appError");
const catchAsync = require("../utils/catchAsync");

const REASONS = [
  "misleading",
  "prohibited",
  "scam",
  "inappropriate",
  "wrong_information",
  "other",
];
exports.createMarketplaceReport = catchAsync(async (req, res) => {
  const { targetType, targetId, reason, details = "" } = req.body;
  if (!["product", "review", "seller"].includes(targetType))
    throw new AppError("Choose a valid item to report.", 400);
  if (!REASONS.includes(reason))
    throw new AppError("Choose a report reason.", 400);
  const cleanDetails = String(details).trim();
  if (cleanDetails.length > 1000)
    throw new AppError("Report details cannot exceed 1,000 characters.", 400);
  let target;
  if (targetType === "product") {
    target = await MarketplaceProduct.findById(targetId).select("_id status");
    if (!target || target.status !== "published")
      throw new AppError("Product not found.", 404);
  } else if (targetType === "review") {
    target = await MarketplaceProductReview.findById(targetId).select(
      "_id status user updatedAt",
    );
    if (!target || target.status !== "approved")
      throw new AppError("Review not found.", 404);
    if (String(target.user) === String(req.user._id))
      throw new AppError("You cannot report your own review.", 400);
  } else {
    target = await MarketplaceSeller.findById(targetId).select("_id status");
    if (!target) throw new AppError("Seller not found.", 404);
  }
  const targetField = targetType;
  const existingFilter = {
    reporter: req.user._id,
    targetType,
    [targetField]: target._id,
    ...(targetType === "review" ? { status: { $ne: "dismissed" } } : {}),
  };
  // A review can be edited after it is reported. A user may report the revised
  // version once, but cannot repeatedly submit reports against the same version.
  if (targetType === "review" && target.updatedAt) {
    existingFilter.createdAt = { $gte: target.updatedAt };
  }
  const existing = await MarketplaceReport.findOne(existingFilter);
  if (existing)
    throw new AppError(
      "You have already reported this item. Thank you for helping keep the Marketplace safe.",
      409,
    );
  const report = await MarketplaceReport.create({
    reporter: req.user._id,
    targetType,
    [targetField]: target._id,
    reason,
    details: cleanDetails,
    ...(targetType === "review"
      ? {
          status: "resolved",
          moderatorNote:
            "Automatically recorded for this review version. Three independent reports temporarily hide the review and ask its author to edit it; no routine admin approval is required.",
          moderatedAt: new Date(),
        }
      : {}),
  });

  let automaticallyHidden = false;
  if (targetType === "review") {
    // Reviews are not held for routine admin approval. Three independent
    // customer reports automatically hide a published review and prompt its
    // author to edit it. Review reports are auto-resolved, not added to an
    // admin approval queue.
    const reportWindow = target.updatedAt
      ? { createdAt: { $gte: target.updatedAt } }
      : {};
    const reportingUsers = await MarketplaceReport.distinct("reporter", {
      targetType: "review",
      review: target._id,
      reporter: { $ne: target.user },
      status: { $ne: "dismissed" },
      ...reportWindow,
    });
    const uniqueReportCount = reportingUsers.length;
    await MarketplaceProductReview.updateOne(
      { _id: target._id },
      { $set: { reportCount: uniqueReportCount } },
      { timestamps: false },
    );

    if (uniqueReportCount >= 3) {
      const now = new Date();
      const warning =
        "Your review was temporarily hidden after multiple customers reported it. Please check it for contact details, external links or other content that does not follow the review guidelines. Edit and resubmit it; compliant updates are published automatically.";
      await MarketplaceProductReview.updateOne(
        { _id: target._id, status: "approved" },
        {
          $set: {
            status: "hidden",
            moderationReason: warning,
            moderatedBy: null,
            moderatedAt: now,
            reportCount: uniqueReportCount,
          },
        },
      );
      await MarketplaceReport.updateMany(
        {
          targetType: "review",
          review: target._id,
          status: { $in: ["pending", "under_review"] },
        },
        {
          $set: {
            status: "resolved",
            moderator: null,
            moderatorNote:
              "Automatically resolved: the review was hidden after reports from three or more different customers. The author was asked to edit it.",
            moderatedAt: now,
          },
        },
      );
      automaticallyHidden = true;
    }
  }

  res.status(201).json({
    status: "success",
    message: automaticallyHidden
      ? "Thank you. Enough independent customers have reported this review, so it has been hidden automatically and the author has been asked to edit it. No admin approval is required."
      : targetType === "review"
        ? "Thank you. Your report has been recorded. Reviews are automatically checked against community reports; routine review approval is not required."
        : "Thank you. Your report has been sent to our moderation team.",
    data: {
      report: {
        _id: report._id,
        status: automaticallyHidden ? "resolved" : report.status,
      },
      automaticallyHidden,
    },
  });
});

exports.getAdminMarketplaceReports = catchAsync(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const filter = {};
  if (
    ["pending", "under_review", "resolved", "dismissed"].includes(
      req.query.status,
    )
  )
    filter.status = req.query.status;
  if (["product", "seller"].includes(req.query.targetType)) {
    filter.targetType = req.query.targetType;
  } else if (req.query.targetType === "review") {
    filter.targetType = "review";
    filter.status = "resolved";
  } else {
    // Product and seller reports still need admin investigation. Review reports
    // are handled automatically and must not inflate the manual admin queue.
    filter.targetType = { $in: ["product", "seller"] };
  }
  const [reports, total] = await Promise.all([
    MarketplaceReport.find(filter)
      .populate("reporter", "name email")
      .populate("product", "name slug")
      .populate("review", "text rating")
      .populate("seller", "businessName")
      .populate("moderator", "name")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    MarketplaceReport.countDocuments(filter),
  ]);
  res.status(200).json({
    status: "success",
    results: reports.length,
    data: {
      reports,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    },
  });
});

exports.updateAdminMarketplaceReport = catchAsync(async (req, res) => {
  const { status, moderatorNote = "" } = req.body;
  if (!["under_review", "resolved", "dismissed"].includes(status))
    throw new AppError("Choose a valid moderation decision.", 400);
  const note = String(moderatorNote).trim();
  if (note.length > 1000)
    throw new AppError("Moderator note cannot exceed 1,000 characters.", 400);
  const report = await MarketplaceReport.findById(req.params.reportId);
  if (!report) throw new AppError("Report not found.", 404);
  if (report.targetType === "review")
    throw new AppError(
      "Product-review reports are handled automatically and do not require manual admin approval.",
      409,
    );
  report.status = status;
  report.moderatorNote = note;
  report.moderator = req.user._id;
  report.moderatedAt = new Date();
  report.moderationHistory.push({
    status,
    moderator: req.user._id,
    note,
    actedAt: new Date(),
  });
  await report.save();
  res.status(200).json({ status: "success", data: { report } });
});
