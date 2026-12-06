import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";
import { applyDelivery, EMPTY_LOG, isOverdue, logSummary } from "./delivery.mjs";

const NOW = "2026-05-11T05:00:00.000Z";
const PHOTO = "/9j/dGVzdA==";

function create() {
  const deliveryId = randomUUID();
  return applyDelivery(EMPTY_LOG, {
    action: "create", deliveryId, operationId: randomUUID(),
    reference: "T-14", site: "Community tank", arrival: NOW,
  }, NOW);
}

function step(log, action, fields = {}) {
  const [record] = log.deliveries;
  const input = { action, deliveryId: record.id, operationId: randomUUID(),
    revision: record.events.length, ...fields };
  return applyDelivery(log, input, NOW);
}

const evidence = { kit: "Example meter", reading: "Observed value", photo: PHOTO };
const followup = { note: "Take a sharper photo", assignee: "Operator", due: "2026-05-12" };

test("preserves original evidence through a retake and points to the current next action", () => {
  let log = step(create(), "evidence", evidence);
  log = step(log, "retake", followup);
  assert.equal(isOverdue(log.deliveries[0], "2026-05-12"), false);
  assert.equal(isOverdue(log.deliveries[0], "2026-05-13"), true);
  log = step(log, "evidence", { ...evidence, reading: "Replacement reading" });
  const [record] = log.deliveries;
  assert.equal(isOverdue(record, "2026-05-13"), false);
  assert.equal(record.status, "review");
  assert.deepEqual(record.events.filter(({ photo }) => photo).map(({ reading }) => reading),
    ["Observed value", "Replacement reading"]);
  const [summarized] = logSummary(log).deliveries;
  assert.ok(summarized.events[1].hasPhoto);
  assert.ok(!("photo" in summarized.events[1]));
});

test("requires evidence and an assigned role before their respective transitions", () => {
  const log = create();
  assert.throws(() => step(log, "close", { note: "Premature closure" }), { status: 409 });
  assert.throws(() => step(log, "evidence", { kit: "Example", reading: "Value" }), { status: 400 });
  const inReview = step(log, "evidence", evidence);
  assert.throws(() => step(inReview, "retake", { note: followup.note }), { status: 400 });
  assert.throws(() => step(inReview, "refer", { ...followup, due: "2026-02-30" }), { status: 400 });
});

test("makes exact retries idempotent and rejects stale review actions", () => {
  const log = create();
  const [record] = log.deliveries;
  const input = { action: "evidence", deliveryId: record.id, operationId: randomUUID(), revision: 1, ...evidence };
  const inReview = applyDelivery(log, input, NOW);
  assert.equal(applyDelivery(inReview, input, NOW), inReview);
  assert.throws(() => step(inReview, "close", { revision: 1, note: "Stale closure" }), { status: 409 });
  const referred = step(inReview, "refer", { ...followup, note: "Request a lab check" });
  const closed = step(referred, "close", { note: "Lab reference attached in register" });
  assert.equal(closed.deliveries[0].status, "closed");
  assert.throws(() => step(closed, "evidence", evidence), { status: 409 });
});
