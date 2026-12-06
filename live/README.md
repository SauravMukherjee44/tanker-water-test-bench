# Tanker Water Test Bench web application

A public simulator for the Innodata Visual Task Factory project. The Three.js walkthrough moves with scrolling through delivery, sample capture, and colour comparison. Chapter buttons provide direct access, and the manual controls remain available with reduced motion enabled. Five guided scenarios lead into the live reader before the saved GPT pilot results. The frontend creates training cards with lighting and evidence controls. The deployed reader receives five small RGB patches from the rendered image and returns a band or a retake with a reason. The independent synthetic reference answer stays in the frontend and is used to verify the response. The server does not receive a scene ID, simulated band, expected answer, photo, or user identity for inference.

The benchmark viewer displays the original 12 synthetic images and two saved GPT responses per image. The live comparator uses colour-distance and visibility checks for this constructed layout. It provides image-reading feedback for fictional practice bands.

## Run locally

Use Node 22.13+.

```sh
npm run install:ci
npm run dev -- --host 127.0.0.1
node --test lib/reader.test.mjs
```

The server exposes a health check at `/api/health` and a binary patch reader at `POST /api/read`. A request contains five 9 × 9 RGB patches in sample, A, B, C, D order. The UI builds the patches from canvas pixels. Inference is stateless and returns a JSON decision. Everything runs within the deployed frontend and Worker API, with no hosted model token or database needed.
