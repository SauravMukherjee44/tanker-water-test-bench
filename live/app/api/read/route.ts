import { readerResponse } from "../../../lib/reader-response.mjs";

export async function POST(request: Request) {
  return readerResponse(request);
}
