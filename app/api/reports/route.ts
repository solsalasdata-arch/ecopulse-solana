import { NextResponse } from "next/server";
import { CATEGORIES, isCategory, isSeverity } from "@/lib/categories";
import { approximateCoordinate, approximateReportLocation } from "@/lib/report-location";
import { apiResponse, jsonError, readJson } from "@/lib/server/http";
import { MAX_REPORT_BYTES, preparePhoto } from "@/lib/server/photo";
import { rateLimit } from "@/lib/server/rate-limit";
import { parseReportPage } from "@/lib/server/report-pagination";
import { createReport, findCitizenReportByHash, listReports, storeImage } from "@/lib/server/store";
import { parsePublicKey } from "@/lib/server/treasury";
import { verifyReport } from "@/lib/server/verify";
import { authorizeWallet } from "@/lib/server/wallet-auth";
import type { EcoReport } from "@/lib/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function GET(req: Request) {
  return apiResponse("GET /api/reports", async () => {
    await rateLimit(req, "reportFeed");
    const { reports, backend, nextCursor } = await listReports(parseReportPage(new URL(req.url)));
    return NextResponse.json({
      ok: true,
      backend,
      nextCursor,
      reports: reports.map((report) => ({ ...approximateReportLocation(report), imageUrl: report.source === "seed" ? report.imageUrl : null })),
    });
  });
}

export function POST(req: Request) {
  return apiResponse("POST /api/reports", () => publishReport(req));
}

async function publishReport(req: Request) {
  await rateLimit(req, "report");
  const { category, severity, description, lat, lng, gpsAccuracy, walletAddress, imageDataUrl, locationName, proof } = await readJson(req, MAX_REPORT_BYTES);

  if (!isCategory(category)) return jsonError(400, "Categoría inválida");
  if (!isSeverity(severity)) return jsonError(400, "Severidad inválida");
  if (typeof lat !== "number" || typeof lng !== "number" || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return jsonError(400, "Coordenadas inválidas");
  }
  const wallet = parsePublicKey(walletAddress);
  if (!wallet) return jsonError(400, "walletAddress inválida");
  const address = wallet.toBase58();
  await authorizeWallet(req, address, "report:create", null, proof);
  const desc = typeof description === "string" ? description.trim().slice(0, 280) : "";
  const photo = await preparePhoto(imageDataUrl);
  if (!photo) return jsonError(400, "Foto inválida (JPEG, PNG o WebP, máx. 3 MiB)");
  const { sha256: hash } = photo;
  const dup = await findCitizenReportByHash(hash);
  if (dup) return jsonError(409, "Esta imagen ya fue reportada (hash duplicado)", { reportId: dup.id });

  const id = crypto.randomUUID();
  const accuracy = typeof gpsAccuracy === "number" && Number.isFinite(gpsAccuracy) && gpsAccuracy >= 0 && gpsAccuracy <= 100_000
    ? Math.round(gpsAccuracy) : null;

  const publicLat = approximateCoordinate(lat);
  const publicLng = approximateCoordinate(lng);
  const location =
    typeof locationName === "string" && locationName.trim()
      ? locationName.trim().slice(0, 80)
      : `${publicLat}, ${publicLng}`;
  const verification = await verifyReport({
    category,
    severity,
    locationName: location,
    description: desc,
    lat,
    lng,
    sha256: hash,
    hasPhoto: true,
    gpsAccuracy: accuracy,
  });
  const image = await storeImage(id, photo.bytes);

  const report: EcoReport = {
    id,
    category,
    severity,
    title: `${CATEGORIES[category].label} reportado`,
    description: desc || "Reporte ciudadano sin descripción.",
    lat: publicLat,
    lng: publicLng,
    locationName: location,
    imageUrl: image.url,
    photoVerified: true,
    sha256: hash,
    walletAddress: address,
    trustScore: verification.trustScore,
    verificationSummary: verification.summary,
    verificationSource: verification.source,
    status: verification.status,
    confirmations: 0,
    confirmedBy: [],
    gpsAccuracy: accuracy,
    metrics: [
      { label: "Precisión GPS", value: accuracy != null ? `±${accuracy} m` : "Manual" },
      { label: "Evidencia", value: "Foto + SHA-256" },
      { label: "Verificación", value: verification.engine === "firecrawl" ? "Firecrawl" : "Heurística" },
    ],
    source: "citizen",
    createdAt: new Date().toISOString(),
    signature: null,
    explorerUrl: null,
    rewardLamports: 0,
  };

  const backend = await createReport(report);
  if (!backend) {
    await image.remove();
    return jsonError(409, "Esta imagen ya fue reportada (hash duplicado)");
  }
  return NextResponse.json({ ok: true, backend, report: backend === "supabase" ? { ...report, imageUrl: null } : report, verification }, { status: 201 });
}
