import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "SengSQL – Practice SQL in your browser",
  description: "A simple browser-based SQL practice playground.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

