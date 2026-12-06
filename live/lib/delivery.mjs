export const STATUSES = {
  awaiting: "Awaiting evidence",
  review: "Ready for review",
  retake: "Retake requested",
  lab: "Lab follow-up",
  closed: "Closed",
};

export const ACTIONS = {
  create: "Delivery logged",
  evidence: "Photo and reading recorded",
  retake: "Retake requested",
  refer: "Lab follow-up opened",
  close: "Record closed",
};

export const NEXT_ACTIONS = {
  awaiting: ["evidence"],
  review: ["retake", "refer", "close"],
  retake: ["evidence", "refer"],
  lab: ["close"],
  closed: [],
};

export const MAX_PHOTO = 180_000;
export const EMPTY_LOG = { deliveries: [] };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const JPEG = /^\/9j\/[A-Za-z0-9+/]+={0,2}$/;
const NEXT_STATUS = { evidence: "review", retake: "retake", refer: "lab", close: "closed" };

export class DeliveryError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function field(value, label, max, required = true) {
  const cleaned = typeof value === "string" ? value.trim() : "";
  if ((required && !cleaned) || cleaned.length > max) {
    throw new DeliveryError(`${label} must have ${required ? "1 to" : "at most"} ${max} characters.`);
  }
  return cleaned;
}

function validateArrival(value, now) {
  if (typeof value !== "string" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value)) {
    throw new DeliveryError("Enter the arrival date and time.");
  }
  const time = new Date(value);
  if (!Number.isFinite(time.getTime()) || time.toISOString() !== value ||
      time.getTime() > new Date(now).getTime() + 300_000) {
    throw new DeliveryError("Enter a valid arrival time that is not in the future.");
  }
  return value;
}

function dueDate(value) {
  if (!value) return "";
  const date = typeof value === "string" && /^\d{4}-\d\d-\d\d$/.test(value) ? new Date(value) : null;
  if (!date || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new DeliveryError("Enter a valid due date.");
  }
  return value;
}

export function openFollowup(record) {
  if (record.status !== "retake" && record.status !== "lab") return null;
  return record.events.at(-1);
}

export function isOverdue(record, today) {
  const due = openFollowup(record)?.due;
  return Boolean(due && due < today);
}

export function applyDelivery(log, input, now = new Date().toISOString()) {
  if (!input || !Object.hasOwn(ACTIONS, input.action) ||
      !UUID.test(input.deliveryId || "") || !UUID.test(input.operationId || "")) {
    throw new DeliveryError("This delivery request is invalid.");
  }
  const { action, deliveryId, operationId } = input;
  const index = log.deliveries.findIndex((delivery) => delivery.id === deliveryId);
  const current = log.deliveries[index];
  if (current?.events.some((event) => event.id === operationId)) return log;

  const event = { id: operationId, action, at: now };
  if (action === "create") {
    if (current) throw new DeliveryError("This delivery already exists.", 409);
    if (log.deliveries.length >= 80) throw new DeliveryError("This log is full. Export it and start a new log.", 409);
    const reference = field(input.reference, "Delivery reference", 60);
    const site = field(input.site, "Delivery location", 100);
    const source = field(input.source, "Water source", 100, false);
    const arrival = validateArrival(input.arrival, now);
    return { deliveries: [{ id: deliveryId, reference, site, source, arrival,
      status: "awaiting", events: [event] }, ...log.deliveries] };
  }
  if (!current) throw new DeliveryError("Delivery not found.", 404);
  if (input.revision !== current.events.length) {
    throw new DeliveryError("This delivery changed. The log has been refreshed. Review it and try again.", 409);
  }
  if (!NEXT_ACTIONS[current.status].includes(action)) {
    throw new DeliveryError("This action is unavailable for the current status.", 409);
  }

  if (action === "evidence") {
    event.kit = field(input.kit, "Kit and parameter", 100);
    event.reading = field(input.reading, "Field reading", 80);
    event.note = field(input.note, "Evidence note", 500, false);
    if (typeof input.photo !== "string" || input.photo.length > MAX_PHOTO || !JPEG.test(input.photo)) {
      throw new DeliveryError("Attach a JPEG photo within the upload limit.");
    }
    event.photo = input.photo;
  } else {
    event.note = field(input.note, action === "close" ? "Outcome" : "Follow-up details", 500);
    if (action === "retake" || action === "refer") {
      event.assignee = field(input.assignee, "Responsible role", 60);
      event.due = dueDate(input.due);
    }
  }
  if (current.events.length >= 39 && action === "retake") {
    throw new DeliveryError("This history is full. Refer the record for follow-up or close it.", 409);
  }
  const deliveries = [...log.deliveries];
  deliveries[index] = { ...current, status: NEXT_STATUS[action], events: [...current.events, event] };
  return { deliveries };
}

export function logSummary(log) {
  return { deliveries: log.deliveries.map((record) => ({
    ...record,
    events: record.events.map(({ photo, ...event }) => ({ ...event, hasPhoto: Boolean(photo) })),
  })) };
}

export function demoLog() {
  return { deliveries: [
    { id: "00000000-0000-4000-8000-000000000001", reference: "DEMO-01", site: "Shivapur community tank", source: "Example filling point",
      arrival: "2026-01-14T02:50:00.000Z", status: "review", events: [
        { id: "demo-1-start", action: "create", at: "2026-01-14T02:51:00.000Z" },
        { id: "demo-1-evidence", action: "evidence", at: "2026-01-14T02:58:00.000Z",
          kit: "Practice card · fictional scale", reading: "Band A",
          note: "The full practice card is visible.", demoPhoto: "/pilot/test-01.png" },
      ] },
    { id: "00000000-0000-4000-8000-000000000002", reference: "DEMO-02", site: "Rampur school storage", source: "",
      arrival: "2026-01-14T04:20:00.000Z", status: "retake", events: [
        { id: "demo-2-start", action: "create", at: "2026-01-14T04:21:00.000Z" },
        { id: "demo-2-evidence", action: "evidence", at: "2026-01-14T04:29:00.000Z",
          kit: "Practice card · fictional scale", reading: "Unreadable",
          note: "The camera caught glare across the window." },
        { id: "demo-2-retake", action: "retake", at: "2026-01-14T04:33:00.000Z",
          assignee: "Field operator", due: "2026-01-15",
          note: "Capture another photo with the complete card in view." },
      ] },
  ] };
}
