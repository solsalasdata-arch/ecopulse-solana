let current: HTMLAudioElement | null = null;

export type SpeechEngine = "elevenlabs" | "browser" | "none";

export function stopSpeech() {
  current?.pause();
  current = null;
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
}

function browserSpeak(text: string, onEnd?: () => void): SpeechEngine {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    onEnd?.();
    return "none";
  }
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "es-AR";
  const voice = window.speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith("es"));
  if (voice) u.voice = voice;
  u.rate = 1.02;
  u.onend = () => onEnd?.();
  u.onerror = () => onEnd?.();
  window.speechSynthesis.speak(u);
  return "browser";
}

/**
 * Plays a briefing via /api/voice (ElevenLabs audio/mpeg). Falls back to the Web Speech API
 * with the text returned by the server (or the local text) when ElevenLabs is unavailable.
 */
export async function speak(
  req: { zone?: string; text?: string },
  onEnd?: () => void,
): Promise<{ engine: SpeechEngine; text: string }> {
  stopSpeech();
  let text = req.text ?? "";
  try {
    const res = await fetch("/api/voice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req),
    });
    if (res.ok && res.headers.get("content-type")?.includes("audio")) {
      const header = res.headers.get("x-briefing-text");
      if (header) text = decodeURIComponent(header);
      const audio = new Audio(URL.createObjectURL(await res.blob()));
      current = audio;
      audio.onended = () => onEnd?.();
      audio.onerror = () => onEnd?.();
      await audio.play();
      return { engine: "elevenlabs", text };
    }
    const data = (await res.json().catch(() => ({}))) as { text?: string };
    if (data.text) text = data.text;
  } catch {
    /* network error: fall through to browser TTS */
  }
  if (!text) {
    onEnd?.();
    return { engine: "none", text };
  }
  return { engine: browserSpeak(text, onEnd), text };
}
