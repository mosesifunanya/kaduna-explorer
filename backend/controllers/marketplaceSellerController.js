const MarketplaceSeller = require("../models/marketplaceSellerModel");
const MarketplaceSubscriptionPlan = require("../models/marketplaceSubscriptionPlanModel");
const MarketplaceMoodCategory = require("../models/marketplaceMoodCategoryModel");
const MarketplaceSetting = require("../models/marketplaceSettingModel");
const MarketplaceProduct = require("../models/marketplaceProductModel");
const {
  validateSellerPublicText,
} = require("../utils/marketplaceContentModeration");
const {
  readCloudinaryAsset,
  readCloudinaryAssets,
  verifyCloudinaryAssets,
} = require("../utils/cloudinaryAsset");
const {
  ensureDefaultStoreProfile,
  slugifyMarketplaceStore,
} = require("../utils/marketplaceStoreProfiles");
const {
  destroyCloudinaryAssetIfUnreferenced,
} = require("../utils/cloudinaryCleanup");
const AppError = require("../utils/appError");
const cloudinary = require("../config/cloudinary");
const catchAsync = require("../utils/catchAsync");
const createNotification = require("../utils/createNotification");
const sendEmail = require("../utils/sendEmail");
const getAdminNotificationEmail = require("../utils/getAdminNotificationEmail");
const User = require("../models/userModel");
const {
  marketplaceSellerWelcomeEmail,
  marketplaceSubscriptionReminderEmail,
  marketplaceSubscriptionExpiredEmail,
  marketplaceSellerApplicationEmail,
  marketplaceSellerDecisionEmail,
  marketplaceSellerVisibilityEmail,
  marketplaceSellerAdminNotificationEmail,
} = require("../utils/emailTemplates");

const frontendUrl = () =>
  (process.env.FRONTEND_URL || "http://localhost:3000").replace(/\/$/, "");

const uploadSellerVerificationPhotos = async (files = []) => {
  if (!files.length) return [];
  if (files.length > 2) {
    throw new AppError(
      "You can upload up to 2 shop verification photos while applying.",
      400,
    );
  }
  const uploaded = [];
  try {
    for (const file of files) {
      if (!file?.buffer)
        throw new AppError("A shop verification photo could not be read.", 400);
      const result = await new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          {
            folder: "kaduna-explorer/marketplace/seller-verification",
            resource_type: "image",
            type: "authenticated",
            transformation: [{ quality: "auto", fetch_format: "auto" }],
          },
          (error, response) => (error ? reject(error) : resolve(response)),
        );
        stream.end(file.buffer);
      });
      uploaded.push({
        publicId: result.public_id,
        format: result.format || "jpg",
        resourceType: "image",
        uploadedAt: new Date(),
      });
    }
    return uploaded;
  } catch (error) {
    await Promise.allSettled(
      uploaded.map((photo) =>
        cloudinary.uploader.destroy(photo.publicId, {
          resource_type: photo.resourceType,
          type: "authenticated",
        }),
      ),
    );
    throw error instanceof AppError
      ? error
      : new AppError(
          "Your shop verification photos could not be uploaded. Please try again.",
          502,
        );
  }
};

const removeSellerVerificationPhotos = async (photos = []) => {
  await Promise.allSettled(
    photos
      .filter((photo) => photo?.publicId)
      .map((photo) =>
        cloudinary.uploader.destroy(photo.publicId, {
          resource_type: photo.resourceType || "image",
          type: "authenticated",
        }),
      ),
  );
};

const sellerApplicationForResponse = (application) => {
  const value = application?.toObject
    ? application.toObject()
    : { ...application };
  const photos = value.verificationPhotos || [];
  value.verificationPhotoCount = photos.length;
  delete value.verificationPhotos;
  return value;
};

const getSellerVerificationPhotoUrl = (photo) =>
  cloudinary.url(photo.publicId, {
    secure: true,
    resource_type: photo.resourceType || "image",
    type: "authenticated",
    sign_url: true,
    format: photo.format || "jpg",
  });

const sendSellerLifecycleEmailSafely = async (
  seller,
  templateFactory,
  label,
  event = {},
) => {
  try {
    const User = require("../models/userModel");
    const owner = seller.owner?.email
      ? seller.owner
      : await User.findById(seller.owner).select("name email").lean();
    if (!owner?.email) return;
    const content = templateFactory(
      {
        name: owner.name || "there",
        businessName: seller.businessName,
        status: seller.status,
        adminNote: seller.adminNote,
        subscriptionStatus: seller.subscriptionStatus,
        subscriptionPausedReason: seller.subscriptionPausedReason,
        subscriptionExpiresAt: seller.subscriptionExpiresAt,
        ...event,
      },
      frontendUrl(),
    );
    await sendEmail({
      email: owner.email,
      subject: content.subject,
      message: content.subject,
      html: content.html,
    });
  } catch (error) {
    console.error(`${label} could not be sent:`, error.message);
  }
};

const sendSellerAdminNotificationSafely = async (
  seller,
  eventLabel,
  label = "Seller admin notification",
) => {
  try {
    const owner = await User.findById(seller.owner).select("name email").lean();
    const recipient = getAdminNotificationEmail();
    if (!recipient) {
      console.warn(
        `${label}: no notification mailbox could be resolved. Check EMAIL_USERNAME or EMAIL_FROM.`,
      );
      return;
    }

    const content = marketplaceSellerAdminNotificationEmail(
      {
        ...(seller.toObject?.() || seller),
        name: owner?.name || "Not provided",
        email: owner?.email || "Not provided",
      },
      eventLabel,
      frontendUrl(),
    );

    await sendEmail({
      email: recipient,
      subject: content.subject,
      message: content.subject,
      html: content.html,
    });
  } catch (error) {
    console.error(`${label} could not be sent:`, error.message);
  }
};

const sendSellerEmailSafely = async (seller, templateFactory, label) => {
  try {
    const owner = seller.owner?.email
      ? seller.owner
      : await require("../models/userModel")
          .findById(seller.owner)
          .select("name email")
          .lean();
    if (!owner?.email) return false;
    const content = templateFactory(
      {
        name: owner.name,
        businessName: seller.businessName,
        planName: seller.subscriptionPlan?.name || "Seller subscription",
        amount: seller.subscriptionPlan?.amount || 0,
        startsAt: seller.subscriptionStartedAt,
        expiresAt: seller.subscriptionExpiresAt,
        actionUrl: `${frontendUrl()}/marketplace/seller`,
      },
      frontendUrl(),
    );
    await sendEmail({
      email: owner.email,
      subject: content.subject,
      message: content.subject,
      html: content.html,
    });
    return true;
  } catch (error) {
    console.error(`${label} email could not be sent:`, error.message);
    return false;
  }
};
const pauseSellerSubscription = (
  seller,
  reason,
  performedBy,
  now = new Date(),
) => {
  if (
    seller.subscriptionStatus !== "active" ||
    !seller.subscriptionExpiresAt ||
    new Date(seller.subscriptionExpiresAt) <= now
  )
    return false;

  const expiry = new Date(seller.subscriptionExpiresAt);
  const remainingMs = Math.max(0, expiry.getTime() - now.getTime());
  if (!remainingMs) return false;

  if (!Number(seller.subscriptionDurationMs)) {
    const startedAt = seller.subscriptionStartedAt
      ? new Date(seller.subscriptionStartedAt)
      : now;
    seller.subscriptionDurationMs = Math.max(
      remainingMs,
      expiry.getTime() - startedAt.getTime(),
    );
  }
  seller.subscriptionPausedAt = now;
  seller.subscriptionPausedRemainingMs = remainingMs;
  seller.subscriptionPausedReason = reason;
  seller.subscriptionStatus = "paused";
  seller.subscriptionTransitionEndsAt = null;
  seller.subscriptionHistory.push({
    action: "paused",
    planName: seller.subscriptionPlan?.name || "Seller subscription",
    amount: seller.subscriptionPlan?.amount || 0,
    startedAt: seller.subscriptionStartedAt || now,
    expiresAt: seller.subscriptionExpiresAt,
    note:
      reason === "suspension"
        ? "Remaining paid subscription time paused while seller access is suspended."
        : "Remaining paid subscription time paused while requested corrections are reviewed.",
    performedBy,
    performedAt: now,
  });
  return true;
};

const resumeSellerSubscription = (seller, performedBy, now = new Date()) => {
  if (
    seller.subscriptionStatus !== "paused" ||
    !Number.isFinite(Number(seller.subscriptionPausedRemainingMs))
  )
    return false;

  const remainingMs = Math.max(0, Number(seller.subscriptionPausedRemainingMs));
  if (!remainingMs) {
    seller.subscriptionStatus = "expired";
    seller.subscriptionPausedAt = null;
    seller.subscriptionPausedRemainingMs = null;
    seller.subscriptionPausedReason = null;
    return false;
  }

  const expiresAt = new Date(now.getTime() + remainingMs);
  seller.subscriptionStatus = "active";
  seller.subscriptionExpiresAt = expiresAt;
  seller.subscriptionTransitionEndsAt = null;
  seller.subscriptionPausedAt = null;
  seller.subscriptionPausedRemainingMs = null;
  seller.subscriptionPausedReason = null;
  seller.subscriptionHistory.push({
    action: "resumed",
    planName: seller.subscriptionPlan?.name || "Seller subscription",
    amount: seller.subscriptionPlan?.amount || 0,
    startedAt: now,
    expiresAt,
    note: "The seller was restored and their preserved subscription time has resumed.",
    performedBy,
    performedAt: now,
  });
  return true;
};

const migrateLegacyVisibilityDeactivations = async () => {
  const now = new Date();
  await MarketplaceSeller.updateMany(
    {
      subscriptionStatus: "deactivated",
      paymentStatus: "payment_confirmed",
      subscriptionStartedAt: { $ne: null },
      subscriptionExpiresAt: { $gt: now },
    },
    {
      $set: { subscriptionStatus: "active", isStoreVisible: false },
      $push: {
        subscriptionHistory: {
          action: "visibility_deactivated",
          note: "Legacy visibility deactivation migrated without cancelling the paid subscription.",
          performedAt: now,
        },
      },
    },
  );
};

const {
  GOOGLE_PLACES_API_KEY,
  fetchJson,
  KADUNA_BOUNDS,
} = require("./placesSearchConfig");

const KADUNA_LGA_NAMES = [
  "Birnin Gwari",
  "Chikun",
  "Giwa",
  "Igabi",
  "Ikara",
  "Jaba",
  "Jema'a",
  "Kachia",
  "Kaduna North",
  "Kaduna South",
  "Kagarko",
  "Kaura",
  "Kauru",
  "Kubau",
  "Kudan",
  "Lere",
  "Makarfi",
  "Sabon Gari",
  "Sanga",
  "Soba",
  "Zangon Kataf",
  "Zaria",
  "Kajuru",
];
const normalizeLga = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/\b(local government area|lga)\b/g, "")
    .replace(/[^a-z0-9']/g, "")
    .trim();

// Calendar-month arithmetic with safe month-end handling (Jan 31 + 1 month = Feb month-end).
const addCalendarMonths = (date, months) => {
  const source = new Date(date);
  const day = source.getDate();
  const result = new Date(source);
  result.setDate(1);
  result.setMonth(result.getMonth() + Number(months));
  const lastDay = new Date(
    result.getFullYear(),
    result.getMonth() + 1,
    0,
  ).getDate();
  result.setDate(Math.min(day, lastDay));
  return result;
};
const getPlanDuration = (plan = {}) => {
  const legacyUnit = plan.durationUnit || "months";
  const durationMonths =
    Number(plan.durationMonths) ||
    (legacyUnit === "months" ? Number(plan.durationValue) || 1 : 0);
  const durationDays =
    Number(plan.durationDays) ||
    (legacyUnit === "days" ? Number(plan.durationValue) || 1 : 0);
  const durationUnit =
    durationMonths && durationDays
      ? "combined"
      : durationMonths
        ? "months"
        : "days";
  return {
    durationUnit,
    durationValue: durationMonths || durationDays,
    durationMonths,
    durationDays,
  };
};

const addPlanDuration = (date, duration) => {
  let result = new Date(date);
  if (Number(duration.durationMonths) > 0) {
    result = addCalendarMonths(result, Number(duration.durationMonths));
  }
  if (Number(duration.durationDays) > 0) {
    result.setDate(result.getDate() + Number(duration.durationDays));
  }
  return result;
};

const editableFields = [
  "businessName",
  "businessDescription",
  "category",
  "contactPhone",
  "contactEmail",
  "state",
  "city",
  "lga",
  "cacRegistrationNumber",
  "address",
  "location",
  "applicationNote",
];

const pickApplicationFields = (body = {}) =>
  editableFields.reduce((result, field) => {
    if (body[field] !== undefined) result[field] = body[field];
    return result;
  }, {});

const normalizeApplication = (body) => {
  const data = pickApplicationFields(body);

  // Seller applications are submitted as multipart/form-data because they
  // include verification photos. FormData serializes the GeoJSON location
  // into a string, so parse it before validating its coordinates.
  if (typeof data.location === "string") {
    try {
      data.location = JSON.parse(data.location);
    } catch {
      throw new AppError(
        "Your business map location could not be read. Please select the location on the map again.",
        400,
      );
    }
  }

  const coordinates = data.location?.coordinates;

  if (
    data.location?.type !== "Point" ||
    !Array.isArray(coordinates) ||
    coordinates.length !== 2
  ) {
    throw new AppError("Please pin your business location on the map.", 400);
  }

  const [longitude, latitude] = coordinates.map(Number);
  if (
    !Number.isFinite(longitude) ||
    !Number.isFinite(latitude) ||
    longitude < -180 ||
    longitude > 180 ||
    latitude < -90 ||
    latitude > 90
  ) {
    throw new AppError("Please provide valid business map coordinates.", 400);
  }

  data.location = {
    type: "Point",
    coordinates: [longitude, latitude],
  };

  if (!data.lga || !String(data.lga).trim()) {
    throw new AppError("Please select your Local Government Area.", 400);
  }
  data.lga = String(data.lga).trim();
  data.cacRegistrationNumber = String(data.cacRegistrationNumber || "").trim();

  // Seller categories must match the same active category catalogue used by product listings.
  data.category = String(data.category || "").trim();
  if (!data.category) {
    throw new AppError("Please choose an active Marketplace category.", 400);
  }
  // Kaduna-only marketplace.
  data.state = "Kaduna";
  return data;
};

// Seller address search reuses the project's existing Google Places key and
// shared request helper. The key stays on the backend.
exports.getSellerAddressSuggestions = catchAsync(async (req, res, next) => {
  const input = String(req.query.input || "").trim();
  if (input.length < 3) {
    return res
      .status(200)
      .json({ status: "success", data: { suggestions: [] } });
  }
  if (!GOOGLE_PLACES_API_KEY) {
    return next(
      new AppError("Google Places is not configured on the server.", 503),
    );
  }

  const response = await fetchJson(
    "https://places.googleapis.com/v1/places:autocomplete",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": GOOGLE_PLACES_API_KEY,
        "X-Goog-FieldMask":
          "suggestions.placePrediction.placeId,suggestions.placePrediction.text.text",
      },
      body: JSON.stringify({
        input,
        includedRegionCodes: ["ng"],
        languageCode: "en",
        locationRestriction: {
          rectangle: {
            low: {
              latitude: KADUNA_BOUNDS.south,
              longitude: KADUNA_BOUNDS.west,
            },
            high: {
              latitude: KADUNA_BOUNDS.north,
              longitude: KADUNA_BOUNDS.east,
            },
          },
        },
      }),
      timeoutMs: 12000,
    },
  );

  const suggestions = (response.suggestions || [])
    .map((item) => item.placePrediction)
    .filter((item) => item?.placeId && item?.text?.text)
    .slice(0, 6)
    .map((item) => ({ placeId: item.placeId, description: item.text.text }));

  res.status(200).json({ status: "success", data: { suggestions } });
});

// Resolve a device GPS coordinate into a Google street address. This is deliberately
// separate from Places Autocomplete: GPS must never trigger a text-search request.
exports.reverseGeocodeSellerLocation = catchAsync(async (req, res, next) => {
  const latitude = Number(req.query.latitude);
  const longitude = Number(req.query.longitude);

  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return next(new AppError("Please provide valid GPS coordinates.", 400));
  }

  if (
    latitude < KADUNA_BOUNDS.south ||
    latitude > KADUNA_BOUNDS.north ||
    longitude < KADUNA_BOUNDS.west ||
    longitude > KADUNA_BOUNDS.east
  ) {
    return next(
      new AppError("Your GPS location must be within Kaduna State.", 400),
    );
  }

  if (!GOOGLE_PLACES_API_KEY) {
    return next(
      new AppError(
        "Google Maps Geocoding is not configured on the server.",
        503,
      ),
    );
  }

  const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
  url.searchParams.set("latlng", `${latitude},${longitude}`);
  url.searchParams.set("key", GOOGLE_PLACES_API_KEY);
  url.searchParams.set("language", "en");

  const response = await fetchJson(url.toString(), {
    method: "GET",
    timeoutMs: 12000,
  });
  if (
    response.status !== "OK" ||
    !Array.isArray(response.results) ||
    !response.results.length
  ) {
    const message =
      response.status === "ZERO_RESULTS"
        ? "Google could not find a street address at this GPS location. You can enter the address manually."
        : response.error_message ||
          `Google Geocoding failed (${response.status || "unknown status"}).`;
    return next(
      new AppError(message, response.status === "ZERO_RESULTS" ? 404 : 502),
    );
  }

  const results = response.results;
  const components = results.flatMap(
    (result) => result.address_components || [],
  );
  const findComponent = (types) => {
    for (const result of results) {
      const found = (result.address_components || []).find((component) =>
        types.some((type) => component.types?.includes(type)),
      );
      if (found?.long_name) return found.long_name;
    }
    return "";
  };
  const componentCandidates = components.flatMap((component) => [
    component.long_name,
    component.short_name,
  ]);
  const matchedLga =
    KADUNA_LGA_NAMES.find((lga) =>
      componentCandidates.some(
        (candidate) => normalizeLga(candidate) === normalizeLga(lga),
      ),
    ) || "";

  const streetNumber = findComponent(["street_number"]);
  const route = findComponent(["route"]);
  const neighbourhood = findComponent([
    "neighborhood",
    "sublocality_level_1",
    "sublocality",
  ]);
  const sublocality = findComponent([
    "sublocality_level_2",
    "sublocality_level_3",
  ]);
  const city = findComponent([
    "locality",
    "postal_town",
    "administrative_area_level_2",
  ]);
  const state = findComponent(["administrative_area_level_1"]) || "Kaduna";
  const country = findComponent(["country"]) || "Nigeria";
  const addressParts = [
    [streetNumber, route].filter(Boolean).join(" "),
    neighbourhood,
    sublocality,
    city,
    matchedLga,
    state,
    country,
  ].filter(
    (part, index, all) =>
      part &&
      all.findIndex((item) => normalizeLga(item) === normalizeLga(part)) ===
        index,
  );
  const bestResult =
    results.find((result) =>
      (result.types || []).some((type) =>
        ["street_address", "premise", "subpremise", "route"].includes(type),
      ),
    ) || results[0];

  res.status(200).json({
    status: "success",
    data: {
      place: {
        address: addressParts.join(", ") || bestResult.formatted_address,
        formattedAddress: bestResult.formatted_address,
        streetNumber,
        street: route,
        neighbourhood,
        sublocality,
        city,
        lga: matchedLga,
        state,
        country,
        latitude,
        longitude,
        location: { type: "Point", coordinates: [longitude, latitude] },
        addressComponents: bestResult.address_components || [],
        placeId: bestResult.place_id || "",
      },
    },
  });
});

exports.getSellerAddressDetails = catchAsync(async (req, res, next) => {
  const placeId = String(req.params.placeId || "").trim();
  if (!placeId || placeId.length > 512 || /[/?#\s]/.test(placeId)) {
    return next(new AppError("A valid Google Place ID is required.", 400));
  }
  if (!GOOGLE_PLACES_API_KEY) {
    return next(
      new AppError("Google Places is not configured on the server.", 503),
    );
  }

  const response = await fetchJson(
    `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`,
    {
      method: "GET",
      headers: {
        "X-Goog-Api-Key": GOOGLE_PLACES_API_KEY,
        "X-Goog-FieldMask": "id,formattedAddress,location,addressComponents",
      },
      timeoutMs: 12000,
    },
  );

  const latitude = Number(response.location?.latitude);
  const longitude = Number(response.location?.longitude);
  if (
    !response.formattedAddress ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude)
  ) {
    return next(
      new AppError(
        "Google did not return a complete address and location.",
        502,
      ),
    );
  }
  if (
    latitude < KADUNA_BOUNDS.south ||
    latitude > KADUNA_BOUNDS.north ||
    longitude < KADUNA_BOUNDS.west ||
    longitude > KADUNA_BOUNDS.east
  ) {
    return next(
      new AppError(
        "Please select a business address within Kaduna State.",
        400,
      ),
    );
  }

  const components = Array.isArray(response.addressComponents)
    ? response.addressComponents
    : [];
  const findComponent = (types) =>
    components.find((component) =>
      types.some((type) => component.types?.includes(type)),
    )?.longText || "";
  const lgaCandidates = components.flatMap((component) => [
    component.longText,
    component.shortText,
  ]);
  const matchedLga =
    KADUNA_LGA_NAMES.find((lga) =>
      lgaCandidates.some(
        (candidate) => normalizeLga(candidate) === normalizeLga(lga),
      ),
    ) || "";

  res.status(200).json({
    status: "success",
    data: {
      place: {
        placeId: response.id || placeId,
        address: response.formattedAddress,
        latitude,
        longitude,
        city: findComponent([
          "locality",
          "administrative_area_level_2",
          "sublocality",
        ]),
        // Kaduna LGAs are commonly returned as administrative level 2 or 3.
        // Never use administrative_area_level_1 because that is the state.
        lga:
          matchedLga ||
          findComponent([
            "administrative_area_level_2",
            "administrative_area_level_3",
            "sublocality_level_1",
            "sublocality",
          ]),
        lgaCandidates,
      },
    },
  });
});

const STORE_BRANDING_FOLDER = "kaduna-explorer/marketplace/store-branding";
const STORE_GALLERY_FOLDER = "kaduna-explorer/marketplace/stores";
const SOCIAL_DOMAINS = {
  instagram: ["instagram.com", "www.instagram.com"],
  facebook: ["facebook.com", "www.facebook.com", "fb.com"],
  tiktok: ["tiktok.com", "www.tiktok.com"],
  youtube: ["youtube.com", "www.youtube.com", "youtu.be"],
  x: ["x.com", "www.x.com", "twitter.com", "www.twitter.com"],
  linkedin: ["linkedin.com", "www.linkedin.com"],
};

const normalizeStoreLocation = (value) => {
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch {
      throw new AppError(
        "Please select a valid shop location on the map.",
        400,
      );
    }
  }
  if (value == null) return undefined;
  const coordinates = value.coordinates;
  if (
    value.type !== "Point" ||
    !Array.isArray(coordinates) ||
    coordinates.length !== 2
  )
    throw new AppError("Please select a valid shop location on the map.", 400);
  const [longitude, latitude] = coordinates.map(Number);
  if (
    !Number.isFinite(longitude) ||
    !Number.isFinite(latitude) ||
    longitude < -180 ||
    longitude > 180 ||
    latitude < -90 ||
    latitude > 90
  )
    throw new AppError("Please provide valid shop coordinates.", 400);
  return { type: "Point", coordinates: [longitude, latitude] };
};

const normalizeStoreSocialLinks = async (links = []) => {
  if (!Array.isArray(links))
    throw new AppError("Social profiles must be a list.", 400);
  const settings = await MarketplaceSetting.findOne({
    key: "marketplace",
  }).lean();
  const configured = settings?.socialPlatforms?.length
    ? settings.socialPlatforms.filter((item) => item.enabled !== false)
    : Object.entries(SOCIAL_DOMAINS).map(([platform, domains]) => ({
        platform,
        domains,
        enabled: true,
      }));
  const allowed = new Map(
    configured.map((item) => [item.platform, item.domains || []]),
  );
  const seenPlatforms = new Set();
  return links.map((entry) => {
    const platform = String(entry?.platform || "").toLowerCase();
    if (seenPlatforms.has(platform))
      throw new AppError(
        "Each approved social platform can only be added once.",
        400,
      );
    seenPlatforms.add(platform);
    const domains = allowed.get(platform);
    if (!domains?.length)
      throw new AppError(
        "This business social platform is not currently allowed.",
        400,
      );
    let parsed;
    try {
      parsed = new URL(String(entry?.url || ""));
    } catch {
      throw new AppError("Enter a valid business social profile URL.", 400);
    }
    if (
      parsed.protocol !== "https:" ||
      !domains.includes(parsed.hostname.toLowerCase()) ||
      parsed.username ||
      parsed.password
    )
      throw new AppError(
        "Only approved HTTPS business profile URLs are allowed.",
        400,
      );
    parsed.search = "";
    parsed.hash = "";
    return {
      platform,
      url: parsed.toString(),
      isActive: entry?.isActive !== false,
    };
  });
};

exports.getMarketplaceSocialPlatforms = catchAsync(async (req, res) => {
  let settings = await MarketplaceSetting.findOne({
    key: "marketplace",
  }).lean();
  if (!settings)
    settings = await MarketplaceSetting.create({ key: "marketplace" });
  res.status(200).json({
    status: "success",
    data: {
      platforms: (settings.socialPlatforms || []).filter(
        (item) => item.enabled !== false,
      ),
    },
  });
});

exports.getAdminMarketplaceSocialPlatforms = catchAsync(async (req, res) => {
  let settings = await MarketplaceSetting.findOne({
    key: "marketplace",
  }).lean();
  if (!settings)
    settings = await MarketplaceSetting.create({ key: "marketplace" });
  res.status(200).json({
    status: "success",
    data: { platforms: settings.socialPlatforms || [] },
  });
});

exports.updateMarketplaceSocialPlatforms = catchAsync(async (req, res) => {
  const incoming = req.body.platforms;
  if (!Array.isArray(incoming) || incoming.length > 6)
    throw new AppError("Provide a valid social platform allowlist.", 400);
  const allowedNames = new Set(Object.keys(SOCIAL_DOMAINS));
  const platforms = incoming.map((item) => {
    const platform = String(item.platform || "").toLowerCase();
    const domains = Array.isArray(item.domains)
      ? item.domains
          .map((domain) => String(domain).trim().toLowerCase())
          .filter(Boolean)
      : [];
    if (!allowedNames.has(platform) || domains.length < 1 || domains.length > 8)
      throw new AppError(
        "Each platform must have a valid domain allowlist.",
        400,
      );
    if (domains.some((domain) => !/^(?:[a-z0-9-]+\.)+[a-z]{2,}$/i.test(domain)))
      throw new AppError("Enter valid social platform domains.", 400);
    return {
      platform,
      domains: [...new Set(domains)],
      enabled: item.enabled !== false,
    };
  });
  if (new Set(platforms.map((item) => item.platform)).size !== platforms.length)
    throw new AppError("Each social platform can only appear once.", 400);
  const settings = await MarketplaceSetting.findOneAndUpdate(
    { key: "marketplace" },
    { $set: { socialPlatforms: platforms } },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
  );
  res
    .status(200)
    .json({ status: "success", data: { platforms: settings.socialPlatforms } });
});

const getApprovedSeller = async (userId) => {
  const seller = await MarketplaceSeller.findOne({ owner: userId });
  if (!seller || seller.status !== "approved")
    throw new AppError("Your approved seller account is required.", 403);
  return seller;
};

const getSellerWithActiveSubscription = async (userId) => {
  const seller = await getApprovedSeller(userId);
  if (
    seller.subscriptionStatus !== "active" ||
    !seller.subscriptionExpiresAt ||
    new Date(seller.subscriptionExpiresAt) <= new Date()
  )
    throw new AppError(
      "An active seller subscription is required to manage stores.",
      403,
    );
  await ensureDefaultStoreProfile(seller);
  return seller;
};

exports.getMyStoreProfiles = catchAsync(async (req, res) => {
  const seller = await MarketplaceSeller.findOne({ owner: req.user._id });
  if (!seller || seller.status !== "approved")
    throw new AppError("Your approved seller account was not found.", 404);
  const hasPaidActiveSubscription =
    seller.subscriptionStatus === "active" &&
    seller.subscriptionExpiresAt &&
    new Date(seller.subscriptionExpiresAt) > new Date();
  const defaultStore = hasPaidActiveSubscription
    ? await ensureDefaultStoreProfile(seller)
    : seller.storeProfiles?.find((store) => store.isDefault) || null;
  const freshSeller = await MarketplaceSeller.findById(seller._id).lean();
  const products = await MarketplaceProduct.find({ seller: seller._id })
    .select("storeId images")
    .lean();
  const usage =
    products.reduce((sum, product) => sum + (product.images?.length || 0), 0) +
    (freshSeller.storeProfiles || []).reduce(
      (sum, store) => sum + (store.gallery?.length || 0),
      0,
    );
  res.status(200).json({
    status: "success",
    data: {
      stores: freshSeller.storeProfiles || [],
      branding: {
        logo: freshSeller.storeLogo || null,
        banner: freshSeller.storeBanner || null,
      },
      limits: {
        storeLimit: freshSeller.subscriptionPlan?.storeLimit ?? 1,
        storesEnabled: freshSeller.subscriptionPlan?.storesEnabled !== false,
        storeImages: freshSeller.subscriptionPlan?.storeImages ?? 5,
        storeImagesEnabled:
          freshSeller.subscriptionPlan?.storeImagesEnabled !== false,
        totalMarketplaceImages:
          freshSeller.subscriptionPlan?.totalMarketplaceImages ?? 100,
        totalMarketplaceImagesEnabled:
          freshSeller.subscriptionPlan?.totalMarketplaceImagesEnabled !== false,
        maxImageSizeMB: freshSeller.subscriptionPlan?.maxImageSizeMB ?? 20,
        businessSocialLinks:
          freshSeller.subscriptionPlan?.businessSocialLinks ?? 1,
        businessSocialLinksEnabled:
          freshSeller.subscriptionPlan?.businessSocialLinksEnabled !== false,
        businessSocialLinksUsed: (freshSeller.storeProfiles || []).reduce(
          (sum, store) =>
            sum +
            (store.socialLinks || []).filter(
              (link) => link.isActive !== false && link.isRemoved !== true,
            ).length,
          0,
        ),
      },
      usage: {
        stores: (freshSeller.storeProfiles || []).filter(
          (store) => store.isActive !== false,
        ).length,
        storeImages: (freshSeller.storeProfiles || []).reduce(
          (sum, store) => sum + (store.gallery?.length || 0),
          0,
        ),
        totalMarketplaceImages: usage,
      },
      defaultStoreId: String(defaultStore?._id || ""),
      sellerStatus: freshSeller.status,
      subscriptionStatus: freshSeller.subscriptionStatus,
      subscriptionExpiresAt: freshSeller.subscriptionExpiresAt,
    },
  });
});

exports.createMyStoreProfile = catchAsync(async (req, res) => {
  const seller = await getSellerWithActiveSubscription(req.user._id);
  const activeStores = seller.storeProfiles.filter(
    (store) => store.isActive !== false,
  );
  if (activeStores.length >= 1)
    throw new AppError(
      "Each seller account has one storefront. Manage your existing Store Profile instead of creating another.",
      403,
    );

  const name = String(req.body.name || "").trim();
  const description = String(req.body.description || "").trim();
  const address = String(req.body.address || "").trim();
  const city = String(req.body.city || "Kaduna").trim();
  const category = String(req.body.category || "").trim();
  if (name.length < 2 || !address || !city || !category)
    throw new AppError(
      "Provide the store name, category, physical address and city.",
      400,
    );
  const moderation = validateSellerPublicText(description);
  if (!moderation.allowed) throw new AppError(moderation.message, 400);
  const categoryMatch = await MarketplaceMoodCategory.findOne({
    name: category,
    isActive: true,
  })
    .select("name")
    .lean();
  if (!categoryMatch)
    throw new AppError("Please choose an active Marketplace category.", 400);
  const location = normalizeStoreLocation(req.body.location);
  const slugBase = slugifyMarketplaceStore(name);
  const suffix = `${String(seller._id).slice(-5)}-${Date.now().toString(36).slice(-4)}`;
  const store = {
    name,
    slug: `${slugBase}-${suffix}`,
    description,
    category: categoryMatch.name,
    address,
    city,
    lga: String(req.body.lga || "").trim(),
    location,
    isDefault: false,
    isActive: true,
  };
  seller.storeProfiles.push(store);
  await seller.save();
  const created = seller.storeProfiles[seller.storeProfiles.length - 1];
  res.status(201).json({ status: "success", data: { store: created } });
});

exports.updateMyStoreProfile = catchAsync(async (req, res) => {
  const seller = await getSellerWithActiveSubscription(req.user._id);
  const store = seller.storeProfiles.id(req.params.storeId);
  if (!store) throw new AppError("Store not found.", 404);
  const textFields = ["name", "description", "address", "city", "lga"];
  for (const field of textFields) {
    if (req.body[field] === undefined) continue;
    const value = String(req.body[field]).trim();
    if (field === "description") {
      const moderation = validateSellerPublicText(value);
      if (!moderation.allowed) throw new AppError(moderation.message, 400);
    }
    store[field] = value;
  }
  if (req.body.category !== undefined) {
    const category = await MarketplaceMoodCategory.findOne({
      name: String(req.body.category).trim(),
      isActive: true,
    })
      .select("name")
      .lean();
    if (!category)
      throw new AppError("Please choose an active Marketplace category.", 400);
    store.category = category.name;
  }
  if (req.body.location !== undefined)
    store.location = normalizeStoreLocation(req.body.location);
  if (req.body.isActive !== undefined && !store.isDefault)
    store.isActive = req.body.isActive === true || req.body.isActive === "true";

  let removedGalleryAssets = [];
  if (req.body.gallery !== undefined) {
    const plan = seller.subscriptionPlan || {};
    if (plan.storeImagesEnabled === false)
      throw new AppError(
        "Store gallery images are not included in your package.",
        403,
      );
    const submittedGallery = readCloudinaryAssets(
      typeof req.body.gallery === "string"
        ? JSON.parse(req.body.gallery)
        : req.body.gallery,
      STORE_GALLERY_FOLDER,
    );
    const existingGalleryById = new Map(
      (store.gallery || []).map((image) => [
        image.publicId,
        image.toObject ? image.toObject() : image,
      ]),
    );
    const newGalleryAssets = submittedGallery.filter(
      (image) => !existingGalleryById.has(image.publicId),
    );
    const storeGalleryPrefix = `${STORE_GALLERY_FOLDER}/${req.user._id}/`;
    if (
      newGalleryAssets.some(
        (image) => !image.publicId.startsWith(storeGalleryPrefix),
      )
    )
      throw new AppError(
        "One or more gallery images do not belong to your seller account.",
        403,
      );
    const verifiedNewGalleryAssets = await verifyCloudinaryAssets(
      newGalleryAssets,
      STORE_GALLERY_FOLDER,
      50,
    );
    const verifiedNewGalleryById = new Map(
      verifiedNewGalleryAssets.map((image) => [image.publicId, image]),
    );
    const gallery = submittedGallery.map(
      (image) =>
        existingGalleryById.get(image.publicId) ||
        verifiedNewGalleryById.get(image.publicId),
    );
    const storeImageLimit = Math.max(0, Number(plan.storeImages) || 0);
    if (gallery.length > storeImageLimit)
      throw new AppError(
        `Your package allows ${storeImageLimit} additional gallery images per store.`,
        403,
      );
    const otherProductImages = await MarketplaceProduct.aggregate([
      { $match: { seller: seller._id } },
      { $project: { count: { $size: { $ifNull: ["$images", []] } } } },
      { $group: { _id: null, total: { $sum: "$count" } } },
    ]);
    const otherStoreImages = seller.storeProfiles
      .filter((item) => String(item._id) !== String(store._id))
      .reduce((sum, item) => sum + (item.gallery?.length || 0), 0);
    const total =
      (otherProductImages[0]?.total || 0) + otherStoreImages + gallery.length;
    const totalLimit = Math.max(1, Number(plan.totalMarketplaceImages) || 100);
    if (plan.totalMarketplaceImagesEnabled === false || total > totalLimit)
      throw new AppError(
        `Your package allows ${totalLimit} total Marketplace images. Current usage plus this gallery would be ${total}.`,
        403,
      );
    const nextPublicIds = new Set(gallery.map((image) => image.publicId));
    removedGalleryAssets = (store.gallery || []).filter(
      (image) => image.publicId && !nextPublicIds.has(image.publicId),
    );
    store.gallery = gallery;
  }
  if (req.body.phoneNumber !== undefined) {
    const suppliedPhone = String(req.body.phoneNumber || "").trim();
    if (!suppliedPhone) {
      store.phoneNumber = "";
    } else {
      const digits = suppliedPhone.replace(/\D/g, "");
      let nationalNumber = digits;
      if (digits.startsWith("234") && digits.length === 13) {
        nationalNumber = digits.slice(3);
      } else if (digits.startsWith("0") && digits.length === 11) {
        nationalNumber = digits.slice(1);
      } else if (digits.length !== 10) {
        throw new AppError(
          "Enter a valid Nigerian mobile number with 10 digits after +234.",
          400,
        );
      }

      if (!/^(70|71|72|80|81|90|91)\d{8}$/.test(nationalNumber)) {
        throw new AppError(
          "Use a Nigerian mobile number beginning with 70, 71, 72, 80, 81, 90 or 91 after +234.",
          400,
        );
      }
      store.phoneNumber = `+234${nationalNumber}`;
    }
  }
  if (req.body.socialLinks !== undefined) {
    const plan = seller.subscriptionPlan || {};
    const incomingLinks =
      typeof req.body.socialLinks === "string"
        ? JSON.parse(req.body.socialLinks)
        : req.body.socialLinks;
    if (!Array.isArray(incomingLinks))
      throw new AppError("Social profiles must be a list.", 400);
    const currentLinks = store.socialLinks || [];
    const sameLinks =
      incomingLinks.length === currentLinks.length &&
      incomingLinks.every((entry) => {
        const existing = currentLinks.find(
          (link) => String(link.platform) === String(entry?.platform),
        );
        return existing && String(existing.url) === String(entry?.url);
      });
    // An unrelated profile save must not fail merely because an administrator
    // has since disabled social links or a platform in the allowlist.
    if (!sameLinks && plan.businessSocialLinksEnabled === false)
      throw new AppError(
        "Business social profiles are not included in your package.",
        403,
      );
    const normalizedLinks = sameLinks
      ? currentLinks.map((link) =>
          link.toObject ? link.toObject() : { ...link },
        )
      : await normalizeStoreSocialLinks(incomingLinks);
    const currentByPlatform = new Map(
      currentLinks.map((link) => [String(link.platform), link]),
    );
    const accountSocialCount = seller.storeProfiles.reduce(
      (total, profile) =>
        total +
        (profile.socialLinks || []).filter(
          (link) => link.isActive !== false && link.isRemoved !== true,
        ).length,
      0,
    );
    const currentStoreCount = currentLinks.filter(
      (link) => link.isActive !== false && link.isRemoved !== true,
    ).length;
    const otherStoresCount = accountSocialCount - currentStoreCount;
    const maximum = Math.max(0, Number(plan.businessSocialLinks) || 0);
    if (!sameLinks && otherStoresCount + normalizedLinks.length > maximum)
      throw new AppError(
        `Your package allows ${maximum} business social profile${maximum === 1 ? "" : "s"} across your seller account.`,
        403,
      );
    store.socialLinks = normalizedLinks.map((link) => {
      const existing = currentByPlatform.get(link.platform);
      if (!existing) return link;
      const previous = existing.toObject
        ? existing.toObject()
        : { ...existing };
      return {
        ...previous,
        platform: link.platform,
        url: link.url,
        // Seller edits must not override administrator moderation.
        isActive: previous.isActive !== false,
        isRemoved: previous.isRemoved === true,
      };
    });
  }
  await seller.save();
  await Promise.all(
    removedGalleryAssets.map((asset) =>
      destroyCloudinaryAssetIfUnreferenced(asset),
    ),
  );
  res.status(200).json({ status: "success", data: { store } });
});

exports.updateMyStoreBranding = catchAsync(async (req, res) => {
  // The one custom logo and one custom cover are free seller-account branding
  // benefits and remain editable even when a paid subscription is inactive.
  const seller = await getApprovedSeller(req.user._id);
  const removedBranding = [];
  if (req.body.logo !== undefined) {
    const previous = seller.storeLogo?.publicId
      ? seller.storeLogo.toObject
        ? seller.storeLogo.toObject()
        : { ...seller.storeLogo }
      : null;
    seller.storeLogo = req.body.logo
      ? await verifyCloudinaryAssets(
          [
            readCloudinaryAsset(req.body.logo, STORE_BRANDING_FOLDER, {
              required: true,
            }),
          ].map((asset) => {
            if (
              !asset.publicId.startsWith(
                `${STORE_BRANDING_FOLDER}/${req.user._id}/`,
              )
            )
              throw new AppError(
                "This logo upload does not belong to your seller account.",
                403,
              );
            return asset;
          }),
          STORE_BRANDING_FOLDER,
          20,
        ).then((assets) => assets[0])
      : {};
    if (previous && previous.publicId !== seller.storeLogo.publicId)
      removedBranding.push(previous);
  }
  if (req.body.banner !== undefined) {
    const previous = seller.storeBanner?.publicId
      ? seller.storeBanner.toObject
        ? seller.storeBanner.toObject()
        : { ...seller.storeBanner }
      : null;
    seller.storeBanner = req.body.banner
      ? await verifyCloudinaryAssets(
          [
            readCloudinaryAsset(req.body.banner, STORE_BRANDING_FOLDER, {
              required: true,
            }),
          ].map((asset) => {
            if (
              !asset.publicId.startsWith(
                `${STORE_BRANDING_FOLDER}/${req.user._id}/`,
              )
            )
              throw new AppError(
                "This cover upload does not belong to your seller account.",
                403,
              );
            return asset;
          }),
          STORE_BRANDING_FOLDER,
          20,
        ).then((assets) => assets[0])
      : {};
    if (previous && previous.publicId !== seller.storeBanner.publicId)
      removedBranding.push(previous);
  }
  await seller.save();
  await Promise.all(
    removedBranding.map((asset) => destroyCloudinaryAssetIfUnreferenced(asset)),
  );
  res.status(200).json({
    status: "success",
    data: { branding: { logo: seller.storeLogo, banner: seller.storeBanner } },
  });
});

exports.getAdminMarketplaceSocialLinks = catchAsync(async (req, res) => {
  const sellers = await MarketplaceSeller.find({
    "storeProfiles.socialLinks.0": { $exists: true },
  })
    .select("businessName owner storeProfiles")
    .populate("owner", "name email")
    .lean();
  const links = [];
  for (const seller of sellers) {
    for (const store of seller.storeProfiles || []) {
      for (const link of store.socialLinks || []) {
        links.push({
          ...link,
          sellerId: seller._id,
          sellerName: seller.businessName,
          ownerName: seller.owner?.name || "",
          storeId: store._id,
          storeName: store.name,
        });
      }
    }
  }
  links.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  res
    .status(200)
    .json({ status: "success", results: links.length, data: { links } });
});

exports.moderateMarketplaceSocialLink = catchAsync(async (req, res) => {
  const { action, reason = "" } = req.body;
  if (
    !mongoose.isValidObjectId(req.params.sellerId) ||
    !mongoose.isValidObjectId(req.params.storeId) ||
    !mongoose.isValidObjectId(req.params.linkId)
  )
    throw new AppError("Invalid seller, store or social link ID.", 400);
  if (!["hide", "restore", "remove"].includes(action))
    throw new AppError("Choose hide, restore or remove.", 400);
  const seller = await MarketplaceSeller.findById(req.params.sellerId);
  if (!seller) throw new AppError("Seller not found.", 404);
  const store = seller.storeProfiles.id(req.params.storeId);
  if (!store) throw new AppError("Store not found.", 404);
  const link = store.socialLinks.id(req.params.linkId);
  if (!link) throw new AppError("Social profile link not found.", 404);
  const cleanReason = String(reason).trim().slice(0, 500);
  if (action === "remove") {
    link.isActive = false;
    link.isRemoved = true;
    link.moderatedAt = new Date();
    link.moderatedBy = req.user._id;
    link.moderationHistory.push({
      action: "removed",
      moderator: req.user._id,
      reason: cleanReason,
      actedAt: new Date(),
    });
  } else {
    link.isActive = action === "restore";
    link.moderatedAt = new Date();
    link.moderatedBy = req.user._id;
    link.moderationHistory.push({
      action: action === "hide" ? "hidden" : "restored",
      moderator: req.user._id,
      reason: cleanReason,
      actedAt: new Date(),
    });
  }
  await seller.save();
  res
    .status(200)
    .json({ status: "success", message: "Social profile moderation saved." });
});

exports.getPublicMarketplaceStore = catchAsync(async (req, res) => {
  const now = new Date();
  const seller = await MarketplaceSeller.findOne({
    "storeProfiles._id": req.params.storeId,
    status: "approved",
    state: "Kaduna",
    isStoreVisible: { $ne: false },
    $or: [
      { subscriptionStatus: "active", subscriptionExpiresAt: { $gt: now } },
      {
        subscriptionStatus: "expired",
        subscriptionTransitionEndsAt: { $gt: now },
      },
    ],
  })
    .select(
      "businessName status isStoreVisible subscriptionStatus subscriptionExpiresAt subscriptionTransitionEndsAt storeLogo storeBanner storeProfiles",
    )
    .lean();
  if (!seller)
    throw new AppError("This storefront is not currently available.", 404);
  const store = (seller.storeProfiles || []).find(
    (item) => String(item._id) === String(req.params.storeId),
  );
  if (!store || store.isActive === false)
    throw new AppError("This storefront is not currently available.", 404);
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(40, Math.max(1, Number(req.query.limit) || 24));
  const baseProductFilter = {
    seller: seller._id,
    storeId: store._id,
    status: "published",
    availability: { $ne: "out_of_stock" },
  };
  const productFilter = { ...baseProductFilter };
  const searchTerm = String(req.query.q || "")
    .trim()
    .slice(0, 80);
  if (searchTerm) {
    const escapedSearch = searchTerm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    productFilter.$or = [
      { name: { $regex: escapedSearch, $options: "i" } },
      { description: { $regex: escapedSearch, $options: "i" } },
      { category: { $regex: escapedSearch, $options: "i" } },
      { subcategory: { $regex: escapedSearch, $options: "i" } },
    ];
  }
  const [products, total, totalProducts, allProductIds] = await Promise.all([
    MarketplaceProduct.find(productFilter)
      .select(
        "_id seller storeId name slug category subcategory price discountPrice condition availability images coverImage status publishedAt createdAt likeCount bookmarkCount shareCount",
      )
      .sort({ publishedAt: -1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    MarketplaceProduct.countDocuments(productFilter),
    MarketplaceProduct.countDocuments(baseProductFilter),
    page === 1
      ? MarketplaceProduct.find(baseProductFilter).select("_id").lean()
      : Promise.resolve([]),
  ]);
  const MarketplaceProductReview = require("../models/marketplaceProductReviewModel");
  const productIds = allProductIds.map((product) => product._id);
  // One aggregation replaces three separate review queries. The product grid
  // only needs each listing's cover image; the full gallery is fetched on its
  // dedicated product-detail page.
  const reviewFacets =
    page === 1 && productIds.length
      ? await MarketplaceProductReview.aggregate([
          { $match: { product: { $in: productIds }, status: "approved" } },
          {
            $facet: {
              summary: [
                {
                  $group: {
                    _id: null,
                    count: { $sum: 1 },
                    average: { $avg: "$rating" },
                  },
                },
              ],
              ratings: [{ $group: { _id: "$rating", count: { $sum: 1 } } }],
              products: [{ $group: { _id: "$product", count: { $sum: 1 } } }],
            },
          },
        ])
      : [{ summary: [], ratings: [], products: [] }];
  const facets = reviewFacets[0] || { summary: [], ratings: [], products: [] };
  const ratingBreakdown = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const row of facets.ratings || []) ratingBreakdown[row._id] = row.count;
  const pageReviewRows =
    page === 1
      ? facets.products || []
      : products.length
        ? await MarketplaceProductReview.aggregate([
            {
              $match: {
                product: { $in: products.map((product) => product._id) },
                status: "approved",
              },
            },
            { $group: { _id: "$product", count: { $sum: 1 } } },
          ])
        : [];
  const productReviewMap = new Map(
    pageReviewRows.map((row) => [String(row._id), row.count]),
  );
  const productsWithReviewCounts = products.map((product) => {
    const images = Array.isArray(product.images) ? product.images : [];
    const requestedCover = Number.isInteger(product.coverImage)
      ? product.coverImage
      : 0;
    const cover = images[requestedCover] || images[0] || null;
    return {
      ...product,
      // Keep only the card image in the storefront response. Full-resolution
      // galleries remain available from the individual product endpoint.
      images: cover?.url
        ? [{ url: cover.url, alt: cover.alt || product.name }]
        : [],
      coverImage: 0,
      reviewCount: productReviewMap.get(String(product._id)) || 0,
    };
  });
  const publicStore = { ...store };
  publicStore.socialLinks = (store.socialLinks || [])
    .filter((link) => link.isActive !== false && link.isRemoved !== true)
    .map((link) => ({ platform: link.platform, url: link.url }));
  res.set("Cache-Control", "public, max-age=15, stale-while-revalidate=60");
  res.status(200).json({
    status: "success",
    data: {
      store: {
        ...publicStore,
        sellerId: seller._id,
        logo: seller.storeLogo || null,
        banner: seller.storeBanner || null,
        sellerVerified: seller.status === "approved",
        subscriptionStatus: seller.subscriptionStatus,
        isStoreVisible: seller.isStoreVisible !== false,
      },
      products: productsWithReviewCounts,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      totalProducts,
      ...(page === 1
        ? {
            reviews: {
              total: facets.summary[0]?.count || 0,
              averageRating: facets.summary[0]?.average
                ? Math.round(facets.summary[0].average * 10) / 10
                : 0,
              ratingBreakdown,
            },
          }
        : {}),
      safetyNotice:
        "For your safety, visit the physical shop, inspect the product and pay in person. Kaduna Explorer does not collect product payments or arrange delivery. Avoid advance payments through private arrangements.",
    },
  });
});

exports.getPublicMarketplaceSellers = catchAsync(async (req, res) => {
  const now = new Date();
  const filter = {
    status: "approved",
    state: "Kaduna",
    isStoreVisible: { $ne: false },
    $or: [
      { subscriptionStatus: "active", subscriptionExpiresAt: { $gt: now } },
      {
        subscriptionStatus: "expired",
        subscriptionTransitionEndsAt: { $gt: now },
      },
    ],
  };
  const sellers = await MarketplaceSeller.find(filter)
    .select(
      "businessName businessDescription category city lga address location status isStoreVisible subscriptionStatus subscriptionExpiresAt subscriptionTransitionEndsAt storeLogo storeProfiles._id storeProfiles.name storeProfiles.slug storeProfiles.description storeProfiles.category storeProfiles.city storeProfiles.lga storeProfiles.address storeProfiles.location storeProfiles.isActive storeProfiles.isDefault",
    )
    .sort({ approvedAt: -1, businessName: 1 })
    .limit(100)
    .exec();

  // These profiles are normally created during seller approval. Run the
  // legacy-profile check concurrently so one older seller cannot delay the
  // entire public directory.
  await Promise.all(sellers.map((seller) => ensureDefaultStoreProfile(seller)));
  const sellerIds = sellers.map((seller) => seller._id);
  const productSummaries = sellerIds.length
    ? await MarketplaceProduct.aggregate([
        {
          $match: {
            seller: { $in: sellerIds },
            status: "published",
            availability: { $ne: "out_of_stock" },
          },
        },
        {
          $project: {
            storeId: 1,
            coverUrl: {
              $let: {
                vars: {
                  cover: {
                    $arrayElemAt: ["$images", { $ifNull: ["$coverImage", 0] }],
                  },
                },
                in: {
                  $ifNull: [
                    "$$cover.url",
                    { $arrayElemAt: ["$images.url", 0] },
                  ],
                },
              },
            },
          },
        },
        {
          $group: {
            _id: "$storeId",
            productCount: { $sum: 1 },
            productImages: { $push: "$coverUrl" },
          },
        },
        {
          $project: {
            productCount: 1,
            productImages: {
              $slice: [
                {
                  $filter: {
                    input: "$productImages",
                    as: "imageUrl",
                    cond: {
                      $and: [
                        { $ne: ["$$imageUrl", null] },
                        { $ne: ["$$imageUrl", ""] },
                      ],
                    },
                  },
                },
                3,
              ],
            },
          },
        },
      ])
    : [];
  const productMap = new Map(
    productSummaries.map((summary) => [String(summary._id || ""), summary]),
  );

  const stores = sellers.flatMap((seller) =>
    seller.storeProfiles
      .filter((store) => store.isActive !== false)
      .map((store) => {
        const storeProducts = productMap.get(String(store._id)) || {
          productCount: 0,
          productImages: [],
        };
        return {
          _id: store._id,
          storeId: store._id,
          slug: store.slug,
          businessName: store.name,
          businessDescription: store.description,
          category: store.category,
          city: store.city,
          lga: store.lga,
          address: store.address,
          location: store.location,
          logo: seller.storeLogo || null,
          sellerId: seller._id,
          subscriptionStatus: seller.subscriptionStatus,
          subscriptionExpiresAt: seller.subscriptionExpiresAt,
          isVerifiedSeller: seller.status === "approved",
          productCount: storeProducts.productCount,
          productImages: storeProducts.productImages,
        };
      }),
  );

  const category = String(req.query.category || "")
    .trim()
    .toLowerCase();
  const search = String(req.query.search || "")
    .trim()
    .toLowerCase();
  const filtered = stores.filter((store) => {
    if (category && String(store.category || "").toLowerCase() !== category)
      return false;
    if (!search) return true;
    return [
      store.businessName,
      store.businessDescription,
      store.city,
      store.address,
      store.category,
    ].some((value) =>
      String(value || "")
        .toLowerCase()
        .includes(search),
    );
  });
  res.set("Cache-Control", "public, max-age=15, stale-while-revalidate=60");
  res.status(200).json({
    status: "success",
    results: filtered.length,
    data: { sellers: filtered, stores: filtered },
  });
});

exports.getMySellerApplication = catchAsync(async (req, res) => {
  const application = await MarketplaceSeller.findOne({
    owner: req.user.id,
    applicationDeletedAt: null,
  })
    .select("+verificationPhotos")
    .populate("reviewedBy", "name")
    .lean();

  if (application) {
    application.verificationPhotoCount =
      application.verificationPhotos?.length || 0;
    delete application.verificationPhotos;
  }

  res.status(200).json({
    status: "success",
    data: { application },
  });
});

exports.submitSellerApplication = catchAsync(async (req, res, next) => {
  const existing = await MarketplaceSeller.findOne({
    owner: req.user.id,
  }).select("+verificationPhotos");
  const data = normalizeApplication(req.body);
  const activeCategory = await MarketplaceMoodCategory.findOne({
    name: data.category,
    isActive: true,
  })
    .select("_id name")
    .lean();
  if (!activeCategory) {
    return next(
      new AppError("Please choose an active Marketplace category.", 400),
    );
  }
  data.category = activeCategory.name;
  const isReapplication = Boolean(
    existing?.status === "pending" && existing?.reapplicationRequested,
  );
  const isPreservedCorrectionResubmission = Boolean(
    existing?.status === "rejected" &&
    existing?.subscriptionStatus === "paused" &&
    existing?.subscriptionPausedReason === "corrections",
  );
  const isCorrectionResubmission =
    isReapplication || isPreservedCorrectionResubmission;
  const planId = String(req.body.subscriptionPlanId || "").trim();
  let plan = null;
  let selectedDuration = null;
  if (
    req.body.subscriptionAccepted !== true &&
    req.body.subscriptionAccepted !== "true"
  ) {
    return next(
      new AppError(
        "Please confirm the seller subscription agreement before submitting.",
        400,
      ),
    );
  }

  if (!isCorrectionResubmission) {
    if (!planId || !/^[a-f\d]{24}$/i.test(planId)) {
      return next(
        new AppError("Please select a seller subscription package.", 400),
      );
    }
    plan = await MarketplaceSubscriptionPlan.findOne({
      _id: planId,
      isActive: true,
      availableForNew: true,
    }).lean();
    if (!plan)
      return next(
        new AppError(
          "That subscription package is no longer available. Please choose another package.",
          400,
        ),
      );
    selectedDuration = getPlanDuration(plan);
    data.subscriptionPlan = {
      planId: plan._id,
      name: plan.name,
      amount: plan.amount,
      currency: "NGN",
      ...selectedDuration,
      storeLimit: plan.storeLimit ?? 1,
      productListingLimit: plan.productListingLimit ?? 50,
      imagesPerProduct: plan.imagesPerProduct ?? 5,
      maxImageSizeMB: plan.maxImageSizeMB ?? 20,
      storeImages: plan.storeImages ?? 5,
      totalMarketplaceImages: plan.totalMarketplaceImages ?? 100,
      businessSocialLinks: plan.businessSocialLinks ?? 1,
      storesEnabled: plan.storesEnabled !== false,
      productListingsEnabled: plan.productListingsEnabled !== false,
      imagesPerProductEnabled: plan.imagesPerProductEnabled !== false,
      maxImageSizeEnabled: plan.maxImageSizeEnabled !== false,
      storeImagesEnabled: plan.storeImagesEnabled !== false,
      totalMarketplaceImagesEnabled:
        plan.totalMarketplaceImagesEnabled !== false,
      businessSocialLinksEnabled: plan.businessSocialLinksEnabled !== false,
      freeHomepageAdvertEnabled: plan.freeHomepageAdvertEnabled === true,
      freeHomepageAdvertHours: plan.freeHomepageAdvertHours || 0,
      freeStoreAdvertEnabled: plan.freeStoreAdvertEnabled === true,
      freeStoreAdvertHours: plan.freeStoreAdvertHours || 0,
    };
    data.subscriptionStatus = "awaiting_payment";
    data.paymentStatus = "awaiting_payment";
  }

  if (
    existing &&
    !existing.applicationDeletedAt &&
    !(existing.status === "pending" && existing.reapplicationRequested) &&
    ["pending", "approved", "suspended"].includes(existing.status)
  ) {
    return next(
      new AppError(
        existing.status === "pending"
          ? "Your seller application is already awaiting review."
          : existing.status === "approved"
            ? "Your seller account is already approved."
            : "Your seller account is suspended. Contact support.",
        existing.status === "suspended" ? 403 : 409,
      ),
    );
  }

  let submittedVerificationPhotos = [];
  try {
    submittedVerificationPhotos = req.body.verificationPhotos
      ? typeof req.body.verificationPhotos === "string"
        ? JSON.parse(req.body.verificationPhotos)
        : req.body.verificationPhotos
      : [];
  } catch {
    throw new AppError("Shop verification photo references are invalid.", 400);
  }
  if (
    !Array.isArray(submittedVerificationPhotos) ||
    submittedVerificationPhotos.length > 2
  )
    return next(new AppError("Upload up to 2 shop verification photos.", 400));
  if (
    !submittedVerificationPhotos.length &&
    !(existing?.verificationPhotos || []).length
  ) {
    return next(
      new AppError(
        "Please upload at least 1 photo of your physical shop for verification.",
        400,
      ),
    );
  }

  const previousVerificationPhotos = existing?.verificationPhotos || [];
  const verificationFolder = `kaduna-explorer/marketplace/seller-verification/${req.user.id}`;
  const uploadedVerificationAssets = submittedVerificationPhotos.length
    ? await verifyCloudinaryAssets(
        readCloudinaryAssets(submittedVerificationPhotos, verificationFolder, {
          type: "authenticated",
        }),
        verificationFolder,
        50,
      )
    : [];
  const uploadedVerificationPhotos = uploadedVerificationAssets.map(
    (photo) => ({
      publicId: photo.publicId,
      format: photo.format || "jpg",
      resourceType: "image",
      uploadedAt: new Date(),
    }),
  );
  if (uploadedVerificationPhotos.length)
    data.verificationPhotos = uploadedVerificationPhotos;

  if (existing) {
    if (existing.applicationDeletedAt) {
      Object.assign(existing, data, {
        status: "pending",
        applicationDeletedAt: null,
        applicationDeletedBy: null,
        applicationDeletionNote: "",
        adminNote: "",
        reviewedBy: null,
        reviewedAt: null,
        approvedAt: null,
        suspendedAt: null,
        reapplicationRequested: false,
        reapplicationRequestedAt: null,
        reapplicationSubmittedAt: new Date(),
        applicationCount: existing.applicationCount + 1,
        subscriptionPlan: data.subscriptionPlan,
        subscriptionStatus: "awaiting_payment",
        paymentStatus: "awaiting_payment",
        subscriptionStartedAt: null,
        subscriptionExpiresAt: null,
        subscriptionTransitionEndsAt: null,
        paymentConfirmedAt: null,
        paymentConfirmedBy: null,
        sellerWelcomeEmailSentAt: null,
        subscriptionReminderEmailSentAt: null,
        subscriptionExpiredEmailSentAt: null,
        paymentReference: "",
        subscriptionAdminNote: "",
      });
      existing.subscriptionHistory.push({
        action: "package_selected",
        planName: plan.name,
        amount: plan.amount,
        currency: "NGN",
        ...selectedDuration,
        performedBy: req.user.id,
        note: "Package selected after previous application removal.",
      });
      await existing.save();
      if (uploadedVerificationPhotos.length) {
        await removeSellerVerificationPhotos(previousVerificationPhotos);
      }
      await createNotification({
        user: req.user.id,
        title: "Seller application resubmitted",
        message:
          "Your new seller application has been received and is awaiting administrator review.",
        type: "marketplace",
        href: "/marketplace/seller",
        metadata: {
          event: "seller_resubmitted_after_removal",
          sellerId: String(existing._id),
        },
      });
      await sendSellerLifecycleEmailSafely(
        existing,
        marketplaceSellerApplicationEmail,
        "Seller application resubmission email",
      );
      await sendSellerAdminNotificationSafely(
        existing,
        "Application resubmitted after removal",
      );
      return res.status(200).json({
        status: "success",
        message: "Your new seller application has been submitted.",
        data: { application: sellerApplicationForResponse(existing) },
      });
    }

    if (isCorrectionResubmission) {
      // Reapplication after approval (including a rejected correction review):
      // update business details while preserving paid subscription and payment history.
      const correctedBusinessDetails = { ...data };
      delete correctedBusinessDetails.subscriptionPlan;
      delete correctedBusinessDetails.subscriptionStatus;
      delete correctedBusinessDetails.paymentStatus;
      Object.assign(existing, correctedBusinessDetails, {
        status: "pending",
        reapplicationRequested: false,
        reapplicationSubmittedAt: new Date(),
        reviewedBy: null,
        reviewedAt: null,
        applicationCount: existing.applicationCount + 1,
      });
      existing.subscriptionHistory.push({
        action: "corrections_resubmitted",
        planName: existing.subscriptionPlan?.name || "Seller subscription",
        amount: existing.subscriptionPlan?.amount || 0,
        startedAt: existing.subscriptionStartedAt,
        expiresAt: existing.subscriptionExpiresAt,
        note: "Seller resubmitted corrected details. Existing paid subscription remains paused pending review.",
        performedBy: req.user.id,
        performedAt: new Date(),
      });
      await existing.save();
      if (uploadedVerificationPhotos.length) {
        await removeSellerVerificationPhotos(previousVerificationPhotos);
      }
      await createNotification({
        user: req.user.id,
        title: "Updated seller details submitted",
        message:
          "Your corrected seller information has been resubmitted and is awaiting administrator review.",
        type: "marketplace",
        href: "/marketplace/seller/apply",
        metadata: {
          event: "seller_reapplication_submitted",
          sellerId: String(existing._id),
        },
      });
      await sendSellerLifecycleEmailSafely(
        existing,
        marketplaceSellerApplicationEmail,
        "Seller reapplication email",
      );
      await sendSellerAdminNotificationSafely(
        existing,
        "Corrected seller application resubmitted",
      );
      return res.status(200).json({
        status: "success",
        message:
          "Your corrected seller information has been submitted for review. Your existing subscription and payment history have been preserved.",
        data: { application: sellerApplicationForResponse(existing) },
      });
    }
    if (existing.status === "pending") {
      return next(
        new AppError(
          "Your seller application is already awaiting review.",
          409,
        ),
      );
    }
    if (existing.status === "approved") {
      return next(
        new AppError("Your seller account is already approved.", 409),
      );
    }
    if (existing.status === "suspended") {
      return next(
        new AppError("Your seller account is suspended. Contact support.", 403),
      );
    }

    Object.assign(existing, data, {
      status: "pending",
      adminNote: "",
      reviewedBy: null,
      reviewedAt: null,
      approvedAt: null,
      suspendedAt: null,
      applicationCount: existing.applicationCount + 1,
      subscriptionPlan: data.subscriptionPlan,
      subscriptionStatus: "awaiting_payment",
      paymentStatus: "awaiting_payment",
      subscriptionStartedAt: null,
      subscriptionExpiresAt: null,
      subscriptionTransitionEndsAt: null,
      paymentConfirmedAt: null,
      paymentConfirmedBy: null,
      sellerWelcomeEmailSentAt: null,
      subscriptionReminderEmailSentAt: null,
      subscriptionExpiredEmailSentAt: null,
      paymentReference: "",
      subscriptionAdminNote: "",
    });
    existing.subscriptionHistory.push({
      action: "package_selected",
      planName: plan.name,
      amount: plan.amount,
      currency: "NGN",
      ...selectedDuration,
      performedBy: req.user.id,
      note: "Package selected during application resubmission.",
    });
    await existing.save();
    if (uploadedVerificationPhotos.length) {
      await removeSellerVerificationPhotos(previousVerificationPhotos);
    }
    await createNotification({
      user: req.user.id,
      title: "Seller application resubmitted",
      message:
        "Your updated seller application has been received and is awaiting review.",
      type: "marketplace",
      href: "/marketplace/seller",
      metadata: { event: "seller_resubmitted", sellerId: String(existing._id) },
    });
    await sendSellerLifecycleEmailSafely(
      existing,
      marketplaceSellerApplicationEmail,
      "Seller application resubmission email",
    );
    await sendSellerAdminNotificationSafely(
      existing,
      "Seller application resubmitted",
    );

    return res.status(200).json({
      status: "success",
      message: "Your updated seller application has been submitted.",
      data: { application: sellerApplicationForResponse(existing) },
    });
  }

  const application = await MarketplaceSeller.create({
    ...data,
    owner: req.user.id,
    subscriptionHistory: [
      {
        action: "package_selected",
        planName: plan.name,
        amount: plan.amount,
        currency: "NGN",
        ...selectedDuration,
        performedBy: req.user.id,
        note: "Package selected during seller application.",
      },
    ],
  });

  await createNotification({
    user: req.user.id,
    title: "Seller application received",
    message:
      "Your seller application has been submitted. We will notify you when the review is complete.",
    type: "marketplace",
    href: "/marketplace/seller",
    metadata: { event: "seller_submitted", sellerId: String(application._id) },
  });
  await sendSellerLifecycleEmailSafely(
    application,
    marketplaceSellerApplicationEmail,
    "Seller application receipt email",
  );
  await sendSellerAdminNotificationSafely(
    application,
    "New seller application received",
  );

  res.status(201).json({
    status: "success",
    message: "Your seller application has been submitted for review.",
    data: { application: sellerApplicationForResponse(application) },
  });
});

exports.getSellerApplications = catchAsync(async (req, res) => {
  await migrateLegacyVisibilityDeactivations();
  const allowedStatuses = ["pending", "approved", "rejected", "suspended"];
  const status = String(req.query.status || "").trim();
  const filter = {};
  if (status === "deleted") {
    filter.applicationDeletedAt = { $ne: null };
    filter.permanentDeleteAt = { $gt: new Date() };
  } else {
    filter.applicationDeletedAt = null;
    filter.permanentDeleteAt = null;
    if (status && status !== "all" && allowedStatuses.includes(status)) {
      filter.status = status;
    }
  }

  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(
    50,
    Math.max(1, Number.parseInt(req.query.limit, 10) || 20),
  );
  const [applications, total] = await Promise.all([
    MarketplaceSeller.find(filter)
      .select("+verificationPhotos")
      .populate("owner", "name email photo createdAt")
      .populate("reviewedBy", "name")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    MarketplaceSeller.countDocuments(filter),
  ]);

  const applicationsWithPhotoUrls = applications.map((application) => {
    const seller = application.toObject();
    seller.verificationPhotoUrls = (seller.verificationPhotos || [])
      .filter((photo) => photo?.publicId)
      .map((photo) => ({
        url: getSellerVerificationPhotoUrl(photo),
        uploadedAt: photo.uploadedAt,
      }));
    seller.verificationPhotoCount = seller.verificationPhotoUrls.length;
    delete seller.verificationPhotos;
    return seller;
  });

  res.status(200).json({
    status: "success",
    results: applicationsWithPhotoUrls.length,
    data: {
      applications: applicationsWithPhotoUrls,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    },
  });
});

exports.reviewSellerApplication = catchAsync(async (req, res, next) => {
  const { action, adminNote = "" } = req.body || {};
  if (
    ![
      "approve",
      "reject",
      "suspend",
      "reinstate",
      "request_reapplication",
    ].includes(action)
  ) {
    return next(
      new AppError(
        "Action must be approve, reject, suspend, reinstate or request_reapplication.",
        400,
      ),
    );
  }
  if (typeof adminNote !== "string" || adminNote.length > 1000) {
    return next(new AppError("Admin note cannot exceed 1000 characters.", 400));
  }
  if (
    ["reject", "suspend", "request_reapplication"].includes(action) &&
    !adminNote.trim()
  ) {
    return next(
      new AppError(
        action === "reject"
          ? "Please provide the reason for rejection so the seller knows what to correct."
          : action === "suspend"
            ? "Please provide a reason for suspending this seller."
            : "Please explain what the seller must correct before reapproval.",
        400,
      ),
    );
  }

  const application = await MarketplaceSeller.findById(req.params.id);
  if (!application) {
    return next(new AppError("Seller application was not found.", 404));
  }

  const transitions = {
    approve: ["pending"],
    reject: ["pending"],
    suspend: ["approved"],
    reinstate: ["suspended"],
    request_reapplication: ["approved"],
  };
  if (!transitions[action].includes(application.status)) {
    return next(
      new AppError(
        `Cannot ${action} a seller application with status "${application.status}".`,
        409,
      ),
    );
  }

  const now = new Date();
  let subscriptionResumed = false;
  if (action === "suspend") {
    pauseSellerSubscription(application, "suspension", req.user.id, now);
  } else if (action === "request_reapplication") {
    pauseSellerSubscription(application, "corrections", req.user.id, now);
  } else if (
    action === "reinstate" &&
    application.subscriptionPausedReason === "suspension"
  ) {
    subscriptionResumed = resumeSellerSubscription(
      application,
      req.user.id,
      now,
    );
  } else if (
    action === "approve" &&
    application.subscriptionPausedReason === "corrections"
  ) {
    subscriptionResumed = resumeSellerSubscription(
      application,
      req.user.id,
      now,
    );
  }

  application.status =
    action === "approve"
      ? "approved"
      : action === "reject"
        ? "rejected"
        : action === "suspend"
          ? "suspended"
          : action === "request_reapplication"
            ? "pending"
            : "approved";
  application.adminNote = adminNote.trim();
  application.reviewedBy = req.user.id;
  application.reviewedAt = now;

  if (action === "request_reapplication") {
    application.subscriptionHistory.push({
      action: "corrections_requested",
      planName: application.subscriptionPlan?.name || "Seller subscription",
      amount: application.subscriptionPlan?.amount || 0,
      startedAt: application.subscriptionStartedAt,
      expiresAt: application.subscriptionExpiresAt,
      note: adminNote.trim(),
      performedBy: req.user.id,
      performedAt: now,
    });
    application.reapplicationRequested = true;
    application.reapplicationRequestedAt = now;
  } else if (action === "approve" || action === "reinstate") {
    application.approvedAt = application.approvedAt || now;
    application.suspendedAt = null;
  } else if (action === "suspend") {
    application.suspendedAt = now;
    application.subscriptionHistory.push({
      action: "suspended",
      planName: application.subscriptionPlan?.name || "Seller subscription",
      amount: application.subscriptionPlan?.amount || 0,
      startedAt: application.subscriptionStartedAt,
      expiresAt: application.subscriptionExpiresAt,
      note: adminNote.trim(),
      performedBy: req.user.id,
      performedAt: now,
    });
  } else if (action === "reinstate") {
    application.subscriptionHistory.push({
      action: "reinstated",
      planName: application.subscriptionPlan?.name || "Seller subscription",
      amount: application.subscriptionPlan?.amount || 0,
      startedAt: application.subscriptionStartedAt,
      expiresAt: application.subscriptionExpiresAt,
      note: "Seller account reinstated by administrator.",
      performedBy: req.user.id,
      performedAt: now,
    });
  }

  await application.save();
  const reviewNotifications = {
    approve: {
      title: "Your business has been approved",
      message: subscriptionResumed
        ? "Your corrected seller details have been approved. Your preserved subscription time has resumed, and your updated expiry date is available in Seller Workspace."
        : "Your Kaduna Explorer seller application has been approved. Complete subscription payment confirmation to activate your shop.",
    },
    reject: {
      title: "Your application needs an update",
      message:
        application.subscriptionStatus === "paused" &&
        application.subscriptionPausedReason === "corrections"
          ? `${adminNote.trim()}${adminNote.trim() ? " " : ""}Your existing paid subscription remains paused while you update and resubmit the corrected details. Your remaining paid days have been preserved.`
          : adminNote.trim() ||
            "Your seller application was not approved. Please review the administrator's note and update your application.",
    },
    suspend: {
      title: "Seller access suspended",
      message: `${adminNote.trim()}${adminNote.trim() ? " " : ""}Your store is hidden and any remaining paid subscription time has been paused during the review.`,
    },
    reinstate: {
      title: "Seller access reinstated",
      message:
        "Your seller access has been reinstated. Any preserved subscription time has resumed. Check your Seller Workspace for the updated expiry date.",
    },
    request_reapplication: {
      title: "Please update your seller application",
      message: `${adminNote.trim()} Your remaining paid subscription time is paused while these corrections are reviewed.`,
    },
  };
  await createNotification({
    user: application.owner,
    ...reviewNotifications[action],
    type: "marketplace",
    href: ["reject", "request_reapplication"].includes(action)
      ? "/marketplace/seller/apply"
      : "/marketplace/seller",
    metadata: {
      event: `seller_${action}`,
      sellerId: String(application._id),
      status: application.status,
    },
  });
  await sendSellerLifecycleEmailSafely(
    application,
    marketplaceSellerDecisionEmail,
    `Seller ${action} email`,
    {
      wasReinstated: action === "reinstate",
      subscriptionResumed,
      reapplicationRequested: action === "request_reapplication",
    },
  );
  await application.populate([
    { path: "owner", select: "name email photo createdAt" },
    { path: "reviewedBy", select: "name" },
  ]);

  res.status(200).json({
    status: "success",
    message: `Seller application ${{ approve: "approved", reject: "rejected", suspend: "suspended", reinstate: "reinstated", request_reapplication: "returned to pending for reapplication" }[action]} successfully.`,
    data: { application },
  });
});

// Move an inactive application to the admin-only 24-hour recovery trash.
exports.deleteSellerApplication = catchAsync(async (req, res, next) => {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const application = await MarketplaceSeller.findOne({
    _id: req.params.id,
    applicationDeletedAt: null,
  }).populate("owner", "name email");
  if (!application)
    return next(
      new AppError(
        "Seller application was not found or is already in Trash.",
        404,
      ),
    );
  if (!["pending", "rejected"].includes(application.status))
    return next(
      new AppError(
        "Only pending or rejected applications can be removed.",
        409,
      ),
    );

  application.applicationDeletedAt = now;
  application.applicationDeletedBy = req.user.id;
  application.applicationDeletionNote =
    "Removed by Kaduna Explorer administration.";
  application.permanentDeleteAt = expiresAt;
  application.applicationStatusBeforeDeletion = application.status;
  await application.save();

  await createNotification({
    user: application.owner._id || application.owner,
    title: "Seller application removed",
    message:
      "Your Kaduna Explorer seller application has been removed by the administration. You may submit a new application using your existing account. For clarification, please contact seller support.",
    type: "marketplace",
    href: "/marketplace/seller",
    metadata: {
      event: "seller_application_removed",
      sellerId: String(application._id),
      canReapply: true,
    },
  });
  await sendSellerLifecycleEmailSafely(
    application,
    marketplaceSellerDecisionEmail,
    "Seller application removal email",
    { wasRemoved: true, canReapply: true },
  );

  const admins = await User.find({ role: "admin" }).select("_id").lean();
  if (admins.length) {
    await Promise.all(
      admins.map((admin) =>
        createNotification({
          user: admin._id,
          title: "Seller application moved to Trash",
          message: `${application.businessName} was moved to Trash. Restore it within 24 hours or it will be permanently deleted.`,
          type: "marketplace",
          href: "/admin/marketplace-sellers?status=deleted",
          metadata: {
            event: "seller_application_trashed",
            sellerId: String(application._id),
            permanentDeleteAt: expiresAt,
          },
        }),
      ),
    );
  }

  res.status(200).json({
    status: "success",
    message:
      "Seller application moved to Trash for 24 hours. The seller has been notified.",
    data: { applicationId: application._id, permanentDeleteAt: expiresAt },
  });
});

exports.restoreSellerApplication = catchAsync(async (req, res, next) => {
  const now = new Date();
  const application = await MarketplaceSeller.findOne({
    _id: req.params.id,
    applicationDeletedAt: { $ne: null },
    permanentDeleteAt: { $gt: now },
  }).populate("owner", "name email");
  if (!application)
    return next(
      new AppError("This application can no longer be restored.", 410),
    );

  application.applicationDeletedAt = null;
  application.applicationDeletedBy = null;
  application.applicationDeletionNote = "";
  application.permanentDeleteAt = null;
  application.status = application.applicationStatusBeforeDeletion || "pending";
  application.applicationStatusBeforeDeletion = null;
  await application.save();

  await createNotification({
    user: application.owner._id || application.owner,
    title: "Your seller application has been restored",
    message:
      "Kaduna Explorer administration has restored your seller application. You can check its status in your Seller Dashboard.",
    type: "marketplace",
    href: "/marketplace/seller",
    metadata: {
      event: "seller_application_restored",
      sellerId: String(application._id),
    },
  });
  await sendSellerLifecycleEmailSafely(
    application,
    marketplaceSellerDecisionEmail,
    "Seller application restoration email",
    { wasRestored: true },
  );

  const admins = await User.find({ role: "admin" }).select("_id").lean();
  await Promise.all(
    admins.map((admin) =>
      createNotification({
        user: admin._id,
        title: "Seller application restored",
        message: `${application.businessName} was restored from Trash.`,
        type: "marketplace",
        href: "/admin/marketplace-sellers",
        metadata: {
          event: "seller_application_restored",
          sellerId: String(application._id),
        },
      }),
    ),
  );

  res.status(200).json({
    status: "success",
    message: "Seller application restored successfully.",
    data: { application },
  });
});

// Public package catalogue used by the seller application form.
exports.getSubscriptionPlans = catchAsync(async (req, res) => {
  const filter = { isActive: true };
  if (req.query.for === "renewal") filter.availableForRenewal = true;
  else filter.availableForNew = true;
  const plans = await MarketplaceSubscriptionPlan.find(filter)
    .select(
      "name description amount currency durationUnit durationValue durationMonths durationDays storeLimit productListingLimit imagesPerProduct maxImageSizeMB storeImages totalMarketplaceImages businessSocialLinks storesEnabled productListingsEnabled imagesPerProductEnabled maxImageSizeEnabled storeImagesEnabled totalMarketplaceImagesEnabled businessSocialLinksEnabled freeHomepageAdvertEnabled freeHomepageAdvertHours freeStoreAdvertEnabled freeStoreAdvertHours",
    )
    .sort({ durationMonths: 1, amount: 1 })
    .lean();
  res.set("Cache-Control", "no-store, max-age=0");
  res
    .status(200)
    .json({ status: "success", results: plans.length, data: { plans } });
});

exports.getAdminSubscriptionPlans = catchAsync(async (req, res) => {
  res.set("Cache-Control", "no-store, max-age=0");
  const plans = await MarketplaceSubscriptionPlan.find()
    .sort({ durationMonths: 1, createdAt: -1 })
    .lean();
  res
    .status(200)
    .json({ status: "success", results: plans.length, data: { plans } });
});

exports.createSubscriptionPlan = catchAsync(async (req, res, next) => {
  const {
    name,
    description = "",
    amount,
    durationUnit = "months",
    durationValue,
    durationMonths,
    durationDays,
    availableForNew = true,
    availableForRenewal = true,
    isActive = true,
    storeLimit = 1,
    productListingLimit = 50,
    imagesPerProduct = 5,
    maxImageSizeMB = 20,
    storeImages = 5,
    totalMarketplaceImages = 100,
    businessSocialLinks = 1,
    storesEnabled = true,
    productListingsEnabled = true,
    imagesPerProductEnabled = true,
    maxImageSizeEnabled = true,
    storeImagesEnabled = true,
    totalMarketplaceImagesEnabled = true,
    businessSocialLinksEnabled = true,
    freeHomepageAdvertEnabled = false,
    freeHomepageAdvertHours = 0,
    freeStoreAdvertEnabled = false,
    freeStoreAdvertHours = 0,
  } = req.body || {};
  const parsedAmount = Number(amount);
  const months = Number(
    durationMonths ?? (durationUnit === "months" ? (durationValue ?? 1) : 0),
  );
  const days = Number(
    durationDays ?? (durationUnit === "days" ? (durationValue ?? 0) : 0),
  );
  if (
    !name?.trim() ||
    !Number.isFinite(parsedAmount) ||
    parsedAmount < 1 ||
    !Number.isInteger(months) ||
    !Number.isInteger(days) ||
    months < 0 ||
    months > 12 ||
    days < 0 ||
    days > 3650 ||
    (months === 0 && days === 0)
  ) {
    return next(
      new AppError(
        "Provide a package name, valid NGN amount, and at least one valid duration: 1–12 months and/or 1–3650 days.",
        400,
      ),
    );
  }
  const unit = months && days ? "combined" : months ? "months" : "days";
  const value = months || days;
  const plan = await MarketplaceSubscriptionPlan.create({
    name: name.trim(),
    description: String(description).trim(),
    amount: parsedAmount,
    durationUnit: unit,
    durationValue: value,
    durationMonths: months || undefined,
    durationDays: days || undefined,
    availableForNew: availableForNew !== false,
    availableForRenewal: availableForRenewal !== false,
    isActive: isActive === true || isActive === "true",
    storeLimit: Math.max(1, Number(storeLimit) || 1),
    productListingLimit: Math.max(1, Number(productListingLimit) || 50),
    imagesPerProduct: Math.max(
      1,
      Math.min(10000, Number(imagesPerProduct) || 5),
    ),
    maxImageSizeMB: Math.max(1, Math.min(100, Number(maxImageSizeMB) || 20)),
    storeImages: Math.max(0, Math.min(10000, Number(storeImages) || 0)),
    totalMarketplaceImages: Math.max(
      1,
      Math.min(1000000, Number(totalMarketplaceImages) || 100),
    ),
    businessSocialLinks: Math.max(0, Number(businessSocialLinks) || 0),
    storesEnabled: storesEnabled !== false,
    productListingsEnabled: productListingsEnabled !== false,
    imagesPerProductEnabled: imagesPerProductEnabled !== false,
    maxImageSizeEnabled: maxImageSizeEnabled !== false,
    storeImagesEnabled: storeImagesEnabled !== false,
    totalMarketplaceImagesEnabled: totalMarketplaceImagesEnabled !== false,
    businessSocialLinksEnabled: businessSocialLinksEnabled !== false,
    freeHomepageAdvertEnabled: freeHomepageAdvertEnabled === true,
    freeHomepageAdvertHours: Math.max(0, Number(freeHomepageAdvertHours) || 0),
    freeStoreAdvertEnabled: freeStoreAdvertEnabled === true,
    freeStoreAdvertHours: Math.max(0, Number(freeStoreAdvertHours) || 0),
    createdBy: req.user.id,
    updatedBy: req.user.id,
  });
  res.status(201).json({ status: "success", data: { plan } });
});

exports.updateSubscriptionPlan = catchAsync(async (req, res, next) => {
  const plan = await MarketplaceSubscriptionPlan.findById(req.params.planId);
  if (!plan)
    return next(new AppError("Subscription package was not found.", 404));
  const {
    name,
    description,
    amount,
    durationMonths,
    durationDays,
    durationUnit,
    durationValue,
    isActive,
    availableForNew,
    availableForRenewal,
    storeLimit,
    productListingLimit,
    imagesPerProduct,
    storeImages,
    totalMarketplaceImages,
    businessSocialLinks,
    storesEnabled,
    productListingsEnabled,
    imagesPerProductEnabled,
    storeImagesEnabled,
    totalMarketplaceImagesEnabled,
    businessSocialLinksEnabled,
    freeHomepageAdvertEnabled,
    freeHomepageAdvertHours,
    freeStoreAdvertEnabled,
    freeStoreAdvertHours,
  } = req.body || {};
  if (name !== undefined) plan.name = String(name).trim();
  if (description !== undefined) plan.description = String(description).trim();
  if (amount !== undefined) {
    const price = Number(amount);
    if (!Number.isFinite(price) || price < 1)
      return next(
        new AppError("Package amount must be greater than zero.", 400),
      );
    plan.amount = price;
  }
  if (
    durationMonths !== undefined ||
    durationDays !== undefined ||
    durationUnit !== undefined ||
    durationValue !== undefined
  ) {
    const months = Number(
      durationMonths ??
        (durationUnit === "months"
          ? durationValue
          : plan.durationMonths ||
            (plan.durationUnit === "months" ? plan.durationValue : 0)),
    );
    const days = Number(
      durationDays ??
        (durationUnit === "days"
          ? durationValue
          : plan.durationDays ||
            (plan.durationUnit === "days" ? plan.durationValue : 0)),
    );
    if (
      !Number.isInteger(months) ||
      !Number.isInteger(days) ||
      months < 0 ||
      months > 12 ||
      days < 0 ||
      days > 3650 ||
      (!months && !days)
    )
      return next(
        new AppError(
          "Duration must include 1–12 months and/or 1–3650 days.",
          400,
        ),
      );
    plan.durationUnit =
      months && days ? "combined" : months ? "months" : "days";
    plan.durationValue = months || days;
    plan.durationMonths = months || undefined;
    plan.durationDays = days || undefined;
  }
  if (isActive !== undefined)
    plan.isActive = isActive === true || isActive === "true";
  if (availableForNew !== undefined)
    plan.availableForNew =
      availableForNew === true || availableForNew === "true";
  if (availableForRenewal !== undefined)
    plan.availableForRenewal =
      availableForRenewal === true || availableForRenewal === "true";
  for (const [field, min, max] of [
    ["storeLimit", 1, 100],
    ["productListingLimit", 1, 100000],
    ["imagesPerProduct", 1, 10000],
    ["maxImageSizeMB", 1, 100],
    ["storeImages", 0, 10000],
    ["totalMarketplaceImages", 1, 1000000],
    ["businessSocialLinks", 0, 50],
  ]) {
    if (req.body[field] !== undefined) {
      const value = Number(req.body[field]);
      if (!Number.isInteger(value) || value < min || value > max)
        return next(
          new AppError(`${field} must be between ${min} and ${max}.`, 400),
        );
      plan[field] = value;
    }
  }
  for (const field of [
    "storesEnabled",
    "productListingsEnabled",
    "imagesPerProductEnabled",
    "maxImageSizeEnabled",
    "storeImagesEnabled",
    "totalMarketplaceImagesEnabled",
    "businessSocialLinksEnabled",
    "freeHomepageAdvertEnabled",
    "freeStoreAdvertEnabled",
  ]) {
    if (req.body[field] !== undefined)
      plan[field] = req.body[field] === true || req.body[field] === "true";
  }
  for (const field of ["freeHomepageAdvertHours", "freeStoreAdvertHours"]) {
    if (req.body[field] !== undefined) {
      const value = Number(req.body[field]);
      if (!Number.isInteger(value) || value < 0 || value > 8760)
        return next(new AppError(`${field} must be between 0 and 8760.`, 400));
      plan[field] = value;
    }
  }
  plan.updatedBy = req.user.id;
  await plan.save();
  res.status(200).json({ status: "success", data: { plan } });
});

exports.deleteSubscriptionPlan = catchAsync(async (req, res, next) => {
  const plan = await MarketplaceSubscriptionPlan.findById(req.params.planId);
  if (!plan)
    return next(new AppError("Subscription package was not found.", 404));
  const inUse = await MarketplaceSeller.exists({
    "subscriptionPlan.planId": plan._id,
  });
  if (inUse) {
    plan.isActive = false;
    plan.availableForNew = false;
    plan.availableForRenewal = false;
    plan.updatedBy = req.user.id;
    await plan.save();
    return res.status(200).json({
      status: "success",
      message:
        "This package has existing seller records, so it was archived instead of permanently deleted.",
      data: { plan, archived: true },
    });
  }
  await plan.deleteOne();
  res.status(204).json({ status: "success" });
});

exports.manageSellerSubscription = catchAsync(async (req, res, next) => {
  const seller = await MarketplaceSeller.findById(req.params.id);
  if (!seller) return next(new AppError("Seller was not found.", 404));
  const {
    action,
    planId,
    amountReceived,
    paymentReference = "",
    note = "",
  } = req.body || {};
  if (
    typeof note !== "string" ||
    note.length > 1000 ||
    typeof paymentReference !== "string" ||
    paymentReference.length > 120
  ) {
    return next(
      new AppError("The note or payment reference is too long.", 400),
    );
  }
  if (seller.status !== "approved" && ["activate", "renew"].includes(action)) {
    return next(
      new AppError(
        "Only an approved seller can be activated. Approve the business first.",
        409,
      ),
    );
  }
  if (seller.status === "suspended" && action !== "deactivate") {
    return next(
      new AppError(
        "A suspended seller cannot be activated. Reinstate the seller first.",
        409,
      ),
    );
  }

  const now = new Date();
  if (action === "deactivate" || action === "reactivate_visibility") {
    if (seller.status !== "approved") {
      return next(
        new AppError(
          "Only an approved seller's visibility can be changed.",
          409,
        ),
      );
    }
    const isVisible = action === "reactivate_visibility";
    seller.isStoreVisible = isVisible;
    seller.subscriptionAdminNote = note.trim();
    seller.subscriptionHistory.push({
      action: isVisible ? "visibility_reactivated" : "visibility_deactivated",
      planName: seller.subscriptionPlan?.name || "Seller subscription",
      amount: seller.subscriptionPlan?.amount || 0,
      startedAt: seller.subscriptionStartedAt,
      expiresAt: seller.subscriptionExpiresAt,
      note:
        note.trim() ||
        (isVisible
          ? "Store visibility restored by administrator."
          : "Store hidden from public Marketplace discovery by administrator."),
      performedBy: req.user.id,
      performedAt: now,
    });
    await seller.save();
    await createNotification({
      user: seller.owner,
      title: isVisible
        ? "Your store is visible again"
        : "Your store has been hidden",
      message: isVisible
        ? "Kaduna Explorer administration has restored your store's public visibility. Your subscription dates remain unchanged."
        : "Kaduna Explorer administration has hidden your store from customers. You can still access your seller workspace and your subscription countdown continues normally.",
      type: "marketplace",
      href: "/marketplace/seller",
    });
    await sendSellerLifecycleEmailSafely(
      seller,
      marketplaceSellerVisibilityEmail,
      `Seller visibility ${isVisible ? "reactivation" : "deactivation"} email`,
      { isStoreVisible: isVisible },
    );
    return res.status(200).json({
      status: "success",
      message: isVisible
        ? "Seller visibility restored successfully."
        : "Seller visibility deactivated successfully.",
      data: { seller },
    });
  }
  if (action === "edit") {
    if (seller.subscriptionStatus !== "active" || !seller.subscriptionExpiresAt)
      return next(
        new AppError(
          "Only an active seller subscription can be edited. Activate or renew it first.",
          409,
        ),
      );
    const fields = [
      "storeLimit",
      "productListingLimit",
      "imagesPerProduct",
      "maxImageSizeMB",
      "storeImages",
      "totalMarketplaceImages",
      "businessSocialLinks",
    ];
    const bounds = {
      storeLimit: [1, 100],
      productListingLimit: [1, 100000],
      imagesPerProduct: [1, 10000],
      maxImageSizeMB: [1, 100],
      storeImages: [0, 10000],
      totalMarketplaceImages: [1, 1000000],
      businessSocialLinks: [0, 50],
    };
    for (const field of fields)
      if (req.body[field] !== undefined) {
        const value = Number(req.body[field]);
        const [min, max] = bounds[field];
        if (!Number.isInteger(value) || value < min || value > max)
          return next(
            new AppError(`${field} must be between ${min} and ${max}.`, 400),
          );
        seller.subscriptionPlan[field] = value;
      }
    for (const field of [
      "storesEnabled",
      "productListingsEnabled",
      "imagesPerProductEnabled",
      "storeImagesEnabled",
      "totalMarketplaceImagesEnabled",
      "businessSocialLinksEnabled",
    ]) {
      if (req.body[field] !== undefined)
        seller.subscriptionPlan[field] =
          req.body[field] === true || req.body[field] === "true";
    }
    const addDays = Number(req.body.addDays || 0);
    const addMonths = Number(req.body.addMonths || 0);
    if (
      !Number.isInteger(addDays) ||
      !Number.isInteger(addMonths) ||
      addDays < -3650 ||
      addDays > 3650 ||
      addMonths < -12 ||
      addMonths > 12
    )
      return next(
        new AppError("Duration adjustment is outside the allowed range.", 400),
      );
    const previousExpiry = new Date(seller.subscriptionExpiresAt);
    const nextExpiry = new Date(previousExpiry);
    nextExpiry.setMonth(nextExpiry.getMonth() + addMonths);
    nextExpiry.setDate(nextExpiry.getDate() + addDays);
    if (nextExpiry <= now)
      return next(
        new AppError("The edited expiry date must be in the future.", 400),
      );
    seller.subscriptionExpiresAt = nextExpiry;
    seller.subscriptionDurationMs = Math.max(
      0,
      Number(
        seller.subscriptionDurationMs ||
          previousExpiry.getTime() -
            new Date(seller.subscriptionStartedAt || now).getTime(),
      ) +
        (nextExpiry.getTime() - previousExpiry.getTime()),
    );
    seller.subscriptionAdminNote = note.trim();
    seller.subscriptionHistory.push({
      action: "renewed",
      planName: seller.subscriptionPlan?.name || "Custom adjustment",
      amount: 0,
      durationMonths: addMonths,
      durationDays: addDays,
      startedAt: now,
      expiresAt: nextExpiry,
      note: `Admin edited seller entitlements. ${note.trim()}`.trim(),
      performedBy: req.user.id,
      performedAt: now,
    });
    await seller.save();
    return res.status(200).json({
      status: "success",
      message: "Seller subscription allowances and expiry updated.",
      data: { seller },
    });
  }
  if (action === "activate" || action === "renew") {
    let planSnapshot;
    let planIdToStore;

    if (action === "activate") {
      // Activation honours the immutable package/price snapshot selected at application time.
      if (
        !seller.subscriptionPlan?.planId ||
        !getPlanDuration(seller.subscriptionPlan).durationValue
      ) {
        return next(
          new AppError(
            "This application has no valid selected subscription package.",
            409,
          ),
        );
      }
      if (planId && String(planId) !== String(seller.subscriptionPlan.planId)) {
        return next(
          new AppError(
            "The selected package cannot be changed during activation. Use the package selected in the application.",
            409,
          ),
        );
      }
      // Older applications may predate the complete entitlement snapshot.
      // Fill only missing legacy fields from the referenced catalogue plan;
      // never overwrite values already captured on the seller application.
      const storedSnapshot =
        seller.subscriptionPlan.toObject?.() || seller.subscriptionPlan;
      const catalogueFallback = await MarketplaceSubscriptionPlan.findById(
        seller.subscriptionPlan.planId,
      ).lean();
      planSnapshot = {
        ...(catalogueFallback || {}),
        ...storedSnapshot,
        name: storedSnapshot.name || catalogueFallback?.name,
        amount: storedSnapshot.amount ?? catalogueFallback?.amount,
        ...getPlanDuration({ ...(catalogueFallback || {}), ...storedSnapshot }),
      };
      planIdToStore = seller.subscriptionPlan.planId;
    } else {
      const plan = await MarketplaceSubscriptionPlan.findOne({
        _id: planId,
        isActive: true,
        availableForRenewal: true,
      });
      if (!plan)
        return next(
          new AppError(
            "Select an active subscription package available for renewal.",
            400,
          ),
        );
      planSnapshot = {
        name: plan.name,
        amount: plan.amount,
        ...getPlanDuration(plan),
        storeLimit: plan.storeLimit || 1,
        productListingLimit: plan.productListingLimit || 50,
        imagesPerProduct: plan.imagesPerProduct ?? 5,
        maxImageSizeMB: plan.maxImageSizeMB ?? 20,
        storeImages: plan.storeImages ?? 5,
        totalMarketplaceImages: plan.totalMarketplaceImages ?? 100,
        businessSocialLinks: plan.businessSocialLinks || 1,
        storesEnabled: plan.storesEnabled !== false,
        productListingsEnabled: plan.productListingsEnabled !== false,
        imagesPerProductEnabled: plan.imagesPerProductEnabled !== false,
        storeImagesEnabled: plan.storeImagesEnabled !== false,
        totalMarketplaceImagesEnabled:
          plan.totalMarketplaceImagesEnabled !== false,
        businessSocialLinksEnabled: plan.businessSocialLinksEnabled !== false,
        freeHomepageAdvertEnabled: plan.freeHomepageAdvertEnabled === true,
        freeHomepageAdvertHours: plan.freeHomepageAdvertHours || 0,
        freeStoreAdvertEnabled: plan.freeStoreAdvertEnabled === true,
        freeStoreAdvertHours: plan.freeStoreAdvertHours || 0,
      };
      planIdToStore = plan._id;
    }

    // Require the administrator to enter the amount actually received.
    // The backend is authoritative: the received amount must exactly match
    // the immutable application snapshot (activation) or chosen renewal plan.
    if (
      amountReceived === undefined ||
      amountReceived === null ||
      String(amountReceived).trim() === ""
    ) {
      return next(
        new AppError(
          "Enter the actual amount received before confirming payment.",
          400,
        ),
      );
    }
    const parsedAmountReceived = Number(amountReceived);
    if (
      !Number.isFinite(parsedAmountReceived) ||
      parsedAmountReceived < 0 ||
      parsedAmountReceived !== Number(planSnapshot.amount)
    ) {
      return next(
        new AppError(
          `Payment mismatch. Expected NGN ${Number(planSnapshot.amount).toLocaleString("en-NG")}, but received NGN ${Number.isFinite(parsedAmountReceived) ? parsedAmountReceived.toLocaleString("en-NG") : "an invalid amount"}. The subscription has not been activated.`,
          400,
        ),
      );
    }

    // Admin action explicitly confirms manual payment only after amount validation.
    seller.paymentStatus = "payment_confirmed";
    seller.paymentConfirmedAt = now;
    seller.paymentConfirmedBy = req.user.id;
    // Payment reference is optional in the admin UI. Do not erase an existing
    // reference when no new reference is supplied.
    if (paymentReference.trim())
      seller.paymentReference = paymentReference.trim();

    // Renewals purchased before expiry extend from the current expiry date instead of discarding paid time.
    const startsAt =
      action === "renew" &&
      seller.subscriptionExpiresAt &&
      seller.subscriptionExpiresAt > now
        ? new Date(seller.subscriptionExpiresAt)
        : now;
    const expiresAt = addPlanDuration(startsAt, planSnapshot);
    seller.subscriptionPlan = {
      planId: planIdToStore,
      name: planSnapshot.name,
      amount: planSnapshot.amount,
      currency: "NGN",
      durationUnit: planSnapshot.durationUnit,
      durationValue: planSnapshot.durationValue,
      durationMonths: planSnapshot.durationMonths,
      durationDays: planSnapshot.durationDays,
      storeLimit: planSnapshot.storeLimit || 1,
      productListingLimit: planSnapshot.productListingLimit || 50,
      imagesPerProduct: planSnapshot.imagesPerProduct ?? 5,
      maxImageSizeMB: planSnapshot.maxImageSizeMB ?? 20,
      storeImages: planSnapshot.storeImages ?? 5,
      totalMarketplaceImages: planSnapshot.totalMarketplaceImages ?? 100,
      businessSocialLinks: planSnapshot.businessSocialLinks || 1,
      storesEnabled: planSnapshot.storesEnabled !== false,
      productListingsEnabled: planSnapshot.productListingsEnabled !== false,
      imagesPerProductEnabled: planSnapshot.imagesPerProductEnabled !== false,
      maxImageSizeEnabled: planSnapshot.maxImageSizeEnabled !== false,
      storeImagesEnabled: planSnapshot.storeImagesEnabled !== false,
      totalMarketplaceImagesEnabled:
        planSnapshot.totalMarketplaceImagesEnabled !== false,
      businessSocialLinksEnabled:
        planSnapshot.businessSocialLinksEnabled !== false,
      freeHomepageAdvertEnabled:
        planSnapshot.freeHomepageAdvertEnabled === true,
      freeHomepageAdvertHours: planSnapshot.freeHomepageAdvertHours || 0,
      freeStoreAdvertEnabled: planSnapshot.freeStoreAdvertEnabled === true,
      freeStoreAdvertHours: planSnapshot.freeStoreAdvertHours || 0,
    };
    seller.subscriptionStatus = "active";
    seller.subscriptionReminderEmailSentAt = null;
    seller.subscriptionReminder3DaysSentAt = null;
    seller.subscriptionReminder2DaysSentAt = null;
    seller.subscriptionReminder1DaySentAt = null;
    seller.subscriptionActivationEmailSentAt = null;
    seller.sellerWelcomeEmailSentAt = null;
    seller.subscriptionExpiredEmailSentAt = null;
    seller.subscriptionStartedAt = startsAt;
    seller.subscriptionExpiresAt = expiresAt;
    seller.subscriptionDurationMs = Math.max(
      0,
      expiresAt.getTime() - now.getTime(),
    );
    seller.subscriptionPausedAt = null;
    seller.subscriptionPausedRemainingMs = null;
    seller.subscriptionPausedReason = null;
    seller.subscriptionTransitionEndsAt = null;
    seller.subscriptionAdminNote = note.trim();
    seller.subscriptionHistory.push({
      action: "payment_confirmed",
      planName: planSnapshot.name,
      amount: planSnapshot.amount,
      currency: "NGN",
      durationUnit: planSnapshot.durationUnit,
      durationValue: planSnapshot.durationValue,
      durationMonths: planSnapshot.durationMonths,
      durationDays: planSnapshot.durationDays,
      startedAt: startsAt,
      expiresAt,
      paymentReference: paymentReference.trim(),
      note: note.trim() || "Manual payment confirmed by administrator.",
      performedBy: req.user.id,
      performedAt: now,
    });
    seller.subscriptionHistory.push({
      action:
        action === "renew"
          ? "renewed"
          : seller.subscriptionHistory.some((item) => item.action === "expired")
            ? "reactivated"
            : "activated",
      planName: planSnapshot.name,
      amount: planSnapshot.amount,
      currency: "NGN",
      durationUnit: planSnapshot.durationUnit,
      durationValue: planSnapshot.durationValue,
      durationMonths: planSnapshot.durationMonths,
      durationDays: planSnapshot.durationDays,
      startedAt: startsAt,
      expiresAt,
      paymentReference: paymentReference.trim(),
      note: note.trim(),
      performedBy: req.user.id,
      performedAt: now,
    });
  } else {
    return next(
      new AppError(
        "Action must be activate, renew, deactivate or reactivate_visibility.",
        400,
      ),
    );
  }
  await seller.save();
  if (action === "activate" || action === "renew") {
    await ensureDefaultStoreProfile(seller);
    await createNotification({
      user: seller.owner,
      title:
        action === "renew"
          ? "Seller subscription renewed"
          : "Seller subscription activated",
      message: `Your ${seller.subscriptionPlan.name} seller subscription is active until ${seller.subscriptionExpiresAt.toLocaleDateString("en-NG")}.`,
      type: "subscription",
      href: "/marketplace/seller#subscription",
    });
  }
  res.status(200).json({
    status: "success",
    message: `Seller subscription ${action}d successfully.`,
    data: { seller },
  });
});
