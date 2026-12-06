import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Tanker Water Test Bench",
  description: "Inspect the Innodata benchmark for tanker water test cards, recorded model results, and an interactive simulator.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
