"use client";

import { ExternalLink } from "lucide-react";
import { useLang } from "@/components/landing/i18n";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

type Tone = "info" | "success" | "error";
interface Toast { id: number; text: string; tone: Tone; href?: string }

const Ctx = createContext<(text: string, tone?: Tone, href?: string) => void>(() => undefined);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const { t: dict } = useLang();
  const push = useCallback((text: string, tone: Tone = "info", href?: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, text, tone, href }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), href ? 8000 : 4000);
  }, []);
  const tones: Record<Tone, string> = {
    info: "border-white/10 bg-[#0a0d12]/95 text-slate-100",
    success: "border-emerald-500/50 bg-emerald-950/95 text-emerald-100",
    error: "border-rose-500/50 bg-rose-950/95 text-rose-100",
  };
  return (
    <Ctx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-3 z-[2000] mx-auto flex max-w-md flex-col gap-2 px-3">
        {toasts.map((t) => (
          <div key={t.id} role="status" className={`pointer-events-auto rounded-xl border px-4 py-3 text-sm shadow-xl backdrop-blur ${tones[t.tone]}`}>
            {t.text}
            {t.href && (
              <a href={t.href} target="_blank" rel="noreferrer" className="ml-2 font-semibold text-emerald-300 underline">
                {dict.app.viewExplorer} <ExternalLink className="inline h-3 w-3" aria-hidden />
              </a>
            )}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx);
