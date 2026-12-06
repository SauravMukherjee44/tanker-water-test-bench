export const PATCH_SIDE = 9;
export const PATCH_BYTES = PATCH_SIDE ** 2 * 3;
export const IMAGE_BYTES = PATCH_BYTES * 5;
export const BANDS = ["A", "B", "C", "D"];

function representative(pixels, index) {
  const start = index * PATCH_BYTES;
  return [0, 1, 2].map(channel => {
    const values = [];
    for (let offset = channel; offset < PATCH_BYTES; offset += 3) {
      values.push(pixels[start + offset]);
    }
    values.sort((left, right) => left - right);
    return values[Math.floor(values.length / 2)];
  });
}

function distance(left, right) {
  return Math.hypot(left[0] - right[0], left[1] - right[1], left[2] - right[2]);
}

function brightness([r, g, b]) {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function readCard(pixels) {
  if (pixels.length !== IMAGE_BYTES) throw new RangeError("Invalid patch payload size");
  const sample = representative(pixels, 0);
  const references = BANDS.map((band, i) => ({
    band, rgb: representative(pixels, i + 1),
  }));

  const referenceRange = brightness(references[0].rgb) - brightness(references[3].rgb);
  const cardVisible = referenceRange >= 65 && references.every((reference, i) =>
    i === 0 || brightness(references[i - 1].rgb) - brightness(reference.rgb) >= 8
  );
  if (!cardVisible) {
    return { answer: "RETAKE", reason: "reference_obscured", sample, references };
  }

  const ranks = references.map(({ band, rgb }) => ({ band, distance: distance(sample, rgb) }))
    .sort((a, b) => a.distance - b.distance);
  const [closest, next] = ranks;
  const obscured = Math.min(...sample) > 225 && Math.max(...sample) - Math.min(...sample) < 25;
  if (obscured) {
    return { answer: "RETAKE", reason: "sample_obscured", sample, references };
  }
  if (closest.distance > 34 || next.distance - closest.distance < 8) {
    return { answer: "RETAKE", reason: "uncertain_match", sample, references };
  }
  return { answer: closest.band, reason: "matched", sample, references, distance: +closest.distance.toFixed(1) };
}
