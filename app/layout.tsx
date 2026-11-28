import type { Metadata, Viewport } from "next";
import "./globals.css";
import { RegisterSW } from "@/components/RegisterSW";

export const metadata: Metadata = {
  title: "EcoPulse — Red ciudadana de alertas ambientales",
  description: "PWA DePIN ambiental: reportá incendios, heladas, sequías e inundaciones con evidencia anclada en Solana Devnet.",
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
    <html lang="es-AR">
      <body className="bg-slate-950 font-sans text-slate-100 antialiased">
        {children}
        <RegisterSW />
      </body>
    </html>
  );
}
