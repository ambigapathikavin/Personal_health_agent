import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { AppToaster } from "@/components/toaster";
import { ServiceWorkerRegistration } from "@/components/service-worker";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Kavin Health OS — Your health, in context",
  description: "A private personal health workspace for activity, sleep, food, workouts, habits, goals and thoughtful AI coaching.",
  applicationName: "Kavin Health OS",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Kavin Health",
  },
  formatDetection: { telephone: false },
  openGraph: {
    title: "Kavin Health OS",
    description: "Your personal health, in context.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#080b0b",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full">{children}<ServiceWorkerRegistration /><AppToaster /></body>
    </html>
  );
}
