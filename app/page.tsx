import type { Metadata } from "next";
import { Landing } from "@/components/landing/Landing";
import { SITE_URL } from "@/lib/site";

const title = "EcoPulse — Alertas ambientales ciudadanas";
const description = "Reportá incendios, heladas, sequías e inundaciones con evidencia fotográfica. Consultá el mapa y las alertas de EcoPulse.";
const image = `${SITE_URL}/landing/app-map.jpg`;
const imageAlt = "Mapa móvil de alertas ambientales de EcoPulse";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: SITE_URL },
  openGraph: {
    title, description, url: SITE_URL, siteName: "EcoPulse", locale: "es_AR", type: "website",
    images: [{ url: image, width: 780, height: 1688, alt: imageAlt }],
  },
  twitter: { card: "summary_large_image", title, description, images: [{ url: image, alt: imageAlt }] },
};

export default function Home() {
  return <Landing />;
}
