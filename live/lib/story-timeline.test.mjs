import test from "node:test";
import assert from "node:assert/strict";
import { CHAPTER_STOPS, scrollProgress, storyFrame } from "./story-timeline.mjs";

test("the tanker parks before sampling, then the camera switches to comparison", () => {
  const [arrive, collect, compare] = CHAPTER_STOPS.map(storyFrame);
  assert.deepEqual([arrive.step, collect.step, compare.step], [0, 1, 2]);
  assert.equal(arrive.drive, 0);
  assert.ok(storyFrame(.2).drive > 0 && storyFrame(.2).drive < 1);
  assert.equal(collect.drive, 1);
  assert.ok(collect.fill > 0 && collect.fill < 1);
  assert.equal(compare.fill, 1);
  const travel = [0, .2, .54, .95, .54, .2, 0].map(storyFrame);
  assert.deepEqual(travel, [...travel].reverse());
  assert.ok(storyFrame(.73).sceneOpacity < .15);
});

test("desktop and mobile progress reverse directly with viewport movement", () => {
  const desktop = { pinned: true, storyHeight: 1650, stickyHeight: 750 };
  assert.deepEqual([0, -450, -900, -450, 0].map(storyTop => scrollProgress({ ...desktop, storyTop })),
    [0, .5, 1, .5, 0]);
  const phone = { pinned: false, viewportHeight: 800, canvasHeight: 300 };
  const start = scrollProgress({ ...phone, canvasTop: 600 });
  const arrived = scrollProgress({ ...phone, canvasTop: 150 });
  const end = scrollProgress({ ...phone, canvasTop: -100 });
  assert.equal(start, 0);
  assert.ok(arrived > 0 && arrived < 1);
  assert.equal(end, 1);
});
