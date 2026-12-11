import { NextResponse } from "next/server";
import { buildBriefing } from "@/lib/briefing";
import { apiResponse, jsonError, readJson } from "@/lib/server/http";
import { rateLimit } from "@/lib/server/rate-limit";
import { listReports } from "@/lib/server/store";
import type { EcoReport } from "@/lib/types";
import { isZone, ZONES } from "@/lib/zones";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const ELEVEN_TIMEOUT_MS = 15_000;

/**
 * Zone safety briefing. Builds a ≤45-word text from the 3 most severe alerts (or uses `text`),
 * and returns ElevenLabs audio/mpeg when ELEVENLABS_API_KEY is set. Otherwise returns JSON with
 * the text so the client can fall back to the browser's speechSynthesis.
 */
export function POST(req: Request) {
  return apiResponse(() => synthesize(req));
}

async function synthesize(req: Request) {
  await rateLimit(req, "voice");
  const body = await readJson(req);
  let text = typeof body.text === "string" ? body.text.trim().slice(0, 600) : "";
  if (!text) {
    const zone = isZone(body.zone) ? body.zone : "all";
    const reports: EcoReport[] = [];
    let page = await listReports({ limit: 50 });
    const cutoff = Date.now() - 7 * 24 * 3_600_000;
    while (page.backend === "supabase") {
      reports.push(...page.reports.filter(ZONES[zone].test));
      if (!page.next || Date.parse(page.next.createdAt) <= cutoff) break;
      page = await listReports({ limit: 50, cursor: page.next });
    }
    text = buildBriefing(reports, ZONES[zone].label);
  }
  if (!text) return jsonError(400, "Texto requerido");

  const apiKey = process.env.ECOPULSE_DEMO_MODE === "1" ? undefined : process.env.ELEVENLABS_API_KEY;
  if (!apiKey) return NextResponse.json({ ok: false, engine: "browser", text, error: "ElevenLabs no configurado" });

  try {
    const voiceId = process.env.ELEVENLABS_VOICE_ID || "EXAVITQu4vr4xnSDxMaL";
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`, {
      method: "POST",
      headers: { "xi-api-key": apiKey, "Content-Type": "application/json", Accept: "audio/mpeg" },
      body: JSON.stringify({
        text,
        model_id: "eleven_multilingual_v2",
        voice_settings: { stability: 0.5, similarity_boost: 0.75 },
      }),
      signal: AbortSignal.timeout(ELEVEN_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`ElevenLabs HTTP ${res.status}`);
    const audio = await res.arrayBuffer();
    return new Response(audio, {
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "no-store",
        "X-Briefing-Text": encodeURIComponent(text),
      },
    });
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    console.warn("[EcoPulse] ElevenLabs falló, fallback a voz del navegador:", error);
    return NextResponse.json({ ok: false, engine: "browser", text, error });
  }
}
