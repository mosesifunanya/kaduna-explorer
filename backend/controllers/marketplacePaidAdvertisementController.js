const MarketplaceSeller = require("../models/marketplaceSellerModel");
const MarketplaceAdPlan = require("../models/marketplaceAdPlanModel");
const MarketplacePaidAdvertisement = require("../models/marketplacePaidAdvertisementModel");
const AppError = require("../utils/appError");
const catchAsync = require("../utils/catchAsync");
const createNotification = require("../utils/createNotification");
const {
  addAdvertisementDuration,
} = require("./marketplaceLifecycleController");

exports.createPublicAdvertisementEnquiry = catchAsync(
  async (req, res, next) => {
    const name = String(req.body.name || "").trim();
    const email = String(req.body.email || "")
      .trim()
      .toLowerCase();
    const phone = String(req.body.phone || "").trim();
    const businessName = String(req.body.businessName || "").trim();
    const advertisementType = String(req.body.advertisementType || "other");
    const brief = String(req.body.brief || "").trim();
    const planId = String(req.body.planId || "").trim();
    if (
      !["product", "store", "banner", "homepage", "category", "other"].includes(
        advertisementType,
      )
    )
      return next(new AppError("Select a valid advertising type.", 400));
    if (
      !name ||
      name.length > 120 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      email.length > 160 ||
      !phone ||
      phone.length > 40
    )
      return next(
        new AppError(
          "Enter your name, valid email address and phone number.",
          400,
        ),
      );
    if (!brief || brief.length > 3000)
      return next(
        new AppError("Tell us briefly what you want to advertise.", 400),
      );
    let plan = null;
    if (planId) {
      if (!/^[a-f\d]{24}$/i.test(planId))
        return next(new AppError("Select a valid advertising package.", 400));
      plan = await MarketplaceAdPlan.findOne({
        _id: planId,
        isActive: true,
      }).lean();
      if (!plan)
        return next(
          new AppError("That advertising package is no longer available.", 400),
        );
    }
    const months = plan
      ? Number(plan.durationMonths) ||
        (plan.durationUnit === "months" ? Number(plan.durationValue || 0) : 0)
      : 0;
    const days = plan
      ? Number(plan.durationDays) ||
        (plan.durationUnit === "days" ? Number(plan.durationValue || 0) : 0)
      : 0;
    if (plan && ((!months && !days) || months > 12 || days > 3650))
      return next(
        new AppError(
          "The selected advertising package has an invalid duration.",
          409,
        ),
      );
    const ad = await MarketplacePaidAdvertisement.create({
      advertiserName: name,
      advertiserEmail: email,
      advertiserPhone: phone,
      businessName: businessName.slice(0, 160),
      advertisementType,
      brief,
      preferredPlacement: String(req.body.preferredPlacement || "").slice(
        0,
        160,
      ),
      productName: businessName || `${advertisementType} advertisement`,
      packageSnapshot: {
        planId: plan?._id || null,
        name: plan?.name || "Custom quotation pending",
        amount: plan ? Number(plan.amount) : 0,
        currency: "NGN",
        durationUnit:
          months && days
            ? "combined"
            : months
              ? "months"
              : days
                ? "days"
                : "days",
        durationValue: months || days,
        durationMonths: months,
        durationDays: days,
      },
      status: plan ? "awaiting_payment" : "awaiting_quote",
      paymentStatus: "awaiting_payment",
      history: [
        {
          action: "requested",
          note: plan
            ? "Public advertising enquiry submitted with selected package."
            : "Custom advertising quotation requested.",
        },
      ],
    });
    res.status(201).json({
      status: "success",
      message:
        "Your advertising enquiry has been received. Our team will contact you with payment instructions.",
      data: { enquiryId: ad._id },
    });
  },
);

exports.setAdvertisementQuote = catchAsync(async (req, res, next) => {
  const ad = await MarketplacePaidAdvertisement.findById(req.params.id);
  if (!ad) return next(new AppError("Advertising request was not found.", 404));
  if (ad.status !== "awaiting_quote")
    return next(
      new AppError("Only custom requests awaiting a quote can be quoted.", 409),
    );
  const amount = Number(req.body.amount);
  const days = Number(req.body.durationDays || 0);
  const months = Number(req.body.durationMonths || 0);
  if (
    !Number.isFinite(amount) ||
    amount < 1 ||
    amount > 100000000 ||
    (!days && !months) ||
    days < 0 ||
    days > 3650 ||
    months < 0 ||
    months > 12
  )
    return next(new AppError("Enter a valid price and duration.", 400));
  ad.packageSnapshot = {
    planId: null,
    name: String(req.body.name || "Custom advertising campaign").slice(0, 80),
    amount,
    currency: "NGN",
    durationUnit: days && months ? "combined" : months ? "months" : "days",
    durationValue: months || days,
    durationMonths: months,
    durationDays: days,
  };
  ad.status = "awaiting_payment";
  ad.history.push({
    action: "reviewed",
    note: `Admin quoted ₦${amount.toLocaleString("en-NG")} for ${months ? `${months} month(s)` : ""}${months && days ? " + " : ""}${days ? `${days} day(s)` : ""}.`,
    performedBy: req.user.id,
  });
  await ad.save();
  res.status(200).json({ status: "success", data: { advertisement: ad } });
});

exports.createMyAdvertisementRequest = catchAsync(async (req, res, next) => {
  const seller = await MarketplaceSeller.findOne({ owner: req.user.id });
  if (
    !seller ||
    seller.status !== "approved" ||
    seller.subscriptionStatus !== "active"
  ) {
    return next(
      new AppError(
        "An approved seller with an active seller subscription is required to request product advertising.",
        403,
      ),
    );
  }
  const productName = String(req.body.productName || "").trim();
  const productId = String(req.body.productId || "").trim();
  const planId = String(req.body.planId || "").trim();
  if (!productName || productName.length > 160)
    return next(new AppError("Provide a valid product name.", 400));
  if (!/^[a-f\d]{24}$/i.test(planId))
    return next(new AppError("Select a valid advertising package.", 400));
  const plan = await MarketplaceAdPlan.findOne({
    _id: planId,
    isActive: true,
  }).lean();
  if (!plan)
    return next(
      new AppError("That advertising package is no longer available.", 400),
    );
  const durationUnit = plan.durationUnit || "months";
  const durationMonths =
    Number(plan.durationMonths) ||
    (durationUnit === "months" ? Number(plan.durationValue || 1) : 0);
  const durationDays =
    Number(plan.durationDays) ||
    (durationUnit === "days" ? Number(plan.durationValue || 1) : 0);
  if (
    (!durationMonths && !durationDays) ||
    durationMonths < 0 ||
    durationMonths > 12 ||
    durationDays < 0 ||
    durationDays > 3650
  ) {
    return next(
      new AppError(
        "The selected advertising package has an invalid duration.",
        409,
      ),
    );
  }
  const ad = await MarketplacePaidAdvertisement.create({
    seller: seller._id,
    owner: req.user.id,
    productId,
    productName,
    packageSnapshot: {
      planId: plan._id,
      name: plan.name,
      amount: plan.amount,
      currency: "NGN",
      durationUnit:
        durationMonths && durationDays
          ? "combined"
          : durationMonths
            ? "months"
            : "days",
      durationValue: durationMonths || durationDays,
      durationMonths,
      durationDays,
    },
    status: "awaiting_payment",
    paymentStatus: "awaiting_payment",
    history: [
      {
        action: "requested",
        note: "Advertisement package selected by seller.",
        performedBy: req.user.id,
      },
    ],
  });
  res.status(201).json({ status: "success", data: { advertisement: ad } });
});

exports.getMyAdvertisementRequests = catchAsync(async (req, res) => {
  const advertisements = await MarketplacePaidAdvertisement.find({
    owner: req.user.id,
  })
    .sort({ createdAt: -1 })
    .lean();
  res.status(200).json({
    status: "success",
    results: advertisements.length,
    data: { advertisements },
  });
});

exports.getAdminPaidAdvertisements = catchAsync(async (_req, res) => {
  const advertisements = await MarketplacePaidAdvertisement.find()
    .populate("seller", "businessName")
    .populate("owner", "name email")
    .sort({ createdAt: -1 });
  res.status(200).json({
    status: "success",
    results: advertisements.length,
    data: { advertisements },
  });
});

exports.activatePaidAdvertisement = catchAsync(async (req, res, next) => {
  const ad = await MarketplacePaidAdvertisement.findById(req.params.id);
  if (!ad)
    return next(new AppError("Paid advertisement request was not found.", 404));
  if (ad.status === "active")
    return next(new AppError("This advertisement is already active.", 409));
  if (ad.status !== "awaiting_payment")
    return next(
      new AppError(
        "Only a pending advertisement request can be activated.",
        409,
      ),
    );
  const paymentReference = String(req.body.paymentReference || "").trim();
  if (paymentReference.length > 120)
    return next(new AppError("Payment reference is too long.", 400));
  const now = new Date();
  const expiresAt = addAdvertisementDuration(now, ad.packageSnapshot);
  ad.status = "active";
  ad.paymentStatus = "payment_confirmed";
  ad.paymentReference = paymentReference;
  ad.startedAt = now;
  ad.expiresAt = expiresAt;
  ad.activatedBy = req.user.id;
  ad.history.push(
    {
      action: "payment_confirmed",
      note: paymentReference
        ? `Payment confirmed. Reference: ${paymentReference}`
        : "Payment manually confirmed by administration.",
      performedBy: req.user.id,
      performedAt: now,
    },
    {
      action: "activated",
      note: "Paid advertisement activated by administration.",
      performedBy: req.user.id,
      performedAt: now,
    },
  );
  await ad.save();
  if (ad.owner)
    await createNotification({
      user: ad.owner,
      title: "Your advertisement is active",
      message: `Your promotion for ${ad.productName || ad.businessName || "your business"} is active until ${expiresAt.toLocaleDateString("en-NG", { timeZone: "Africa/Lagos" })}.`,
      type: "marketplace",
      href: "/marketplace/seller",
    }).catch((error) =>
      console.error(
        "Paid advertisement activation notification failed:",
        error.message,
      ),
    );
  res.status(200).json({
    status: "success",
    message: "Paid advertisement activated and expiry scheduled.",
    data: { advertisement: ad },
  });
});
