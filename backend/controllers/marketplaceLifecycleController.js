const MarketplaceSeller = require("../models/marketplaceSellerModel");
const MarketplacePaidAdvertisement = require("../models/marketplacePaidAdvertisementModel");
const MarketplaceAdvertisement = require("../models/marketplaceAdvertisementModel");
const cloudinary = require("../config/cloudinary");
const User = require("../models/userModel");
const sendEmail = require("../utils/sendEmail");
const createNotification = require("../utils/createNotification");
const {
  marketplaceSellerWelcomeEmail,
  marketplaceSubscriptionReminderEmail,
  marketplaceSubscriptionExpiredEmail,
  marketplacePaidAdvertisementActivatedEmail,
  marketplacePaidAdvertisementReminderEmail,
  marketplacePaidAdvertisementExpiredEmail,
} = require("../utils/emailTemplates");

const frontendUrl = () =>
  (process.env.FRONTEND_URL || "http://localhost:3000").replace(/\/$/, "");
const dateLabel = (value) =>
  new Date(value).toLocaleDateString("en-NG", {
    timeZone: "Africa/Lagos",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
const lagosDateKey = (value) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
const calendarDaysUntil = (expiry, now) => {
  const [ey, em, ed] = lagosDateKey(expiry).split("-").map(Number);
  const [ny, nm, nd] = lagosDateKey(now).split("-").map(Number);
  return Math.round(
    (Date.UTC(ey, em - 1, ed) - Date.UTC(ny, nm - 1, nd)) / 86400000,
  );
};

exports.addAdvertisementDuration = (start, unitOrDuration, value) => {
  const duration =
    typeof unitOrDuration === "object"
      ? unitOrDuration
      : { durationUnit: unitOrDuration, durationValue: value };
  let result = new Date(start);
  const months =
    Number(duration.durationMonths) ||
    (duration.durationUnit === "months" ? Number(duration.durationValue) : 0);
  const days =
    Number(duration.durationDays) ||
    (duration.durationUnit === "days" ? Number(duration.durationValue) : 0);
  if (months > 0) {
    const day = result.getDate();
    result.setDate(1);
    result.setMonth(result.getMonth() + months);
    const lastDay = new Date(
      result.getFullYear(),
      result.getMonth() + 1,
      0,
    ).getDate();
    result.setDate(Math.min(day, lastDay));
  }
  if (days > 0) result.setDate(result.getDate() + days);
  return result;
};

const getOwner = async (record) => {
  if (record.owner?.email) return record.owner;
  return User.findById(record.owner).select("name email").lean();
};
const sendTemplate = async ({ record, template, label, data }) => {
  const owner = await getOwner(record);
  if (!owner?.email) throw new Error(`${label}: account email is unavailable.`);
  const content = template(
    {
      name: owner.name || "there",
      ...data,
    },
    frontendUrl(),
  );
  await sendEmail({
    email: owner.email,
    subject: content.subject,
    message: content.subject,
    html: content.html,
  });
};
const claim = (
  Model,
  id,
  statusField,
  status,
  expiryField,
  expiry,
  markerField,
  claimedAt,
) =>
  Model.findOneAndUpdate(
    {
      _id: id,
      [statusField]: status,
      [expiryField]: expiry,
      [markerField]: null,
    },
    { $set: { [markerField]: claimedAt } },
    { new: true },
  ).populate("owner", "name email");
const release = (Model, id, field, claimedAt) =>
  Model.updateOne({ _id: id, [field]: claimedAt }, { $set: { [field]: null } });

const sellerData = (seller, extra = {}) => ({
  businessName: seller.businessName,
  planName: seller.subscriptionPlan?.name || "Seller subscription",
  amount: seller.subscriptionPlan?.amount || 0,
  startsAt: seller.subscriptionStartedAt,
  expiresAt: seller.subscriptionExpiresAt,
  actionUrl: `${frontendUrl()}/marketplace/seller`,
  ...extra,
});
const adData = (ad, extra = {}) => ({
  productName: ad.productName,
  planName: ad.packageSnapshot?.name || "Advertisement package",
  amount: ad.packageSnapshot?.amount || 0,
  startsAt: ad.startedAt,
  expiresAt: ad.expiresAt,
  actionUrl: `${frontendUrl()}/marketplace/seller`,
  ...extra,
});

async function processSellerLifecycle(now) {
  const activations = await MarketplaceSeller.find({
    status: "approved",
    subscriptionStatus: "active",
    subscriptionStartedAt: { $ne: null },
    subscriptionExpiresAt: { $gt: now },
    subscriptionActivationEmailSentAt: null,
  }).limit(250);

  for (const candidate of activations) {
    const claimedAt = new Date();
    const seller = await MarketplaceSeller.findOneAndUpdate(
      {
        _id: candidate._id,
        subscriptionStatus: "active",
        subscriptionExpiresAt: candidate.subscriptionExpiresAt,
        subscriptionActivationEmailSentAt: null,
      },
      {
        $set: {
          subscriptionActivationEmailSentAt: claimedAt,
          sellerWelcomeEmailSentAt: claimedAt,
        },
      },
      { new: true },
    ).populate("owner", "name email");
    if (!seller) continue;
    try {
      await sendTemplate({
        record: seller,
        template: marketplaceSellerWelcomeEmail,
        label: "Seller activation email",
        data: sellerData(seller),
      });
      await createNotification({
        user: seller.owner,
        title: "Your seller subscription is active",
        message: `Your ${seller.subscriptionPlan?.name || "seller"} subscription is active. Your shop is now eligible for public Marketplace visibility.`,
        type: "subscription",
        href: "/marketplace/seller#subscription",
        metadata: {
          event: "seller_subscription_activated",
          sellerId: String(seller._id),
        },
      });
    } catch (error) {
      await release(
        MarketplaceSeller,
        seller._id,
        "subscriptionActivationEmailSentAt",
        claimedAt,
      );
      await MarketplaceSeller.updateOne(
        { _id: seller._id },
        { $set: { sellerWelcomeEmailSentAt: null } },
      );
      console.error("Seller activation email failed:", error.message);
    }
  }

  const due = await MarketplaceSeller.find({
    status: "approved",
    subscriptionStatus: "active",
    subscriptionExpiresAt: { $lte: now },
  }).select("_id subscriptionExpiresAt");
  for (const item of due) {
    const seller = await MarketplaceSeller.findOneAndUpdate(
      {
        _id: item._id,
        subscriptionStatus: "active",
        subscriptionExpiresAt: item.subscriptionExpiresAt,
      },
      {
        $set: {
          subscriptionStatus: "expired",
          subscriptionTransitionEndsAt: new Date(
            new Date(item.subscriptionExpiresAt).getTime() + 60 * 60 * 1000,
          ),
        },
      },
      { new: true },
    );
    if (seller) {
      await createNotification({
        user: seller.owner,
        title: "Seller subscription expired",
        message:
          "Your seller subscription has expired. Contact Kaduna Explorer administration to arrange renewal.",
        type: "subscription",
        href: "/marketplace/seller#subscription",
      }).catch((error) =>
        console.error("Seller expiry notification failed:", error.message),
      );
    }
  }

  const reminderFields = {
    3: "subscriptionReminder3DaysSentAt",
    2: "subscriptionReminder2DaysSentAt",
    1: "subscriptionReminder1DaySentAt",
  };
  const candidates = await MarketplaceSeller.find({
    status: "approved",
    subscriptionStatus: "active",
    subscriptionExpiresAt: {
      $gt: now,
      $lte: new Date(now.getTime() + 5 * 86400000),
    },
  }).limit(500);

  for (const candidate of candidates) {
    const days = calendarDaysUntil(candidate.subscriptionExpiresAt, now);
    const field = reminderFields[days];
    if (!field || candidate[field]) continue;
    const claimedAt = new Date();
    const seller = await claim(
      MarketplaceSeller,
      candidate._id,
      "subscriptionStatus",
      "active",
      "subscriptionExpiresAt",
      candidate.subscriptionExpiresAt,
      field,
      claimedAt,
    );
    if (!seller) continue;
    try {
      await sendTemplate({
        record: seller,
        template: marketplaceSubscriptionReminderEmail,
        label: `${days}-day seller reminder`,
        data: sellerData(seller, { daysRemaining: days }),
      });
      await createNotification({
        user: seller.owner,
        title:
          days === 1
            ? "Seller subscription expires tomorrow"
            : `Seller subscription expires in ${days} days`,
        message: `Your ${seller.subscriptionPlan?.name || "seller"} subscription expires on ${dateLabel(seller.subscriptionExpiresAt)}.`,
        type: "subscription",
        href: "/marketplace/seller#subscription",
      }).catch((error) =>
        console.error("Seller reminder notification failed:", error.message),
      );
    } catch (error) {
      await release(MarketplaceSeller, seller._id, field, claimedAt);
      console.error(`${days}-day seller reminder failed:`, error.message);
    }
  }

  const expired = await MarketplaceSeller.find({
    status: "approved",
    subscriptionStatus: "expired",
    subscriptionExpiresAt: { $lte: now },
    subscriptionExpiredEmailSentAt: null,
  }).limit(500);
  for (const candidate of expired) {
    const claimedAt = new Date();
    const seller = await claim(
      MarketplaceSeller,
      candidate._id,
      "subscriptionStatus",
      "expired",
      "subscriptionExpiresAt",
      candidate.subscriptionExpiresAt,
      "subscriptionExpiredEmailSentAt",
      claimedAt,
    );
    if (!seller) continue;
    try {
      await sendTemplate({
        record: seller,
        template: marketplaceSubscriptionExpiredEmail,
        label: "Seller expiry email",
        data: sellerData(seller),
      });
    } catch (error) {
      await release(
        MarketplaceSeller,
        seller._id,
        "subscriptionExpiredEmailSentAt",
        claimedAt,
      );
      console.error("Seller expiry email failed:", error.message);
    }
  }
}

async function processPaidAdvertisementLifecycle(now) {
  const activations = await MarketplacePaidAdvertisement.find({
    status: "active",
    startedAt: { $ne: null },
    expiresAt: { $gt: now },
    activationEmailSentAt: null,
  }).limit(250);
  for (const candidate of activations) {
    const claimedAt = new Date();
    const ad = await MarketplacePaidAdvertisement.findOneAndUpdate(
      {
        _id: candidate._id,
        status: "active",
        expiresAt: candidate.expiresAt,
        activationEmailSentAt: null,
      },
      { $set: { activationEmailSentAt: claimedAt } },
      { new: true },
    ).populate("owner", "name email");
    if (!ad) continue;
    try {
      await sendTemplate({
        record: ad,
        template: marketplacePaidAdvertisementActivatedEmail,
        label: "Advertisement activation email",
        data: adData(ad),
      });
    } catch (error) {
      await release(
        MarketplacePaidAdvertisement,
        ad._id,
        "activationEmailSentAt",
        claimedAt,
      );
      console.error("Advertisement activation email failed:", error.message);
    }
  }

  const due = await MarketplacePaidAdvertisement.find({
    status: "active",
    expiresAt: { $lte: now },
  }).select("_id expiresAt");
  for (const item of due) {
    const expiredAd = await MarketplacePaidAdvertisement.findOneAndUpdate(
      { _id: item._id, status: "active", expiresAt: item.expiresAt },
      {
        $set: { status: "expired" },
        $push: {
          history: {
            action: "expired",
            note: "Advertising period ended automatically.",
            performedAt: now,
          },
        },
      },
      { new: true },
    );
    if (expiredAd) {
      await createNotification({
        user: expiredAd.owner,
        title: "Product advertisement expired",
        message: `Your promotion for ${expiredAd.productName} has ended. You can request a new advertising package from your Seller Studio.`,
        type: "marketplace",
        href: "/marketplace/seller",
        metadata: {
          event: "marketplace_advertisement_expired",
          advertisementId: String(expiredAd._id),
        },
      });
    }
  }

  const reminderFields = {
    3: "reminder3DaysSentAt",
    2: "reminder2DaysSentAt",
    1: "reminder1DaySentAt",
  };
  const candidates = await MarketplacePaidAdvertisement.find({
    status: "active",
    expiresAt: { $gt: now, $lte: new Date(now.getTime() + 5 * 86400000) },
  }).limit(500);
  for (const candidate of candidates) {
    const days = calendarDaysUntil(candidate.expiresAt, now);
    const field = reminderFields[days];
    if (!field || candidate[field]) continue;
    const claimedAt = new Date();
    const ad = await claim(
      MarketplacePaidAdvertisement,
      candidate._id,
      "status",
      "active",
      "expiresAt",
      candidate.expiresAt,
      field,
      claimedAt,
    );
    if (!ad) continue;
    try {
      await sendTemplate({
        record: ad,
        template: marketplacePaidAdvertisementReminderEmail,
        label: `${days}-day advertisement reminder`,
        data: adData(ad, { daysRemaining: days }),
      });
      await createNotification({
        user: ad.owner,
        title:
          days === 1
            ? "Product advertisement expires tomorrow"
            : `Product advertisement expires in ${days} days`,
        message: `Your promotion for ${ad.productName} expires on ${dateLabel(ad.expiresAt)}. Plan your next campaign before it ends.`,
        type: "marketplace",
        href: "/marketplace/seller",
        metadata: {
          event: "marketplace_advertisement_expiry_reminder",
          advertisementId: String(ad._id),
          daysRemaining: days,
        },
      });
    } catch (error) {
      await release(MarketplacePaidAdvertisement, ad._id, field, claimedAt);
      console.error(
        `${days}-day advertisement reminder failed:`,
        error.message,
      );
    }
  }

  const expired = await MarketplacePaidAdvertisement.find({
    status: "expired",
    expiresAt: { $lte: now },
    expiredEmailSentAt: null,
  }).limit(500);
  for (const candidate of expired) {
    const claimedAt = new Date();
    const ad = await claim(
      MarketplacePaidAdvertisement,
      candidate._id,
      "status",
      "expired",
      "expiresAt",
      candidate.expiresAt,
      "expiredEmailSentAt",
      claimedAt,
    );
    if (!ad) continue;
    try {
      await sendTemplate({
        record: ad,
        template: marketplacePaidAdvertisementExpiredEmail,
        label: "Advertisement expiry email",
        data: adData(ad),
      });
    } catch (error) {
      await release(
        MarketplacePaidAdvertisement,
        ad._id,
        "expiredEmailSentAt",
        claimedAt,
      );
      console.error("Advertisement expiry email failed:", error.message);
    }
  }
}

async function processExpiredSellerApplicationTrash(now) {
  const expired = await MarketplaceSeller.find({
    applicationDeletedAt: { $ne: null },
    permanentDeleteAt: { $lte: now },
  })
    .select("_id businessName")
    .limit(250)
    .lean();

  for (const item of expired) {
    const removed = await MarketplaceSeller.findOneAndDelete({
      _id: item._id,
      applicationDeletedAt: { $ne: null },
      permanentDeleteAt: { $lte: now },
    });
    if (!removed) continue;
    const admins = await User.find({ role: "admin" }).select("_id").lean();
    await Promise.all(
      admins.map((admin) =>
        createNotification({
          user: admin._id,
          title: "Seller application permanently deleted",
          message: `${item.businessName} passed the 24-hour recovery period and was permanently deleted.`,
          type: "marketplace",
          href: "/admin/marketplace-sellers",
          metadata: {
            event: "seller_application_permanently_deleted",
            sellerId: String(item._id),
          },
        }),
      ),
    );
  }
}

async function processExpiredMarketplaceCampaigns(now) {
  const cutoff = new Date(now.getTime() - 5 * 60 * 60 * 1000);
  const due = await MarketplaceAdvertisement.find({
    endsAt: { $ne: null, $lte: cutoff },
  })
    .select("_id endsAt image.publicId")
    .limit(250)
    .lean();
  for (const campaign of due) {
    const current = await MarketplaceAdvertisement.findOne({
      _id: campaign._id,
      endsAt: campaign.endsAt,
    })
      .select("_id image.publicId")
      .lean();
    if (!current) continue;
    try {
      if (current.image?.publicId) {
        await cloudinary.uploader.destroy(current.image.publicId, {
          resource_type: "image",
        });
      }
    } catch (error) {
      console.error(
        "Expired campaign Cloudinary cleanup failed; database record retained for retry:",
        error.message,
      );
      continue;
    }
    await MarketplaceAdvertisement.findOneAndDelete({
      _id: campaign._id,
      endsAt: campaign.endsAt,
    });
  }
}

exports.runSellerSubscriptionLifecycle = async () =>
  processSellerLifecycle(new Date());

exports.runMarketplaceLifecycleJobs = async () => {
  const now = new Date();
  await processSellerLifecycle(now);
  await processPaidAdvertisementLifecycle(now);
  await processExpiredMarketplaceCampaigns(now);
};
