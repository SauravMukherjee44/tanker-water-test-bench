import { createHash, randomBytes } from "node:crypto";
import { getStore } from "@netlify/blobs";
import { applyDelivery, DeliveryError, EMPTY_LOG, logSummary, MAX_PHOTO } from "../../lib/delivery.mjs";

const HEADERS = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
const TOKEN = /^[0-9a-f]{64}$/;
const MAX_REQUEST = MAX_PHOTO + 16_000;
const MAX_LOG = 12_000_000;

function reply(data, status = 200) {
  return Response.json(data, { status, headers: HEADERS });
}

function keyFor(token) {
  return createHash("sha256").update(token).digest("hex");
}

async function readOperation(request) {
  const stream = request.body?.getReader();
  if (!stream) throw new DeliveryError("Send a delivery operation.");
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await stream.read();
      if (done) break;
      size += value.length;
      if (size > MAX_REQUEST) {
        await stream.cancel();
        throw new DeliveryError("This upload is too large.", 413);
      }
      chunks.push(value);
    }
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch (error) {
    if (error instanceof DeliveryError) throw error;
    throw new DeliveryError("This delivery request could not be read.");
  } finally {
    stream.releaseLock();
  }
}

export default async (request) => {
  try {
    const url = new URL(request.url);
    if (request.method === "POST") {
      if (url.searchParams.get("start") !== "1") return reply({ error: "Unknown operation." }, 400);
      if (!request.headers.get("content-type")?.startsWith("application/json")) {
        return reply({ error: "Send a JSON workspace request." }, 415);
      }
      const token = randomBytes(32).toString("hex");
      const store = getStore({ name: "tanker-delivery-v1", consistency: "strong" });
      await store.setJSON(keyFor(token), EMPTY_LOG, { onlyIfNew: true });
      return reply({ token, ...EMPTY_LOG }, 201);
    }

    if (request.method !== "GET" && request.method !== "PATCH") {
      return reply({ error: "Method unavailable." }, 405);
    }
    const token = request.headers.get("authorization")?.slice(7);
    if (!request.headers.get("authorization")?.startsWith("Bearer ") || !TOKEN.test(token || "")) {
      return reply({ error: "Open the log with its access key." }, 401);
    }
    const store = getStore({ name: "tanker-delivery-v1", consistency: "strong" });
    const key = keyFor(token);

    if (request.method === "GET") {
      const log = await store.get(key, { type: "json" });
      if (!log) return reply({ error: "This access key could not be opened." }, 404);
      if (!url.searchParams.has("photo")) return reply(logSummary(log));
      const record = log.deliveries.find(({ id }) => id === url.searchParams.get("delivery"));
      const event = record?.events.find(({ id }) => id === url.searchParams.get("photo"));
      if (!event?.photo) return reply({ error: "Photo not found." }, 404);
      return new Response(Buffer.from(event.photo, "base64"), {
        headers: { ...HEADERS, "Content-Type": "image/jpeg", "Content-Disposition": "inline" },
      });
    }

    if (!request.headers.get("content-type")?.startsWith("application/json")) {
      return reply({ error: "Send a JSON delivery operation." }, 415);
    }
    const input = await readOperation(request);
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const snapshot = await store.getWithMetadata(key, { type: "json" });
      if (!snapshot) return reply({ error: "This access key could not be opened." }, 404);
      const next = applyDelivery(snapshot.data, input);
      if (next === snapshot.data) return reply(logSummary(next));
      if (Buffer.byteLength(JSON.stringify(next)) > MAX_LOG && input.action === "evidence") {
        return reply({ error: "The log has reached its photo storage limit. Export the log and start a new workspace." }, 413);
      }
      const write = await store.setJSON(key, next, { onlyIfMatch: snapshot.etag });
      if (write.modified) return reply(logSummary(next));
    }
    return reply({ error: "Another update just finished. Review the refreshed log and retry." }, 409);
  } catch (error) {
    if (error instanceof DeliveryError) return reply({ error: error.message }, error.status);
    return reply({ error: "The delivery log is temporarily unavailable. Try again." }, 503);
  }
};
