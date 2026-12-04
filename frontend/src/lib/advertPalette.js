"use client";

const DEFAULT_PALETTE = {
  background: "#243D32",
  secondary: "#3D6650",
  foreground: "#FFFFFF",
  accent: "#E8C95A",
  accentForeground: "#17251E",
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function normalizeFiles(input) {
  if (!input) return [];
  const values =
    Array.isArray(input) ||
    (typeof FileList !== "undefined" && input instanceof FileList)
      ? Array.from(input)
      : [input];

  return values
    .filter(
      (file) =>
        file &&
        typeof file === "object" &&
        typeof file.type === "string" &&
        file.type.startsWith("image/"),
    )
    .slice(0, 3);
}

function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();
    image.decoding = "async";
    image.onload = () => resolve({ image, objectUrl });
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error(`Could not read ${file.name || "one uploaded image"}.`));
    };
    image.src = objectUrl;
  });
}

function readableTextColor(tinycolor, background) {
  return tinycolor
    .mostReadable(background, ["#111111", "#FFFFFF"], {
      includeFallbackColors: true,
      level: "AA",
      size: "small",
    })
    .toHexString();
}

/**
 * Build one coordinated advert theme from every uploaded creative.
 * Accepts a File, File[], or FileList. The admin passes File[].
 */
export async function extractAdvertPalette(fileOrFiles) {
  const files = normalizeFiles(fileOrFiles);
  if (!files.length) return DEFAULT_PALETTE;

  const [colorThief, tinycolorModule] = await Promise.all([
    import("colorthief"),
    import("tinycolor2"),
  ]);

  const tinycolor =
    tinycolorModule.default || tinycolorModule.tinycolor || tinycolorModule;

  if (
    typeof colorThief.getPaletteSync !== "function" ||
    typeof tinycolor !== "function"
  ) {
    throw new Error("The advert colour tools could not be loaded.");
  }

  const candidates = [];
  const imageDominants = [];

  // Analyse every creative independently. Each uploaded image contributes
  // one equally weighted representative colour to the shared theme.
  for (const file of files) {
    const { image, objectUrl } = await loadImageFromFile(file);

    try {
      const extracted = colorThief.getPaletteSync(image, {
        colorCount: 8,
        quality: 8,
        ignoreWhite: true,
      });

      if (!Array.isArray(extracted) || extracted.length === 0) continue;

      const rawWeights = extracted.map((color) =>
        Math.max(0, Number(color.proportion) || Number(color.population) || 0),
      );
      const totalWeight =
        rawWeights.reduce((sum, value) => sum + value, 0) || 1;
      const imageCandidates = [];

      extracted.forEach((color, index) => {
        const hex =
          typeof color.hex === "function"
            ? color.hex()
            : typeof color.hex === "string"
              ? color.hex
              : "";

        if (!/^#[0-9a-f]{6}$/i.test(hex)) return;

        const parsed = tinycolor(hex);
        const hsl = parsed.toHsl();
        const saturationQuality = 0.3 + hsl.s * 0.7;
        const toneQuality = 1 - Math.min(0.65, Math.abs(hsl.l - 0.52) * 0.75);
        const populationShare = rawWeights[index] / totalWeight;

        const candidate = {
          hex: parsed.toHexString(),
          hsl,
          score: populationShare * saturationQuality * toneQuality,
        };

        imageCandidates.push(candidate);
        candidates.push(candidate);
      });

      imageCandidates.sort((a, b) => b.score - a.score);
      if (imageCandidates[0]) imageDominants.push(imageCandidates[0]);
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  if (!candidates.length || !imageDominants.length) {
    throw new Error(
      "No usable colours could be extracted from the uploaded images.",
    );
  }

  // Circular hue averaging avoids incorrect averages around the 0°/360°
  // boundary. Saturation and lightness are averaged across all uploaded images.
  const hueVector = imageDominants.reduce(
    (total, item) => {
      const radians = (item.hsl.h * Math.PI) / 180;
      const weight = Math.max(0.18, item.hsl.s);
      total.x += Math.cos(radians) * weight;
      total.y += Math.sin(radians) * weight;
      total.s += item.hsl.s;
      total.l += item.hsl.l;
      return total;
    },
    { x: 0, y: 0, s: 0, l: 0 },
  );

  const averageHueStrength = Math.hypot(hueVector.x, hueVector.y);
  const strongestCandidate = [...candidates].sort(
    (a, b) => b.score - a.score,
  )[0];

  const averagedHue =
    averageHueStrength > 0.16
      ? (Math.atan2(hueVector.y, hueVector.x) * 180) / Math.PI + 360
      : strongestCandidate.hsl.h;

  const selectedHsl = {
    h: averagedHue % 360,
    s: hueVector.s / imageDominants.length,
    l: hueVector.l / imageDominants.length,
  };

  // Preserve the shared hue while keeping the background rich enough to
  // read as an intentional advert theme rather than a washed-out sample.
  const backgroundColor = tinycolor({
    h: selectedHsl.h,
    s: clamp(Math.max(selectedHsl.s, 0.38), 0.38, 0.88),
    l: clamp(selectedHsl.l, 0.27, 0.68),
  });

  const background = backgroundColor.toHexString();
  const secondaryColor = backgroundColor.clone().spin(9);
  if (selectedHsl.l > 0.58) {
    secondaryColor.darken(7);
  } else {
    secondaryColor.lighten(7);
  }

  // Use a complementary accent so CTA buttons remain distinct from the
  // generated background, while typography is selected by WCAG contrast.
  let accentColor = backgroundColor.clone().complement().saturate(8);
  const accentHsl = accentColor.toHsl();
  if (Math.abs(accentHsl.l - selectedHsl.l) < 0.12) {
    accentColor = accentColor.clone().lighten(12);
  }

  const accent = accentColor.toHexString();

  return {
    background,
    secondary: secondaryColor.toHexString(),
    foreground: readableTextColor(tinycolor, background),
    accent,
    accentForeground: readableTextColor(tinycolor, accent),
  };
}

export { DEFAULT_PALETTE };
