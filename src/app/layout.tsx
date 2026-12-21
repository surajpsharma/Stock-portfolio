import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TradeLedger AI — Trading journal",
  description: "A clear, secure trading journal for Indian markets.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
