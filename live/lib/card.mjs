import { BANDS, PATCH_SIDE, PATCH_BYTES, IMAGE_BYTES } from "./reader.mjs";

export const WIDTH = 760;
export const HEIGHT = 448;
const COLORS = [[244, 219, 235], [213, 159, 194], [177, 109, 163], [134, 70, 132]];
const WINDOWS = [[206, 245], [411, 245], [491, 245], [571, 245], [651, 245]];
const LIGHTS = {
  daylight: [1, 1, 1],
  warm: [1.08, 0.92, 0.79],
  cool: [0.81, 0.97, 1.09],
};
const clip = value => Math.round(Math.min(255, Math.max(0, value)));

export function drawCard(canvas, scene) {
  const g = canvas.getContext("2d", { willReadFrequently: true });
  const gains = LIGHTS[scene.light];
  const tint = values => "rgb(" + values.map((value, i) => clip(value * gains[i])).join(",") + ")";
  const fill = (x, y, w, h, radius, color) => {
    g.fillStyle = color;
    g.beginPath();
    g.roundRect(x, y, w, h, radius);
    g.fill();
  };
  const label = (value, x, y, size, ink, weight = 500, align = "left") => {
    g.font = `${weight} ${size}px system-ui,sans-serif`;
    g.fillStyle = ink;
    g.textAlign = align;
    g.fillText(value, x, y);
  };

  const background = g.createLinearGradient(0, 0, WIDTH, HEIGHT);
  background.addColorStop(0, tint([42, 70, 72]));
  background.addColorStop(1, tint([16, 34, 39]));
  fill(0, 0, WIDTH, HEIGHT, 0, background);
  g.strokeStyle = "rgba(215,245,229,.045)";
  for (let x = 20; x < WIDTH; x += 18) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, HEIGHT);
    g.stroke();
  }

  g.save();
  g.shadowColor = "#0008";
  g.shadowBlur = 30;
  g.shadowOffsetY = 14;
  fill(43, 36, 674, 366, 15, tint([245, 244, 237]));
  g.restore();
  const ink = tint([25, 52, 52]);
  const quiet = tint([79, 105, 101]);
  label("FIELD COMPARATOR", 69, 72, 12, quiet, 750);
  label("Tanker water screening", 69, 103, 25, ink, 680);
  label("TRAINING CARD", 689, 79, 11, quiet, 730, "right");
  fill(69, 125, 622, 1, 0, tint([201, 213, 207]));
  label("SAMPLE WINDOW", 206, 157, 13, ink, 730, "center");
  label("COLOUR REFERENCE", 531, 157, 13, ink, 730, "center");

  fill(130, 172, 152, 153, 34, tint([30, 55, 54]));
  fill(141, 183, 130, 130, 27, tint([206, 218, 210]));
  const sample = COLORS[scene.band];
  const variation = [-3, 2, -2, 3][scene.seed % 4];
  const glass = g.createLinearGradient(153, 190, 260, 300);
  glass.addColorStop(0, tint(sample.map(value => value + variation + 4)));
  glass.addColorStop(1, tint(sample.map(value => value + variation - 4)));
  fill(149, 190, 114, 115, 24, glass);
  fill(157, 207, 2, 70, 1, "rgba(255,255,255,.32)");
  fill(366, 171, 325, 155, 12, tint([229, 234, 226]));
  BANDS.forEach((band, index) => {
    fill(WINDOWS[index + 1][0] - 34, 192, 68, 100, 10, tint(COLORS[index]));
    label(band, WINDOWS[index + 1][0], 315, 15, ink, 730, "center");
  });

  if (scene.evidence === "glare") {
    const glow = g.createRadialGradient(202, 249, 2, 202, 249, 94);
    glow.addColorStop(0, "#fffefa");
    glow.addColorStop(0.38, "#fffdf8");
    glow.addColorStop(1, "rgba(255,255,246,.16)");
    fill(149, 190, 114, 115, 24, glow);
    g.strokeStyle = "#ffffffc9";
    g.lineCap = "round";
    g.lineWidth = 13;
    g.beginPath();
    g.moveTo(155, 281);
    g.lineTo(260, 212);
    g.stroke();
  }
  if (scene.evidence === "covered") {
    const cover = g.createLinearGradient(363, 175, 688, 327);
    cover.addColorStop(0, "#79878a");
    cover.addColorStop(1, "#47575e");
    fill(364, 173, 328, 152, 10, cover);
    fill(372, 186, 311, 1, 0, "#a8b6b64a");
  }

  fill(69, 350, 622, 1, 0, tint([201, 213, 207]));
  label("SIMULATED TEST CARD", 69, 378, 11, quiet, 730);
  label("Sample " + String(scene.seed).padStart(3, "0"), 690, 378, 12, quiet, 650, "right");
}

export function collectPatches(canvas) {
  const g = canvas.getContext("2d", { willReadFrequently: true });
  const output = new Uint8Array(IMAGE_BYTES);
  WINDOWS.forEach(([x, y], index) => {
    const offset = PATCH_SIDE >> 1;
    const { data } = g.getImageData(x - offset, y - offset, PATCH_SIDE, PATCH_SIDE);
    for (let pixel = 0; pixel < PATCH_SIDE ** 2; pixel++) {
      const from = pixel * 4;
      const to = index * PATCH_BYTES + pixel * 3;
      output.set(data.subarray(from, from + 3), to);
    }
  });
  return output;
}
