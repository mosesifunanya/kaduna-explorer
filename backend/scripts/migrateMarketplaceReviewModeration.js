require("dotenv").config();

const mongoose = require("mongoose");
const connectDB = require("../config/database");
const MarketplaceProductReview = require("../models/marketplaceProductReviewModel");
const MarketplaceReport = require("../models/marketplaceReportModel");
const {
  validateBuyerReviewText,
} = require("../utils/marketplaceContentModeration");

const APPLY = process.argv.includes("--apply");
const AUTOMATIC_REPORT_REASON =
  "Your review was temporarily hidden after multiple customers reported it. Please check it for contact details, external links or other content that does not follow the review guidelines. Edit and resubmit it; compliant updates are published automatically.";

async function main() {
  await connectDB();

  let pendingCount = 0;
  let safeCount = 0;
  let blockedCount = 0;
  const cursor = MarketplaceProductReview.find({ status: "pending" })
    .select("_id text")
    .lean()
    .cursor();

  for await (const review of cursor) {
    pendingCount += 1;
    const validation = validateBuyerReviewText(review.text);
    if (validation.allowed) safeCount += 1;
    else blockedCount += 1;

    if (APPLY) {
      await MarketplaceProductReview.updateOne(
        { _id: review._id, status: "pending" },
        {
          $set: validation.allowed
            ? {
                status: "approved",
                moderationReason: "",
                moderatedBy: null,
                moderatedAt: null,
              }
            : {
                status: "rejected",
                moderationReason: validation.message,
                moderatedBy: null,
                moderatedAt: new Date(),
              },
        },
      );
    }
  }

  const reportReviewIds = await MarketplaceReport.distinct("review", {
    targetType: "review",
    review: { $ne: null },
  });
  let hiddenByReports = 0;
  for (const reviewId of reportReviewIds) {
    const review = await MarketplaceProductReview.findById(reviewId)
      .select("_id user status reportCount updatedAt")
      .lean();
    if (!review) continue;

    const reportWindow = review.updatedAt
      ? { createdAt: { $gte: review.updatedAt } }
      : {};
    const reporters = await MarketplaceReport.distinct("reporter", {
      targetType: "review",
      review: reviewId,
      reporter: { $ne: review.user },
      status: { $ne: "dismissed" },
      ...reportWindow,
    });

    if (reporters.length >= 3 && review.status === "approved") {
      hiddenByReports += 1;
      if (APPLY) {
        await MarketplaceProductReview.updateOne(
          { _id: reviewId, status: "approved" },
          {
            $set: {
              status: "hidden",
              moderationReason: AUTOMATIC_REPORT_REASON,
              moderatedBy: null,
              moderatedAt: new Date(),
              reportCount: reporters.length,
            },
          },
        );
      }
    }
  }

  if (APPLY) {
    await MarketplaceReport.updateMany(
      {
        targetType: "review",
        status: { $in: ["pending", "under_review"] },
      },
      {
        $set: {
          status: "resolved",
          moderator: null,
          moderatorNote:
            "Automatically moved to the independent-customer-report workflow. Review reports do not require routine admin approval.",
          moderatedAt: new Date(),
        },
      },
    );
  }

  console.log(
    JSON.stringify(
      {
        mode: APPLY ? "applied" : "dry-run",
        legacyPendingReviews: pendingCount,
        safeReviewsToPublish: safeCount,
        prohibitedReviewsToReject: blockedCount,
        reviewsToHideAfterThreeIndependentReports: hiddenByReports,
        nextStep: APPLY
          ? "Migration complete. New compliant reviews now publish automatically."
          : "Run with --apply to execute these changes.",
      },
      null,
      2,
    ),
  );
}

main()
  .catch((error) => {
    console.error("Marketplace review moderation migration failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close().catch(() => {});
    }
  });
