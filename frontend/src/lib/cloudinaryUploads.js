import { apiRequest } from "@/lib/api";

const CLOUDINARY_UPLOAD_ENDPOINT = (cloudName) =>
  `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`;

const MAX_ORIGINAL_IMAGE_SIZE_MB = 50;
const MAX_IMAGE_DIMENSION = 3000;
const WEBP_QUALITY = 0.9;

function drawStoreWatermark(context, width, height, storeName) {
  const label = String(storeName || "")
    .trim()
    .slice(0, 100);
  if (!label) return;

  const fontSize = Math.max(
    24,
    Math.min(180, Math.round(Math.min(width, height) * 0.075)),
  );
  context.save();
  context.translate(width / 2, height / 2);
  context.rotate(-Math.PI / 7);
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = `600 ${fontSize}px Georgia, "Times New Roman", serif`;
  context.shadowColor = "rgba(0, 0, 0, 0.32)";
  context.shadowBlur = Math.max(2, Math.round(fontSize * 0.08));
  context.shadowOffsetX = 1;
  context.shadowOffsetY = 1;
  context.globalAlpha = 0.2;
  context.fillStyle = "#FFFFFF";
  const maxWidth = width * 0.82;
  let fittedSize = fontSize;
  while (context.measureText(label).width > maxWidth && fittedSize > 18) {
    fittedSize -= 2;
    context.font = `600 ${fittedSize}px Georgia, "Times New Roman", serif`;
  }
  context.fillText(label, 0, 0);
  context.restore();
}

async function compressImageBeforeUpload(file, watermarkText = "") {
  if (!(file instanceof File))
    throw new Error("Please select a valid image file.");
  if (file.size > MAX_ORIGINAL_IMAGE_SIZE_MB * 1024 * 1024) {
    throw new Error(
      `${file.name}: the original image exceeds the platform upload ceiling of ${MAX_ORIGINAL_IMAGE_SIZE_MB} MB.`,
    );
  }
  if (typeof createImageBitmap !== "function") return file;
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error(
      `${file.name}: this image could not be decoded. Please try a JPG, PNG or WebP image.`,
    );
  }
  try {
    const scale = Math.min(
      1,
      MAX_IMAGE_DIMENSION / Math.max(bitmap.width, bitmap.height),
    );
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { alpha: true });
    if (!context) throw new Error("Your browser could not prepare this image.");
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, 0, 0, width, height);
    if (watermarkText)
      drawStoreWatermark(context, width, height, watermarkText);
    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/webp", WEBP_QUALITY),
    );
    if (!blob)
      throw new Error("Image compression failed. Please try another image.");
    // Keep the original when conversion would increase size; never store an unnecessarily larger derivative.
    if (!watermarkText && blob.size >= file.size && scale === 1) return file;
    const baseName = file.name.replace(/\.[^.]+$/, "") || "image";
    return new File([blob], `${baseName}.webp`, {
      type: "image/webp",
      lastModified: Date.now(),
    });
  } finally {
    bitmap.close?.();
  }
}

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);

function uploadToCloudinary(file, signature, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const body = new FormData();

    body.append("file", file);
    body.append("api_key", signature.apiKey);
    body.append("timestamp", String(signature.timestamp));
    body.append("signature", signature.signature);
    body.append("folder", signature.folder);
    body.append("public_id", signature.publicId);
    body.append("overwrite", "false");
    body.append("type", signature.type || "upload");

    xhr.open("POST", CLOUDINARY_UPLOAD_ENDPOINT(signature.cloudName));
    xhr.responseType = "json";

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && typeof onProgress === "function") {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onerror = () =>
      reject(new Error("Network error while uploading the image."));
    xhr.onabort = () => reject(new Error("Image upload was cancelled."));
    xhr.onload = () => {
      const response = xhr.response || {};
      if (xhr.status < 200 || xhr.status >= 300) {
        const cloudinaryMessage =
          response.error?.message ||
          xhr.getResponseHeader("X-Cld-Error") ||
          "Cloudinary could not upload this image.";
        reject(
          new Error(
            `Cloudinary rejected the upload (HTTP ${xhr.status}): ${cloudinaryMessage}`,
          ),
        );
        return;
      }
      if (!response.secure_url || !response.public_id) {
        reject(new Error("Cloudinary returned incomplete image details."));
        return;
      }
      resolve({
        url: response.secure_url,
        publicId: response.public_id,
        width: response.width,
        height: response.height,
        format: response.format,
        bytes: response.bytes,
        resourceType: response.resource_type,
        type: response.type || signature.type || "upload",
        alt: file.name || "",
      });
    };
    xhr.send(body);
  });
}

/**
 * Upload images directly from the browser to Cloudinary.
 * Files never pass through a Vercel function request body.
 * Images are resized and compressed in the browser before they are sent to Cloudinary.
 * The platform applies a 50 MB ceiling to the original selected file; subscription
 * packages control image counts, not per-image file size.
 */
export async function uploadImagesDirectly(
  files,
  {
    folder,
    onFileProgress,
    concurrency = 3,
    uploadType = "upload",
    watermarkText = "",
  } = {},
) {
  const selectedFiles = Array.from(files || []);
  if (!selectedFiles.length) return [];

  const preparedFiles = [];
  for (const file of selectedFiles) {
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      throw new Error(
        `${file.name}: upload JPG, PNG, WebP or AVIF images only.`,
      );
    }
    preparedFiles.push(await compressImageBeforeUpload(file, watermarkText));
  }

  const results = new Array(preparedFiles.length);
  const failures = [];
  let cursor = 0;

  async function worker() {
    while (cursor < selectedFiles.length) {
      const index = cursor++;
      const file = preparedFiles[index];
      let lastError = null;
      for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
          const signed = await apiRequest("uploads/sign", {
            method: "POST",
            body: {
              folder,
              fileName: file.name,
              contentType: file.type,
              type: uploadType,
            },
          });
          results[index] = await uploadToCloudinary(
            file,
            signed.data,
            (progress) => onFileProgress?.(index, progress, file),
          );
          onFileProgress?.(index, 100, file);
          lastError = null;
          break;
        } catch (error) {
          lastError = error;
          if (attempt < 2)
            await new Promise((resolve) =>
              setTimeout(resolve, 450 * (attempt + 1)),
            );
        }
      }
      if (lastError)
        failures.push({ index, file: selectedFiles[index], error: lastError });
    }
  }

  const workerCount = Math.min(
    Math.max(1, Number(concurrency) || 1),
    preparedFiles.length,
  );
  await Promise.all(Array.from({ length: workerCount }, () => worker()));

  if (failures.length) {
    if (
      String(folder || "").startsWith("kaduna-explorer/marketplace/") &&
      results.filter(Boolean).length
    ) {
      await apiRequest("uploads/cleanup-marketplace", {
        method: "POST",
        body: { assets: results.filter(Boolean) },
      }).catch(() => {});
    }
    const failureDetails = failures
      .map(({ file, error: uploadError }) => {
        const filename = file?.name || "Selected image";
        const reason = uploadError?.message || "Unknown upload error.";
        return `${filename}: ${reason}`;
      })
      .join("\n");
    const error = new Error(
      `${failures.length} image(s) could not be uploaded.\n${failureDetails}`,
    );
    error.failures = failures;
    error.uploaded = results.filter(Boolean);
    error.failedFiles = failures.map((item) => item.file);
    throw error;
  }

  return results;
}
