const AppError = require("./appError");
const cloudinary = require("../config/cloudinary");

const CLOUDINARY_HOST =
  /^https:\/\/res\.cloudinary\.com\/[a-zA-Z0-9_-]+\/image\/(?:upload|authenticated)\//;
exports.readCloudinaryAsset = (
  value,
  folder,
  { required = false, type = "upload" } = {},
) => {
  if (!value && !required) return null;
  if (!value || typeof value !== "object")
    throw new AppError("A valid uploaded image reference is required.", 400);
  const url = String(value.url || "");
  const publicId = String(value.publicId || "");
  if (
    !CLOUDINARY_HOST.test(url) ||
    !publicId.startsWith(`${folder}/`) ||
    !url.includes(publicId) ||
    String(value.type || "upload") !== type ||
    !url.includes(`/image/${type}/`)
  )
    throw new AppError(
      "The uploaded image reference is invalid for this section.",
      400,
    );
  return {
    url,
    publicId,
    alt: String(value.alt || ""),
    width: Number(value.width) || 0,
    height: Number(value.height) || 0,
    format: String(value.format || ""),
    bytes: Number(value.bytes) || 0,
    type,
  };
};
exports.readCloudinaryAssets = (values, folder, options = {}) => {
  if (!Array.isArray(values))
    throw new AppError("Image references must be an array.", 400);
  return values.map((value) =>
    exports.readCloudinaryAsset(value, folder, { required: true, ...options }),
  );
};

const ALLOWED_CLOUDINARY_FORMATS = new Set([
  "jpg",
  "jpeg",
  "png",
  "webp",
  "avif",
]);

exports.verifyCloudinaryAssets = async (
  assets,
  folder,
  maxImageSizeMB = 50,
) => {
  const maxBytes = 50 * 1024 * 1024;
  const verified = new Array(assets.length);
  let cursor = 0;
  let failure = null;

  const verifyOne = async (asset, index) => {
    const resource = await cloudinary.api.resource(asset.publicId, {
      resource_type: "image",
      type: asset.type || "upload",
    });
    const secureUrl = String(resource.secure_url || "");
    const format = String(resource.format || "").toLowerCase();
    const bytes = Number(resource.bytes) || 0;
    if (
      resource.public_id !== asset.publicId ||
      !String(resource.public_id || "").startsWith(`${folder}/`) ||
      !CLOUDINARY_HOST.test(secureUrl) ||
      !secureUrl.includes(asset.publicId) ||
      !ALLOWED_CLOUDINARY_FORMATS.has(format) ||
      !bytes ||
      bytes > maxBytes
    ) {
      throw new AppError(
        `Image ${asset.alt || "upload"} is invalid or exceeds the platform upload ceiling of 50 MB.`,
        400,
      );
    }
    verified[index] = {
      url: secureUrl,
      publicId: resource.public_id,
      alt: asset.alt || "",
      width: Number(resource.width) || 0,
      height: Number(resource.height) || 0,
      format,
      bytes,
      type: resource.type || asset.type || "upload",
    };
  };

  const workers = Array.from(
    { length: Math.min(5, assets.length) },
    async () => {
      while (!failure) {
        const index = cursor++;
        if (index >= assets.length) return;
        try {
          await verifyOne(assets[index], index);
        } catch (error) {
          failure =
            error instanceof AppError
              ? error
              : new AppError(
                  `Could not verify ${assets[index].alt || "an uploaded image"} with Cloudinary. Please retry the upload.`,
                  400,
                );
        }
      }
    },
  );
  await Promise.all(workers);

  if (failure) {
    const {
      destroyCloudinaryAssetIfUnreferenced,
    } = require("./cloudinaryCleanup");
    await Promise.all(
      assets.map((asset) =>
        destroyCloudinaryAssetIfUnreferenced(asset).catch(() => {}),
      ),
    );
    throw failure;
  }
  return verified;
};
