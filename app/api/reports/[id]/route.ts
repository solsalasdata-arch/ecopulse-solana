import { NextResponse } from "next/server";
import { apiResponse, isUuid, jsonError } from "@/lib/server/http";
import { getReport } from "@/lib/server/store";

export function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return apiResponse(async () => {
    const { id } = await params;
    const report = isUuid(id) ? await getReport(id) : null;
    if (!report) return jsonError(404, "Reporte no encontrado");
    return NextResponse.json({ ok: true, imageUrl: report.imageUrl });
  });
}
