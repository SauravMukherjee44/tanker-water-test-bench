import test from "node:test";
import assert from "node:assert/strict";
import { IMAGE_BYTES, PATCH_BYTES, readCard } from "./reader.mjs";

const CARD = [[244, 219, 235], [213, 159, 194], [177, 109, 163], [134, 70, 132]];
const gains = [[1, 1, 1], [1.08, .92, .79], [.81, .97, 1.09]];
const frame = (swatches) => {
  const data = new Uint8Array(IMAGE_BYTES);
  swatches.forEach((rgb, p) => {
    for (let i = 0; i < PATCH_BYTES; i += 3) data.set(rgb, p * PATCH_BYTES + i);
  });
  return data;
};

test("all four bands survive the three shared light casts", () => {
  for (const gain of gains) {
    const card = CARD.map(rgb => rgb.map((value, i) => Math.min(255, Math.round(value * gain[i]))));
    for (const [index, rgb] of card.entries()) {
      assert.equal(readCard(frame([rgb, ...card])).answer, "ABCD"[index]);
    }
  }
});

test("retakes preserve the actual obstruction reason", () => {
  const glare = readCard(frame([[255, 252, 246], ...CARD]));
  const covered = readCard(frame([CARD[2], ...[ [119,132,138], [107,121,128], [95,110,117], [81,99,107] ]]));
  assert.deepEqual([glare.answer, glare.reason], ["RETAKE", "sample_obscured"]);
  assert.deepEqual([covered.answer, covered.reason], ["RETAKE", "reference_obscured"]);
  assert.throws(() => readCard(new Uint8Array(2)), RangeError);
});
