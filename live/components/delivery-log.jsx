"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDownToLine, ArrowRight, Camera, ClipboardList, History, KeyRound, LockKeyhole, Plus } from "lucide-react";
import { ACTIONS, applyDelivery, demoLog, EMPTY_LOG, isOverdue, logSummary, MAX_PHOTO, NEXT_ACTIONS, openFollowup, STATUSES } from "../lib/delivery.mjs";

const KEY = "tanker-bench-access-v1";
const API = "/api/delivery";
const BUTTONS = {
  evidence: "Add test evidence",
  retake: "Request a retake",
  refer: "Refer to a lab",
  close: "Close record",
};
const FORMAT = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" });

function dateLabel(value) {
  return FORMAT.format(new Date(value));
}

function currentLocalTime() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

async function api(token, options = {}) {
  const { method = "GET", input, query = "" } = options;
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  if (input || method === "POST") headers["Content-Type"] = "application/json";
  const response = await fetch(API + query, { method, headers, body: input && JSON.stringify(input), cache: "no-store" });
  if (response.ok && query.startsWith("?photo=")) return response.blob();
  const payload = await response.json();
  if (!response.ok) {
    const error = new Error(payload.error || "The log could not be loaded.");
    error.status = response.status;
    throw error;
  }
  return payload;
}

function download(filename, blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function jpegFrom(file) {
  if (!file?.size) throw new Error("Choose a photo of the kit.");
  if (file.size > 16_000_000) throw new Error("Choose a photo smaller than 16 MB.");
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode().catch(() => { throw new Error("Choose a readable JPEG, PNG, or WebP photo."); });
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    for (const limit of [1280, 1024, 800, 640]) {
      const scale = Math.min(1, limit / Math.max(image.naturalWidth, image.naturalHeight));
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const photo = canvas.toDataURL("image/jpeg", 0.76).split(",")[1];
      if (photo && photo.length <= MAX_PHOTO) return photo;
    }
    throw new Error("This photo is too large. Crop to the kit and try again.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

function Status({ value }) {
  return <span className={`deliveryStatus status-${value}`}><i aria-hidden="true" />{STATUSES[value]}</span>;
}

function DeliveryForm({ action, mode, busy, onCancel, onSave }) {
  const [sample, setSample] = useState(false);
  const [initialArrival] = useState(currentLocalTime);
  const isCreate = action === "create";
  const isEvidence = action === "evidence";
  return <form className="deliveryForm" onSubmit={(event) => {
    event.preventDefault();
    onSave(action, new FormData(event.currentTarget), sample);
  }}>
    <h3>{isCreate ? "Log a delivery" : BUTTONS[action]}</h3>
    <fieldset disabled={busy}>
      {isCreate && <div className="deliveryFields">
        <label>Delivery reference<input name="reference" required maxLength={60} placeholder="e.g. TNK-014" /></label>
        <label>Delivery location<input name="site" required maxLength={100} placeholder="e.g. Community storage tank" /></label>
        <label>Arrival time<input name="arrival" type="datetime-local" defaultValue={initialArrival} required /></label>
        <label>Water source <small>Optional</small><input name="source" maxLength={100} placeholder="e.g. Filling station" /></label>
      </div>}
      {isEvidence && <div className="deliveryFields">
        <label>Kit and parameter<input name="kit" required maxLength={100} key={String(sample)} defaultValue={sample ? "Practice card · fictional scale" : ""}
          placeholder="e.g. Kit name and parameter on the label" /></label>
        <label>Observed reading<input name="reading" required maxLength={80} key={`reading-${sample}`} defaultValue={sample ? "Band A" : ""}
          placeholder="Copy the reading and units from the kit" /></label>
        <label className="deliveryWide"><span><Camera size={16} aria-hidden="true" /> Photo of the kit</span>
          {sample ? <span className="deliverySampleSelected">Practice photo selected</span> : <input type="file" name="photo" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" required />}
        </label>
        {mode === "demo" && <button type="button" className="textButton deliveryWide" onClick={() => setSample(!sample)}>{sample ? "Choose my own photo" : "Use a practice photo"}</button>}
        <label className="deliveryWide">Evidence note <small>Optional</small><textarea name="note" maxLength={500} rows={2} placeholder="e.g. Reading transcribed at the time shown on the kit." /></label>
      </div>}
      {!isCreate && !isEvidence && <div className="deliveryFields">
        {action !== "close" && <>
          <label>Responsible role<input name="assignee" required maxLength={60} placeholder="e.g. Field operator" /></label>
          <label>Due date <small>Optional</small><input name="due" type="date" /></label>
        </>}
        <label className="deliveryWide">
          {action === "close" ? "Outcome" : action === "retake" ? "What should be photographed again?" : "What should the lab follow up on?"}
          <textarea name="note" maxLength={500} required rows={3} placeholder={action === "close" ? "Record the review outcome or lab reference." : "Leave clear instructions for the next person."} />
        </label>
      </div>}
      <div className="deliveryButtons">
        <button className="primaryButton" type="submit">{busy ? "Saving…" : isCreate ? "Save delivery" : isEvidence ? "Save evidence" : BUTTONS[action]}</button>
        <button type="button" className="textButton" onClick={onCancel}>Cancel</button>
      </div>
    </fieldset>
  </form>;
}

export function DeliveryLog() {
  const [mode, setMode] = useState("landing");
  const [token, setToken] = useState("");
  const [log, setLog] = useState(EMPTY_LOG);
  const [selected, setSelected] = useState("");
  const [filter, setFilter] = useState("all");
  const [action, setAction] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [photo, setPhoto] = useState(null);
  const [reopenKey, setReopenKey] = useState("");
  const panel = useRef(null);
  const pendingOperation = useRef(null);

  useEffect(() => {
    let active = true;
    let saved;
    try { saved = localStorage.getItem(KEY); } catch { return; }
    if (!saved) return;
    setBusy(true);
    api(saved).then((data) => {
      if (!active) return;
      setToken(saved);
      setLog(data);
      setSelected(data.deliveries[0]?.id || "");
      setMode("private");
    }).catch((failure) => {
      if (!active) return;
      setError(failure.message);
      if (failure.status === 401 || failure.status === 404) {
        try { localStorage.removeItem(KEY); } catch {}
      }
    }).finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => () => { if (photo?.object) URL.revokeObjectURL(photo.url); }, [photo]);

  const records = log.deliveries;
  const today = currentLocalTime().slice(0, 10);
  const overdue = records.filter((delivery) => isOverdue(delivery, today)).length;
  const visible = records.filter((delivery) =>
    filter === "all" || delivery.status === filter || (filter === "overdue" && isOverdue(delivery, today)));
  const record = visible.find((delivery) => delivery.id === selected) || visible[0];
  const followup = record && openFollowup(record);
  const awaiting = records.filter(({ status }) => status === "awaiting" || status === "retake").length;
  const reviewing = records.filter(({ status }) => status === "review" || status === "lab").length;

  function clearFeedback() {
    setError("");
    setMessage("");
  }

  function openDemo() {
    const demo = demoLog();
    setLog(demo);
    setSelected(demo.deliveries[0].id);
    setFilter("all");
    setAction("");
    clearFeedback();
    setMode("demo");
  }

  async function openPrivate(create) {
    setBusy(true);
    clearFeedback();
    const access = reopenKey.trim().toLowerCase();
    try {
      const data = create ? await api("", { method: "POST", query: "?start=1" }) : await api(access);
      const nextToken = data.token || access;
      try { localStorage.setItem(KEY, nextToken); } catch {}
      setToken(nextToken);
      setReopenKey("");
      setLog({ deliveries: data.deliveries });
      setSelected(data.deliveries[0]?.id || "");
      setFilter("all");
      setAction("");
      setShowKey(create);
      setMode("private");
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  function exit() {
    if (mode === "private") {
      try { localStorage.removeItem(KEY); } catch {}
    }
    setMode("landing");
    setToken("");
    setLog(EMPTY_LOG);
    setFilter("all");
    setSelected("");
    setAction("");
    setPhoto(null);
    setShowKey(false);
    pendingOperation.current = null;
    clearFeedback();
  }

  async function save(eventAction, form, sample) {
    setBusy(true);
    clearFeedback();
    try {
      const fields = Object.fromEntries(form);
      const input = {
        ...fields, action: eventAction,
        deliveryId: eventAction === "create" ? null : record.id,
        revision: eventAction === "create" ? null : record.events.length,
      };
      if (eventAction === "create") {
        const arrival = new Date(fields.arrival);
        if (!Number.isFinite(arrival.getTime())) throw new Error("Enter the arrival date and time.");
        input.arrival = arrival.toISOString();
      }
      if (eventAction === "evidence") {
        let file = fields.photo;
        if (sample) {
          const response = await fetch("/pilot/test-01.png");
          if (!response.ok) throw new Error("The practice photo could not be loaded.");
          file = await response.blob();
        }
        input.photo = await jpegFrom(file);
      }
      const signature = JSON.stringify(input);
      if (pendingOperation.current?.signature !== signature) {
        pendingOperation.current = { signature, operationId: crypto.randomUUID(), deliveryId: input.deliveryId || crypto.randomUUID() };
      }
      input.operationId = pendingOperation.current.operationId;
      input.deliveryId = pendingOperation.current.deliveryId;
      const updated = mode === "demo" ? applyDelivery(log, input) : await api(token, { method: "PATCH", input });
      pendingOperation.current = null;
      setLog(updated);
      setSelected(input.deliveryId);
      setFilter("all");
      setAction("");
      setPhoto(null);
      setMessage(ACTIONS[eventAction] + ".");
    } catch (failure) {
      setError(failure.message);
      if (mode === "private" && failure.status === 409) {
        try { setLog(await api(token)); } catch {}
      }
    } finally {
      setBusy(false);
    }
  }

  async function openPhoto(event) {
    clearFeedback();
    try {
      if (event.demoPhoto) setPhoto({ url: event.demoPhoto, id: event.id });
      else if (event.photo) setPhoto({ url: "data:image/jpeg;base64," + event.photo, id: event.id });
      else {
        const blob = await api(token, { query: `?photo=${event.id}&delivery=${record.id}` });
        setPhoto({ url: URL.createObjectURL(blob), object: true, id: event.id });
      }
    } catch (failure) {
      setError(failure.message);
    }
  }

  function exportLog() {
    const data = mode === "demo" ? logSummary(log) : log;
    download("tanker-delivery-log.json", new Blob([JSON.stringify({
      workspace: mode, exportedAt: new Date().toISOString(), ...data,
    }, null, 2)], { type: "application/json" }));
  }

  function startAction(next) {
    setAction(next);
    pendingOperation.current = null;
    setPhoto(null);
    clearFeedback();
    requestAnimationFrame(() => panel.current?.scrollIntoView({ block: "nearest" }));
  }

  return <section id="delivery" className="deliverySection" aria-labelledby="delivery-title">
    <div className="labIntro">
      <div><p className="eyebrow">Field operations</p><h2 id="delivery-title">Tanker delivery log</h2></div>
      <p>Give every tanker arrival a record. Keep the kit photo, field reading and follow-up together.</p>
    </div>
    {mode === "landing" ? <div className="deliveryEntry">
      <article>
        <span className="deliveryIcon"><ClipboardList size={24} aria-hidden="true" /></span>
        <h3>Try the demo log</h3>
        <p>Review two example deliveries. Request a retake, add a replacement photo or record an outcome. Demo changes reset when you reload or exit.</p>
        <button className="subtleButton" type="button" disabled={busy} onClick={openDemo}>Open demo log <ArrowRight size={16} aria-hidden="true" /></button>
      </article>
      <article>
        <span className="deliveryIcon"><LockKeyhole size={24} aria-hidden="true" /></span>
        <h3>Start a private field log</h3>
        <p>Create a persistent log for your delivery point. Keep its access key to reopen it on another device. Anyone with the key can view and edit the log.</p>
        <button className="primaryButton" type="button" disabled={busy} onClick={() => openPrivate(true)}>Create private log <ArrowRight size={16} aria-hidden="true" /></button>
        <details className="deliveryReopen"><summary>Open an existing log</summary>
          <form onSubmit={(event) => { event.preventDefault(); openPrivate(false); }}>
            <label>Access key<input type="password" value={reopenKey} onChange={(event) => setReopenKey(event.target.value)} required autoComplete="off" spellCheck={false} /></label>
            <button type="submit" className="subtleButton" disabled={busy}>Open log</button>
          </form>
        </details>
      </article>
    </div> : <div className="deliveryWorkspace">
      <div className="deliveryToolbar">
        <div><p className="eyebrow">{mode === "private" ? "Private workspace" : "Practice workspace"}</p>
          <p className="deliveryTally">{records.length} deliveries <span>·</span> {awaiting} need evidence <span>·</span> {reviewing} in review or follow-up{overdue > 0 && <> <span>·</span> {overdue} overdue</>}</p></div>
        <button className="primaryButton" type="button" disabled={busy} onClick={() => startAction("create")}><Plus size={18} aria-hidden="true" /> Log delivery</button>
      </div>
      <div className="deliveryUtilities">
        {mode === "private" && <button className="textButton" disabled={busy} type="button" aria-expanded={showKey} onClick={() => setShowKey(!showKey)}><KeyRound size={16} aria-hidden="true" /> {showKey ? "Hide access key" : "Show access key"}</button>}
        <button className="textButton" type="button" onClick={exportLog}><ArrowDownToLine size={16} aria-hidden="true" /> Export log (JSON)</button>
        <button className="textButton deliveryExit" type="button" disabled={busy} onClick={exit}>{mode === "private" ? "Lock log on this device" : "Exit demo"}</button>
      </div>
      {showKey && mode === "private" && <div className="deliveryKey">
        <p>Save this key somewhere private. You’ll need it to reopen the log after locking it or clearing browser data.</p>
        <div><input value={token} readOnly aria-label="Private log access key" spellCheck={false} onFocus={(event) => event.target.select()} />
          <button className="subtleButton" type="button" onClick={async () => {
            try { await navigator.clipboard.writeText(token); setMessage("Access key copied."); }
            catch { setMessage("Select the access key to copy it."); }
          }}>Copy key</button></div>
      </div>}
      <div className="deliveryGrid">
        <aside className="deliveryQueue" aria-label="Delivery queue">
          <label>Filter by status<select value={filter} disabled={busy} onChange={(event) => { setFilter(event.target.value); setAction(""); setPhoto(null); clearFeedback(); }}>
            <option value="all">All deliveries</option>
            <option value="overdue">Overdue follow-up</option>
            {Object.entries(STATUSES).map(([value, title]) => <option key={value} value={value}>{title}</option>)}
          </select></label>
          {visible.length === 0 && <p className="deliveryEmpty">{records.length ? "No deliveries at this status." : "Your delivery queue is empty."}</p>}
          {visible.map((delivery) => <button key={delivery.id} type="button" aria-pressed={delivery.id === record?.id} disabled={busy}
            onClick={() => { setSelected(delivery.id); setAction(""); setPhoto(null); clearFeedback(); }}>
            <strong>{delivery.reference}</strong><span>{delivery.site}</span><Status value={delivery.status} />
          </button>)}
        </aside>
        <div className="deliveryPanel" ref={panel}>
          {message && <p className="deliveryFeedback" role="status">{message}</p>}
          {error && <p className="deliveryFeedback deliveryError" role="alert">{error}</p>}
          {action === "create" ? <DeliveryForm key="create" action="create" mode={mode} busy={busy} onCancel={() => { setAction(""); clearFeedback(); }} onSave={save} />
          : record ? <article>
            <div className="deliveryRecordHeading">
              <div><h3>{record.site}</h3><p>{record.reference} · {dateLabel(record.arrival)}</p>{record.source && <p>Source · {record.source}</p>}</div>
              <Status value={record.status} />
            </div>
            {followup && <div className="deliveryFollowup">
              <strong>{isOverdue(record, today) ? "Overdue follow-up" : "Open follow-up"}</strong>
              <p>{followup.assignee}{followup.assignee && followup.due && " · "}{followup.due && <>Due <time dateTime={followup.due}>{followup.due}</time></>}</p>
            </div>}
            {action ? <DeliveryForm key={`${record.id}-${action}`} action={action} mode={mode} busy={busy} onCancel={() => { setAction(""); clearFeedback(); }} onSave={save} />
              : NEXT_ACTIONS[record.status].length > 0 && <div className="deliveryButtons">
                {NEXT_ACTIONS[record.status].map((option, index) => <button key={option} type="button" disabled={busy} className={index === 0 ? "primaryButton" : "subtleButton"} onClick={() => startAction(option)}>{BUTTONS[option]}</button>)}
              </div>}
            <h4><History size={17} aria-hidden="true" /> Delivery history</h4>
            <ol className="deliveryHistory">
              {[...record.events].reverse().map((event) => <li key={event.id}>
                <div><strong>{ACTIONS[event.action]}</strong><time dateTime={event.at}>{dateLabel(event.at)}</time></div>
                {event.kit && <p><strong>{event.reading}</strong> · {event.kit}</p>}
                {event.note && <p>{event.note}</p>}
                {event.assignee && <p>{event.assignee}{event.due && <> · Due <time dateTime={event.due}>{event.due}</time></>}</p>}
                {(event.hasPhoto || event.demoPhoto || event.photo) && <button className="textButton" type="button" aria-expanded={photo?.id === event.id}
                  onClick={() => photo?.id === event.id ? setPhoto(null) : openPhoto(event)}><Camera size={15} aria-hidden="true" /> {photo?.id === event.id ? "Hide photo" : "View evidence photo"}</button>}
                {photo?.id === event.id && <figure>
                  <img src={photo.url} alt="Recorded test-kit evidence" />
                  <a className="textButton" href={photo.url} download={`evidence-${event.id}.${event.demoPhoto ? "png" : "jpg"}`}>Download photo</a>
                </figure>}
              </li>)}
            </ol>
          </article> : <div className="deliveryBlank"><ClipboardList size={35} aria-hidden="true" /><h3>{records.length ? "No matching deliveries" : "Log your first delivery"}</h3>
            <p>{records.length ? "Choose another status to view more records." : "Start with the arrival details. You can attach a photo and enter the kit reading when ready."}</p>
            {!records.length && <button className="subtleButton" type="button" disabled={busy} onClick={() => startAction("create")}>Log delivery</button>}</div>}
        </div>
      </div>
    </div>}
    {busy && mode === "landing" && <p className="deliveryFeedback" role="status">Opening log…</p>}
    {mode === "landing" && error && <p className="deliveryFeedback deliveryError" role="alert">{error}</p>}
    <p className="deliveryScope">Field readings are entered by the person using the kit. The log records evidence and follow-up decisions. It does not assess drinking-water safety.</p>
  </section>;
}
