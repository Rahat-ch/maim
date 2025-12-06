import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "MAIM - Millennial American Instant Messenger",
  description: "Nostalgic AIM-style instant messenger. Chat with friends like it's 1999.",
  openGraph: {
    title: "MAIM - Millennial American Instant Messenger",
    description: "Nostalgic AIM-style instant messenger. Chat with friends like it's 1999.",
    images: ["/og-image.png"],
  },
  twitter: {
    card: "summary_large_image",
    title: "MAIM",
    description: "Nostalgic AIM-style instant messenger",
    images: ["/og-image.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
