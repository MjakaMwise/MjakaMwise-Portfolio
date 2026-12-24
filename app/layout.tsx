import type { Metadata } from "next";
import { Anybody, Instrument_Sans, Martian_Mono } from "next/font/google";
import { site } from "@/lib/site";
import { storyScript } from "@/lib/story";
import "./globals.css";

const display = Anybody({
  variable: "--font-anybody",
  subsets: ["latin"],
  axes: ["wdth"],
});

const body = Instrument_Sans({
  variable: "--font-instrument",
  subsets: ["latin"],
});

// The technical voice: labels, readouts and anything measured.
const mono = Martian_Mono({
  variable: "--font-martian",
  subsets: ["latin"],
});

const title = `${site.name} | ${site.role}`;

export const metadata: Metadata = {
  title,
  description: site.description,
  openGraph: { title, description: site.description, type: "website" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // The script in the head switches the story layout on, which the server can't know to do.
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: storyScript }} />
      </head>
      <body className="antialiased">{children}</body>
    </html>
  );
}
