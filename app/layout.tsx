import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import "./globals.css";
import { RegisterSW } from "@/components/RegisterSW";

const sans = Inter({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const display = Space_Grotesk({ subsets: ["latin"], variable: "--font-display", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" });

export const metadata: Metadata = {
  title: "EcoPulse — Citizen DePIN for verified climate alerts on Solana",
  description:
    "Citizen DePIN: neighbors report wildfires, frosts, droughts and floods with AI-verified photo evidence anchored on Solana Devnet. Red ciudadana de alertas ambientales verificadas.",
  manifest: "/manifest.json",
  applicationName: "EcoPulse",
  appleWebApp: { capable: true, title: "EcoPulse", statusBarStyle: "black-translucent" },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#020617",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-AR" className={`${sans.variable} ${display.variable} ${mono.variable}`}>
      <body className="bg-slate-950 font-sans text-slate-100 antialiased">
        {children}
        <RegisterSW />
      </body>
    </html>
  );
}
