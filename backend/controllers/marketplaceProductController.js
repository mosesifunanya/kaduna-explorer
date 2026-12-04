const MarketplaceProduct = require("../models/marketplaceProductModel");
const MarketplaceProductReview = require("../models/marketplaceProductReviewModel");
const MarketplaceSeller = require("../models/marketplaceSellerModel");
const {
  ensureDefaultStoreProfile,
} = require("../utils/marketplaceStoreProfiles");
const {
  readCloudinaryAssets,
  verifyCloudinaryAssets,
} = require("../utils/cloudinaryAsset");
const MarketplaceMoodCategory = require("../models/marketplaceMoodCategoryModel");
const cloudinary = require("../config/cloudinary");
const {
  destroyCloudinaryAssetIfUnreferenced,
} = require("../utils/cloudinaryCleanup");
const AppError = require("../utils/appError");
const catchAsync = require("../utils/catchAsync");
const {
  validateSellerPublicText,
} = require("../utils/marketplaceContentModeration");

const PRODUCT_FOLDER = "kaduna-explorer/marketplace/products";
const assertOwnedMarketplaceAssets = (assets, folder, userId) => {
  const prefix = `${folder}/${userId}/`;
  if (assets.some((asset) => !asset.publicId.startsWith(prefix)))
    throw new AppError(
      "One or more images do not belong to your seller account.",
      403,
    );
};

const slugify = (value) =>
  String(value || "")
    .toLowerCase()
    .trim()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const uploadImage = (file, userId) =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: `${PRODUCT_FOLDER}/${userId}`,
        resource_type: "image",
        transformation: [{ quality: "auto", fetch_format: "auto" }],
      },
      (error, result) =>
        error
          ? reject(error)
          : resolve({
              url: result.secure_url,
              publicId: result.public_id,
              alt: "",
            }),
    );
    stream.end(file.buffer);
  });

const removeImages = async (images = []) => {
  await Promise.all(
    images
      .filter((image) => image?.publicId)
      .map((image) => destroyCloudinaryAssetIfUnreferenced(image)),
  );
};

const parseVariants = (value) => {
  if (!value) return [];
  const parsed = typeof value === "string" ? JSON.parse(value) : value;
  if (!Array.isArray(parsed))
    throw new AppError("Product variants must be a list.", 400);
  return parsed
    .filter((item) => item?.name && Array.isArray(item.options))
    .map((item) => ({
      name: String(item.name).trim(),
      options: item.options
        .map((option) => String(option).trim())
        .filter(Boolean),
    }));
};

const getActiveSeller = async (userId) => {
  const seller = await MarketplaceSeller.findOne({ owner: userId });
  if (!seller || seller.status !== "approved")
    throw new AppError(
      "Your seller account must be approved before you can manage products.",
      403,
    );
  if (
    seller.subscriptionStatus !== "active" ||
    !seller.subscriptionExpiresAt ||
    new Date(seller.subscriptionExpiresAt) <= new Date()
  ) {
    throw new AppError(
      "An active seller subscription is required to manage product listings.",
      403,
    );
  }
  await ensureDefaultStoreProfile(seller);
  return seller;
};

const validateCategory = async (category) => {
  const match = await MarketplaceMoodCategory.findOne({
    isActive: true,
    name: category,
  })
    .select("_id name")
    .lean();
  if (!match)
    throw new AppError("Please choose an active Marketplace category.", 400);
  return match.name;
};

const getMyImageUsage = catchAsync(async (req, res) => {
  const seller = await getActiveSeller(req.user._id);
  const [imageTotals, productCount] = await Promise.all([
    MarketplaceProduct.aggregate([
      { $match: { seller: seller._id } },
      {
        $project: {
          imageCount: { $size: { $ifNull: ["$images", []] } },
        },
      },
      {
        $group: {
          _id: null,
          totalMarketplaceImages: { $sum: "$imageCount" },
        },
      },
    ]),
    MarketplaceProduct.countDocuments({ seller: seller._id }),
  ]);

  const storeGalleryCount = seller.storeProfiles.reduce(
    (sum, store) => sum + (store.gallery?.length || 0),
    0,
  );
  const plan = seller.subscriptionPlan || {};
  res.status(200).json({
    status: "success",
    data: {
      limits: {
        imagesPerProduct: plan.imagesPerProduct ?? 5,
        maxImageSizeMB: plan.maxImageSizeMB ?? 20,
        totalMarketplaceImages: plan.totalMarketplaceImages ?? 100,
        imagesPerProductEnabled: plan.imagesPerProductEnabled !== false,
        maxImageSizeEnabled: plan.maxImageSizeEnabled !== false,
        totalMarketplaceImagesEnabled:
          plan.totalMarketplaceImagesEnabled !== false,
      },
      usage: {
        totalMarketplaceImages:
          (imageTotals[0]?.totalMarketplaceImages || 0) + storeGalleryCount,
        productListings: productCount,
        storeGalleryImages: storeGalleryCount,
      },
    },
  });
});

const createProduct = catchAsync(async (req, res, next) => {
  const seller = await getActiveSeller(req.user._id);
  const {
    name,
    description,
    category,
    subcategory = "",
    price,
    discountPrice,
    condition = "new",
    availability = "in_stock",
    coverImage = "0",
    status = "pending_review",
  } = req.body;
  if (!name || !description || !category || price === undefined)
    return next(
      new AppError(
        "Please complete the product name, description, category and price.",
        400,
      ),
    );
  const numericPrice = Number(price);
  const numericDiscount =
    discountPrice === "" || discountPrice === undefined
      ? null
      : Number(discountPrice);
  if (!Number.isFinite(numericPrice) || numericPrice < 0)
    return next(new AppError("Enter a valid product price.", 400));
  if (
    numericDiscount !== null &&
    (!Number.isFinite(numericDiscount) ||
      numericDiscount < 0 ||
      numericDiscount >= numericPrice)
  )
    return next(
      new AppError("Discount price must be lower than the regular price.", 400),
    );
  const submittedImages = req.body.images
    ? typeof req.body.images === "string"
      ? JSON.parse(req.body.images)
      : req.body.images
    : [];
  const submittedAssets = submittedImages.length
    ? readCloudinaryAssets(submittedImages, PRODUCT_FOLDER)
    : [];
  assertOwnedMarketplaceAssets(submittedAssets, PRODUCT_FOLDER, req.user._id);
  const verifiedSubmittedImages = submittedAssets.length
    ? await verifyCloudinaryAssets(submittedAssets, PRODUCT_FOLDER, 50)
    : [];
  if (!req.files?.length && !verifiedSubmittedImages.length)
    return next(new AppError("Upload at least one product image.", 400));
  if (!["draft", "pending_review"].includes(status))
    return next(
      new AppError(
        "New products can only be saved as drafts or submitted for review.",
        400,
      ),
    );
  const descriptionModeration = validateSellerPublicText(description);
  if (!descriptionModeration.allowed)
    return next(new AppError(descriptionModeration.message, 400));
  const safeCategory = await validateCategory(category);
  if (seller.subscriptionPlan?.productListingsEnabled === false)
    return next(
      new AppError(
        "Product listings are not included in your current seller package. Please upgrade your subscription.",
        403,
      ),
    );
  const productListingLimit = Math.max(
    1,
    Number(seller.subscriptionPlan?.productListingLimit) || 50,
  );
  const existingProductCount = await MarketplaceProduct.countDocuments({
    seller: seller._id,
  });
  if (existingProductCount >= productListingLimit)
    return next(
      new AppError(
        `Your subscription allows up to ${productListingLimit} product listings across your seller account. You currently have ${existingProductCount}.`,
        403,
      ),
    );
  if (seller.subscriptionPlan?.imagesPerProductEnabled === false)
    return next(
      new AppError(
        "Product image uploads are not included in your current seller package.",
        403,
      ),
    );
  const perProductLimit = Math.max(
    1,
    Number(seller.subscriptionPlan?.imagesPerProduct) || 5,
  );
  if (seller.subscriptionPlan?.totalMarketplaceImagesEnabled === false)
    return next(
      new AppError(
        "Marketplace image storage is not included in your current seller package.",
        403,
      ),
    );
  const totalLimit = Math.max(
    1,
    Number(seller.subscriptionPlan?.totalMarketplaceImages) || 100,
  );
  const incomingImageCount =
    verifiedSubmittedImages.length + (req.files?.length || 0);
  if (incomingImageCount > perProductLimit)
    return next(
      new AppError(
        `Your subscription allows up to ${perProductLimit} images per product.`,
        403,
      ),
    );
  const currentImageCount = await MarketplaceProduct.aggregate([
    { $match: { seller: seller._id } },
    { $project: { count: { $size: { $ifNull: ["$images", []] } } } },
    { $group: { _id: null, total: { $sum: "$count" } } },
  ]);
  const storeGalleryImages = seller.storeProfiles.reduce(
    (sum, store) => sum + (store.gallery?.length || 0),
    0,
  );
  if (
    (currentImageCount[0]?.total || 0) +
      storeGalleryImages +
      incomingImageCount >
    totalLimit
  )
    return next(
      new AppError(
        `Your subscription allows ${totalLimit} Marketplace images across your account.`,
        403,
      ),
    );
  const defaultStore =
    seller.storeProfiles.find((store) => store.isDefault) ||
    seller.storeProfiles[0];
  const selectedStore = req.body.storeId
    ? seller.storeProfiles.id(req.body.storeId)
    : defaultStore;
  if (!selectedStore || selectedStore.isActive === false)
    return next(new AppError("Choose one of your active storefronts.", 400));

  const uploaded = [];
  try {
    if (verifiedSubmittedImages.length)
      uploaded.push(...verifiedSubmittedImages);
    for (const file of req.files || [])
      uploaded.push(await uploadImage(file, req.user._id));
    const slug = slugify(name) + "-" + Date.now().toString(36);
    const product = await MarketplaceProduct.create({
      seller: seller._id,
      owner: req.user._id,
      storeId: selectedStore._id,
      name,
      slug,
      description,
      category: safeCategory,
      subcategory,
      price: numericPrice,
      discountPrice: numericDiscount,
      condition,
      availability,
      variants: parseVariants(req.body.variants),
      images: uploaded,
      coverImage: Math.min(
        Math.max(Number(coverImage) || 0, 0),
        uploaded.length - 1,
      ),
      status,
    });
    return res.status(201).json({ status: "success", data: { product } });
  } catch (error) {
    await removeImages(uploaded);
    throw error;
  }
});

const getMyProducts = catchAsync(async (req, res) => {
  const seller = await getActiveSeller(req.user._id);
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(40, Math.max(1, Number(req.query.limit) || 20));
  const filter = { seller: seller._id };
  if (req.query.status) filter.status = req.query.status;
  const [products, total] = await Promise.all([
    MarketplaceProduct.find(filter)
      .sort({ updatedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    MarketplaceProduct.countDocuments(filter),
  ]);
  res.status(200).json({
    status: "success",
    results: products.length,
    data: {
      products,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    },
  });
});

const getMyProduct = catchAsync(async (req, res, next) => {
  const seller = await getActiveSeller(req.user._id);
  const product = await MarketplaceProduct.findOne({
    _id: req.params.id,
    seller: seller._id,
  });
  if (!product) return next(new AppError("Product not found.", 404));
  res.status(200).json({ status: "success", data: { product } });
});

const updateMyProduct = catchAsync(async (req, res, next) => {
  const seller = await getActiveSeller(req.user._id);
  const product = await MarketplaceProduct.findOne({
    _id: req.params.id,
    seller: seller._id,
  });
  if (!product) return next(new AppError("Product not found.", 404));
  if (["removed", "expired"].includes(product.status))
    return next(new AppError("This product can no longer be edited.", 400));
  const allowed = [
    "name",
    "description",
    "subcategory",
    "condition",
    "availability",
  ];
  for (const field of allowed)
    if (req.body[field] !== undefined)
      product[field] = String(req.body[field]).trim();
  if (req.body.description !== undefined) {
    const descriptionModeration = validateSellerPublicText(
      req.body.description,
    );
    if (!descriptionModeration.allowed)
      return next(new AppError(descriptionModeration.message, 400));
  }
  if (req.body.category !== undefined)
    product.category = await validateCategory(req.body.category);
  if (req.body.price !== undefined) {
    const amount = Number(req.body.price);
    if (!Number.isFinite(amount) || amount < 0)
      return next(new AppError("Enter a valid product price.", 400));
    product.price = amount;
  }
  if (req.body.discountPrice !== undefined) {
    const amount =
      req.body.discountPrice === "" ? null : Number(req.body.discountPrice);
    if (
      amount !== null &&
      (!Number.isFinite(amount) || amount < 0 || amount >= product.price)
    )
      return next(
        new AppError(
          "Discount price must be lower than the regular price.",
          400,
        ),
      );
    product.discountPrice = amount;
  }
  if (req.body.variants !== undefined)
    product.variants = parseVariants(req.body.variants);
  const hasGalleryUpdate = req.body.images !== undefined;
  const submittedImages = hasGalleryUpdate
    ? typeof req.body.images === "string"
      ? JSON.parse(req.body.images)
      : req.body.images
    : null;

  if (hasGalleryUpdate || req.files?.length) {
    const perProductLimit = Math.max(
      1,
      Math.max(1, Number(seller.subscriptionPlan?.imagesPerProduct) || 5),
    );
    const totalLimit = Math.max(
      1,
      Math.min(
        1000000,
        Number(seller.subscriptionPlan?.totalMarketplaceImages) || 100,
      ),
    );

    // When the client sends `images`, it represents the complete desired gallery:
    // retained existing photos + newly uploaded Cloudinary assets. This allows
    // replacements/removals to be evaluated against the final count, not appended.
    const desiredImages = hasGalleryUpdate
      ? await (async () => {
          const submittedAssets = readCloudinaryAssets(
            submittedImages,
            "kaduna-explorer/marketplace/products",
          );
          const existingById = new Map(
            product.images.map((image) => [
              image.publicId,
              image.toObject ? image.toObject() : image,
            ]),
          );
          const newAssets = submittedAssets.filter(
            (asset) => !existingById.has(asset.publicId),
          );
          assertOwnedMarketplaceAssets(newAssets, PRODUCT_FOLDER, req.user._id);
          const verifiedNewAssets = await verifyCloudinaryAssets(
            newAssets,
            "kaduna-explorer/marketplace/products",
            50,
          );
          const verifiedById = new Map(
            verifiedNewAssets.map((asset) => [asset.publicId, asset]),
          );
          return submittedAssets.map(
            (asset) =>
              existingById.get(asset.publicId) ||
              verifiedById.get(asset.publicId),
          );
        })()
      : product.images.map((image) => ({
          url: image.url,
          publicId: image.publicId,
          alt: image.alt || "",
          width: image.width || 0,
          height: image.height || 0,
          format: image.format || "",
          bytes: image.bytes || 0,
        }));

    const newlyUploaded = [];
    try {
      for (const file of req.files || [])
        newlyUploaded.push(await uploadImage(file, req.user._id));

      const finalImages = [...desiredImages, ...newlyUploaded];
      const existingPublicIds = new Set(
        product.images.map((image) => image.publicId).filter(Boolean),
      );
      const addedImageCount =
        newlyUploaded.length +
        desiredImages.filter((image) => !existingPublicIds.has(image.publicId))
          .length;
      if (
        addedImageCount > 0 &&
        seller.subscriptionPlan?.imagesPerProductEnabled === false
      )
        throw new AppError(
          "Product image uploads are not included in your current seller package. You can still remove existing photos.",
          403,
        );
      if (
        addedImageCount > 0 &&
        seller.subscriptionPlan?.totalMarketplaceImagesEnabled === false
      )
        throw new AppError(
          "Marketplace image storage is not included in your current seller package. You can still remove existing photos.",
          403,
        );
      if (!finalImages.length)
        throw new AppError("A product must have at least one image.", 400);
      if (finalImages.length > perProductLimit)
        throw new AppError(
          `Your subscription allows up to ${perProductLimit} images per product. Your edited gallery would contain ${finalImages.length}.`,
          403,
        );

      const currentImageCount = await MarketplaceProduct.aggregate([
        { $match: { seller: seller._id, _id: { $ne: product._id } } },
        { $project: { count: { $size: { $ifNull: ["$images", []] } } } },
        { $group: { _id: null, total: { $sum: "$count" } } },
      ]);
      const otherProductImages = currentImageCount[0]?.total || 0;
      const storeGalleryImages = seller.storeProfiles.reduce(
        (sum, store) => sum + (store.gallery?.length || 0),
        0,
      );
      if (
        otherProductImages + storeGalleryImages + finalImages.length >
        totalLimit
      )
        throw new AppError(
          `Your subscription allows ${totalLimit} Marketplace images across your account. Other products use ${otherProductImages}; this product would use ${finalImages.length}.`,
          403,
        );

      const nextIds = new Set(finalImages.map((image) => image.publicId));
      const removedImages = product.images.filter(
        (image) => image.publicId && !nextIds.has(image.publicId),
      );

      const requestedCover = Number(req.body.coverImage);
      const nextCover = Number.isInteger(requestedCover)
        ? Math.min(Math.max(requestedCover, 0), finalImages.length - 1)
        : Math.min(product.coverImage || 0, finalImages.length - 1);

      product.images = finalImages;
      product.coverImage = nextCover;
      await product.save();

      // Delete removed Cloudinary files only after the database save succeeds.
      await removeImages(removedImages);
    } catch (error) {
      await removeImages(newlyUploaded);
      throw error;
    }
  } else if (req.body.coverImage !== undefined) {
    product.coverImage = Math.max(0, Number(req.body.coverImage) || 0);
  }
  if (req.body.storeId !== undefined) {
    const nextStore = seller.storeProfiles.id(req.body.storeId);
    if (!nextStore || nextStore.isActive === false)
      return next(new AppError("Choose one of your active storefronts.", 400));
    product.storeId = nextStore._id;
  }
  if (
    req.body.submitForReview === "true" &&
    ["draft", "rejected", "unpublished"].includes(product.status)
  )
    product.status = "pending_review";
  else if (product.status === "published") product.status = "pending_review";
  if (req.body.status === "unpublished" && product.status === "published")
    product.status = "unpublished";
  if (!product.images.length)
    return next(new AppError("A product must have at least one image.", 400));
  product.coverImage = Math.min(product.coverImage, product.images.length - 1);
  await product.save();
  res.status(200).json({ status: "success", data: { product } });
});

const deleteMyProduct = catchAsync(async (req, res, next) => {
  const seller = await getActiveSeller(req.user._id);
  const product = await MarketplaceProduct.findOne({
    _id: req.params.id,
    seller: seller._id,
  });
  if (!product) return next(new AppError("Product not found.", 404));
  // Keep the product record and image references so existing saved-item
  // relationships can continue to resolve to an unavailable listing.
  product.status = "removed";
  product.adminNote = "Removed by the seller.";
  await product.save();
  res.status(200).json({ status: "success", data: { product } });
});

const getPublicProducts = catchAsync(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(40, Math.max(1, Number(req.query.limit) || 20));
  const filter = { status: "published", availability: { $ne: "out_of_stock" } };
  if (req.query.category) filter.category = req.query.category;
  if (req.query.q)
    filter.$text = { $search: String(req.query.q).slice(0, 100) };

  // Read product cards once, then fetch the distinct seller records in one
  // query. The previous flow populated sellers, queried each seller again,
  // then fetched the same product page a second time.
  const [products, total] = await Promise.all([
    MarketplaceProduct.find(filter)
      .select(
        "_id seller storeId name slug description category subcategory price discountPrice condition availability images coverImage status publishedAt createdAt likeCount bookmarkCount shareCount",
      )
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    MarketplaceProduct.countDocuments(filter),
  ]);

  const sellerIds = [
    ...new Set(
      products.map((item) => String(item.seller || "")).filter(Boolean),
    ),
  ];
  const sellers = sellerIds.length
    ? await MarketplaceSeller.find({ _id: { $in: sellerIds } })
        .select(
          "businessName businessDescription category city lga address location status isStoreVisible subscriptionStatus subscriptionExpiresAt subscriptionTransitionEndsAt storeLogo storeBanner storeProfiles",
        )
        .exec()
    : [];

  // Preserve legacy sellers that still need their first default profile, but
  // perform that migration once per seller instead of querying once per
  // product and reloading the product page afterwards.
  await Promise.all(sellers.map((seller) => ensureDefaultStoreProfile(seller)));
  const sellerMap = new Map(
    sellers.map((seller) => [String(seller._id), seller.toObject()]),
  );

  const now = Date.now();
  const visible = products
    .map((product) => {
      const seller = sellerMap.get(String(product.seller || ""));
      if (!seller) return null;
      const stores = seller.storeProfiles || [];
      // Older listings may not have had storeId populated. The profile helper
      // migrates those records in MongoDB; resolve the default in this response
      // too, so the first request after migration does not temporarily hide them.
      const store = product.storeId
        ? stores.find((entry) => String(entry._id) === String(product.storeId))
        : stores.find((entry) => entry.isDefault) || stores[0];
      if (!store || store.isActive === false) return null;
      const images = Array.isArray(product.images) ? product.images : [];
      const coverIndex = Number.isInteger(product.coverImage)
        ? product.coverImage
        : 0;
      const cover = images[coverIndex] || images[0] || null;
      return {
        ...product,
        storeId: product.storeId || store._id,
        seller,
        // The catalogue needs one thumbnail. The full image gallery is
        // retrieved only from the individual product-detail endpoint.
        images: cover?.url
          ? [{ url: cover.url, alt: cover.alt || product.name }]
          : [],
        coverImage: 0,
      };
    })
    .filter(
      (item) =>
        item &&
        item.seller.status === "approved" &&
        item.seller.isStoreVisible !== false &&
        ((item.seller.subscriptionStatus === "active" &&
          new Date(item.seller.subscriptionExpiresAt).getTime() > now) ||
          (item.seller.subscriptionStatus === "expired" &&
            new Date(item.seller.subscriptionTransitionEndsAt).getTime() >
              now)),
    );

  const reviewRows = visible.length
    ? await MarketplaceProductReview.aggregate([
        {
          $match: {
            product: { $in: visible.map((item) => item._id) },
            status: "approved",
          },
        },
        { $group: { _id: "$product", count: { $sum: 1 } } },
      ])
    : [];
  const reviewCountMap = new Map(
    reviewRows.map((row) => [String(row._id), row.count]),
  );
  const productsWithCounts = visible.map((item) => ({
    ...item,
    // Product cards only display the seller/store name and city. Avoid
    // repeating full business profiles and galleries in every catalogue row.
    seller: {
      _id: item.seller._id,
      businessName: item.seller.businessName,
      city: item.seller.city,
      storeProfiles: (item.seller.storeProfiles || []).map((store) => ({
        _id: store._id,
        name: store.name,
        city: store.city,
        isActive: store.isActive,
        isDefault: store.isDefault,
      })),
    },
    reviewCount: reviewCountMap.get(String(item._id)) || 0,
  }));

  res.set("Cache-Control", "public, max-age=15, stale-while-revalidate=60");
  res.status(200).json({
    status: "success",
    results: productsWithCounts.length,
    data: {
      products: productsWithCounts,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    },
  });
});

const getPublicProduct = catchAsync(async (req, res, next) => {
  const product = await MarketplaceProduct.findOne({
    _id: req.params.id,
    status: "published",
    availability: { $ne: "out_of_stock" },
  }).populate({
    path: "seller",
    select:
      "businessName businessDescription city address location status isStoreVisible subscriptionStatus subscriptionExpiresAt subscriptionTransitionEndsAt category storeProfiles storeLogo storeBanner",
  });
  if (product?.seller) {
    await ensureDefaultStoreProfile(product.seller);
    if (!product.storeId && product.seller.storeProfiles?.length) {
      product.storeId =
        product.seller.storeProfiles.find((store) => store.isDefault)?._id ||
        product.seller.storeProfiles[0]._id;
    }
  }
  const publicStore = product?.seller?.storeProfiles?.find(
    (store) => String(store._id) === String(product.storeId),
  );
  if (
    !product ||
    !publicStore ||
    publicStore.isActive === false ||
    product.seller?.status !== "approved" ||
    product.seller?.isStoreVisible === false ||
    !(
      (product.seller?.subscriptionStatus === "active" &&
        new Date(product.seller.subscriptionExpiresAt) > new Date()) ||
      (product.seller?.subscriptionStatus === "expired" &&
        new Date(product.seller.subscriptionTransitionEndsAt) > new Date())
    )
  ) {
    return next(new AppError("This product is no longer available.", 404));
  }
  await MarketplaceProduct.updateOne(
    { _id: product._id },
    { $inc: { viewCount: 1 } },
  );
  const publicProduct = product.toObject();
  if (publicProduct.seller?.storeProfiles) {
    publicProduct.seller.storeProfiles = publicProduct.seller.storeProfiles.map(
      (store) => {
        const safeStore = { ...store };
        delete safeStore.socialLinks;
        return safeStore;
      },
    );
  }
  res.status(200).json({ status: "success", data: { product: publicProduct } });
});

const getAdminProducts = catchAsync(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 25));
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.q)
    filter.name = { $regex: String(req.query.q).slice(0, 80), $options: "i" };
  const [products, total] = await Promise.all([
    MarketplaceProduct.find(filter)
      .populate("seller", "businessName city status subscriptionStatus")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    MarketplaceProduct.countDocuments(filter),
  ]);
  res.status(200).json({
    status: "success",
    results: products.length,
    data: {
      products,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    },
  });
});

const moderateProduct = catchAsync(async (req, res, next) => {
  const { action, note = "" } = req.body;
  const actions = {
    approve: "published",
    reject: "rejected",
    hide: "unpublished",
    remove: "removed",
  };
  if (!actions[action])
    return next(new AppError("Choose a valid moderation action.", 400));
  const product = await MarketplaceProduct.findById(req.params.id);
  if (!product) return next(new AppError("Product not found.", 404));
  product.status = actions[action];
  product.adminNote = String(note).trim().slice(0, 1000);
  product.lastModeratedBy = req.user._id;
  product.lastModeratedAt = new Date();
  product.moderationHistory.push({
    action,
    moderator: req.user._id,
    note: product.adminNote,
    actedAt: new Date(),
  });
  if (action === "approve") product.publishedAt = new Date();
  await product.save();
  res.status(200).json({ status: "success", data: { product } });
});

module.exports = {
  createProduct,
  getMyProducts,
  getMyImageUsage,
  getMyProduct,
  updateMyProduct,
  deleteMyProduct,
  getPublicProducts,
  getPublicProduct,
  getAdminProducts,
  moderateProduct,
};
