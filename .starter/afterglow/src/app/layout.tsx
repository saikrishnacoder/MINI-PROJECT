import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Afterglow — release analytics landing page",
  description: "A dark, motion-rich landing page for a product that lines up every deploy with the metrics that moved after it: a hero with a live release dashboard you can click through, a three-step setup, a bento of release diffs, alerts, funnels and replays, a full-width WebGL light trail, a wall of customer quotes, monthly and yearly plans, an FAQ and a closing call to action.",
};

export const viewport: Viewport = {
  colorScheme: "light",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
