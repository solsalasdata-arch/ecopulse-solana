import { NextResponse } from "next/server";
import { CATEGORIES, isCategory, isSeverity } from "@/lib/categories";
import { jsonError } from "@/lib/server/http";
import { findCitizenReportByHash, listReports, saveReport, storeImage } from "@/lib/server/store";
import { parsePublicKey } from "@/lib/server/treasury";
import { verifyReport } from "@/lib/server/verify";
import type { EcoReport } from "@/lib/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

export async function GET() {
  const { reports, backend } = await listReports();
  return NextResponse.json({ ok: true, backend, reports });
}

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return jsonError(400, "JSON inválido");
  }

  const { category, severity, description, lat, lng, gpsAccuracy, sha256, walletAddress, imageDataUrl, locationName } = body;

  if (!isCategory(category)) return jsonError(400, "Categoría inválida");
  if (!isSeverity(severity)) return jsonError(400, "Severidad inválida");
  if (typeof lat !== "number" || typeof lng !== "number" || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return jsonError(400, "Coordenadas inválidas");
  }
  if (typeof sha256 !== "string" || !/^[a-f0-9]{64}$/i.test(sha256)) return jsonError(400, "Hash SHA-256 inválido");
  const wallet = parsePublicKey(walletAddress);
  if (!wallet) return jsonError(400, "walletAddress inválida");
  const desc = typeof description === "string" ? description.trim().slice(0, 280) : "";
  if (imageDataUrl != null && (typeof imageDataUrl !== "string" || !imageDataUrl.startsWith("data:image/"))) {
    return jsonError(400, "Imagen inválida");
  }
  if (typeof imageDataUrl === "string" && imageDataUrl.length * 0.75 > MAX_IMAGE_BYTES) {
    return jsonError(413, "Imagen demasiado grande (máx. 4 MB)");
  }

  const hash = sha256.toLowerCase();
  const dup = await findCitizenReportByHash(hash);
  if (dup) return jsonError(409, "Esta imagen ya fue reportada (hash duplicado)", { reportId: dup.id });

  const id = crypto.randomUUID();
  const accuracy = typeof gpsAccuracy === "number" && gpsAccuracy >= 0 ? Math.round(gpsAccuracy) : null;
  const imageUrl = typeof imageDataUrl === "string" ? await storeImage(id, imageDataUrl) : null;

  const location =
    typeof locationName === "string" && locationName.trim()
      ? locationName.trim().slice(0, 80)
      : `${lat.toFixed(3)}, ${lng.toFixed(3)}`;
  const verification = await verifyReport({
    category,
    severity,
    locationName: location,
    description: desc,
    lat,
    lng,
    sha256: hash,
    hasPhoto: !!imageUrl,
    gpsAccuracy: accuracy,
  });

  const report: EcoReport = {
    id,
    category,
    severity,
    title: `${CATEGORIES[category].label} reportado`,
    description: desc || "Reporte ciudadano sin descripción.",
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
    locationName: location,
    imageUrl,
    sha256: hash,
    walletAddress: wallet.toBase58(),
    trustScore: verification.trustScore,
    verificationSummary: verification.summary,
    verificationSource: verification.source,
    status: verification.status,
    confirmations: 0,
    confirmedBy: [],
    gpsAccuracy: accuracy,
    metrics: [
      { label: "Precisión GPS", value: accuracy != null ? `±${accuracy} m` : "Manual" },
      { label: "Evidencia", value: imageUrl ? "Foto + SHA-256" : "Solo hash" },
      { label: "Verificación", value: verification.engine === "firecrawl" ? "Firecrawl" : "Heurística" },
    ],
    source: "citizen",
    createdAt: new Date().toISOString(),
    signature: null,
    explorerUrl: null,
    rewardLamports: 0,
  };

  const backend = await saveReport(report);
  return NextResponse.json({ ok: true, backend, report, verification }, { status: 201 });
}
