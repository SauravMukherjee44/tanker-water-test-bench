import { IMAGE_BYTES, readCard } from "../../../lib/reader.mjs";

export async function POST(request: Request) {
  if (request.headers.get("content-type") !== "application/octet-stream" || !request.body) {
    return Response.json({ error: "Send the five sampled RGB patches." }, { status: 415 });
  }
  const stream = request.body.getReader();
  const pixels = new Uint8Array(IMAGE_BYTES);
  let offset = 0;
  try {
    while (true) {
      const { done, value } = await stream.read();
      if (done) break;
      if (offset + value.length > IMAGE_BYTES) {
        await stream.cancel();
        return Response.json({ error: "The image patches have the wrong size." }, { status: 400 });
      }
      pixels.set(value, offset);
      offset += value.length;
    }
  } catch {
    return Response.json({ error: "The image patches could not be read." }, { status: 400 });
  } finally {
    stream.releaseLock();
  }
  if (offset !== IMAGE_BYTES) {
    return Response.json({ error: "The image patches have the wrong size." }, { status: 400 });
  }
  return Response.json(readCard(pixels), { headers: { "Cache-Control": "no-store" } });
}
