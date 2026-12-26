import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sursolid | Care Message Assistant",
  description: "Turn care updates into clear, reviewable next steps."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
