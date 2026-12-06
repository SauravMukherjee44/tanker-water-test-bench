# Tanker Water Test Bench web application

The [Netlify app](https://tanker-water-test-bench.netlify.app/) presents the original Innodata Visual Task Factory pilot, cited research, and a training simulator. The Netlify build also includes an optional delivery log.

## Delivery log

Use **Open demo log** to walk through fictional deliveries. Use **Create private log** for a persistent workspace. Log a delivery, attach the kit photo and the observed reading, then record a review outcome or assign a retake or lab follow-up. Follow-up records can carry a responsible role and due date, with an overdue filter in the queue. Replacement photos and readings are stored as new events. The log exports its record and history as JSON, and each photo can be downloaded separately.

The private workspace uses a randomly generated shared access key. The key unlocks view and edit access on another device. Save it privately. The app remembers it on the current device until you lock the log or clear browser data. The app has no separate user accounts, identity verification, or email alerts. Log location and role labels can be entered without personal names.

Netlify Functions validate status transitions and use a site-wide Netlify Blobs store with strongly consistent reads and conditional writes. A SHA-256 digest of the access key identifies the workspace. Photos are resized and re-encoded in the browser before upload. The API returns photo bytes only on a separate authorized request. It keeps existing evidence with its original delivery and refuses stale review actions. Each workspace can hold up to 80 deliveries and approximately 12 MB of photo and log data. Save the JSON export and individual photos for a portable copy.

Field workers transcribe the reading. The delivery log does not interpret real kit images, calculate a concentration, or certify drinking-water safety. The workflow has been exercised with synthetic evidence.

## Simulator and benchmark

The Three.js walkthrough follows delivery, sample capture, and colour comparison, with scroll, chapter buttons and an alternative for reduced motion. The five guided scenarios send five 9 × 9 RGB patches in sample, A, B, C, D order to the stateless `POST /api/read` endpoint. The endpoint compares patches on the fictional practice card. The frontend holds the independent reference answer. `GET /api/health` checks that the reader endpoint is deployed.

The benchmark viewer uses the original 12 synthetic images and two recorded model responses per image. The model pilot and the pixel comparator use fictional bands.

## Develop and deploy

Use Node 24. From this `live` directory:

```sh
npm ci
node --test 'lib/*.test.mjs'
npm run build:netlify
netlify dev
```

The Netlify config defines the static Vite build and the Functions routes. To manually deploy to a linked Netlify project after building:

```sh
netlify deploy --prod --no-build
```

The existing Vinext/Cloudflare build uses `npm run dev` and `npm run build` for the simulator and benchmark viewer. The delivery log is enabled on the Netlify build.
