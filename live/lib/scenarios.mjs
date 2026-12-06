export const SCENARIOS = [
  {
    id: "clear", title: "Clear photo", heading: "Read a clear test first",
    description: "The sample and all four reference shades are visible. Run the reader and see which shade matches.",
    scene: { seed: 241, band: 2, light: "daylight", evidence: "clear" },
  },
  {
    id: "warm", title: "Warm light", heading: "Same sample, different light",
    description: "The photo looks warmer. The sample should still match the same reference shade as it did in daylight.",
    scene: { seed: 241, band: 2, light: "warm", evidence: "clear" },
    baseline: { seed: 241, band: 2, light: "daylight", evidence: "clear" },
    baselineLabel: "Same sample in daylight",
  },
  {
    id: "changed", title: "New result", heading: "A different sample arrives",
    description: "Keep the lighting and card the same. The new sample has a different colour, so the reading should move to a different band.",
    scene: { seed: 242, band: 0, light: "daylight", evidence: "clear" },
    baseline: { seed: 241, band: 2, light: "daylight", evidence: "clear" },
    baselineLabel: "Previous sample",
  },
  {
    id: "glare", title: "Glare", heading: "Glare hides the sample",
    description: "The reference is still visible, but the reflection covers the sample. This photo should trigger a retake.",
    scene: { seed: 241, band: 2, light: "daylight", evidence: "glare" },
  },
  {
    id: "covered", title: "Hidden card", heading: "The reference is covered",
    description: "The sample is visible, but the four comparison shades are hidden. The reader should ask for a new photo.",
    scene: { seed: 241, band: 2, light: "cool", evidence: "covered" },
  },
];
