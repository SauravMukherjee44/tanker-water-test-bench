import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const path = (relative) => fileURLToPath(new URL(relative, import.meta.url));

export default defineConfig({
  root: path("./netlify-web"),
  publicDir: path("./public"),
  plugins: [react()],
  build: { outDir: path("./dist-netlify"), emptyOutDir: true },
});
