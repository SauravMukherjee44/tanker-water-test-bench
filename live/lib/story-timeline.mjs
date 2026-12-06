// Every animated value is derived from the scroll position so the story reverses cleanly.
export const CHAPTER_STARTS = [0, 0.37, 0.73];
export const CHAPTER_STOPS = [0, 0.54, 0.95];
export const PINNED_STORY = "(min-width: 766px) and (min-height: 710px) and (prefers-reduced-motion: no-preference)";

const keyframes = [
  { yaw: .56, zoom: 1, x: 0, y: .48, z: 0 },
  { yaw: .67, zoom: 1.45, x: 1.43, y: .62, z: -.51 },
  { yaw: .19, zoom: 1.32, x: 0, y: .24, z: 0 },
];

export function clampUnit(value) {
  return Math.min(1, Math.max(0, value));
}

function fraction(value, start, end) {
  return clampUnit((value - start) / (end - start));
}

function ease(value, start, end) {
  const t = fraction(value, start, end);
  return t * t * (3 - 2 * t);
}

function transition(from, to, t) {
  return {
    yaw: from.yaw + (to.yaw - from.yaw) * t,
    zoom: from.zoom + (to.zoom - from.zoom) * t,
    x: from.x + (to.x - from.x) * t,
    y: from.y + (to.y - from.y) * t,
    z: from.z + (to.z - from.z) * t,
  };
}

export function storyFrame(value) {
  const progress = clampUnit(value);
  const step = progress >= CHAPTER_STARTS[2] ? 2 : progress >= CHAPTER_STARTS[1] ? 1 : 0;
  const camera = step === 2
    ? keyframes[2]
    : transition(keyframes[0], keyframes[1], ease(progress, .25, .60));
  return {
    step,
    camera,
    drive: ease(progress, .02, .36),
    fill: ease(progress, .43, .69),
    flow: fraction(progress, .12, .69),
    sceneOpacity: .10 + .90 * ease(Math.abs(progress - CHAPTER_STARTS[2]), 0, .065),
  };
}

export function scrollProgress({ pinned, storyTop, storyHeight, stickyHeight, canvasTop, canvasHeight, viewportHeight }) {
  if (pinned) return clampUnit(-storyTop / Math.max(storyHeight - stickyHeight, 1));
  const approach = viewportHeight * .64;
  const travel = Math.max(canvasHeight * .45 + viewportHeight * .50, 1);
  return clampUnit((approach - canvasTop) / travel);
}
