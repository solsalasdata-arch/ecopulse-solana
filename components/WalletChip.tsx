"use client";

import { useLang } from "@/components/landing/i18n";
import { Wallet, Zap } from "lucide-react";
import { shortAddress } from "@/lib/config";
import { formatSol } from "@/lib/format";
import { useWallet } from "@/lib/client/wallet";

export function WalletChip({ onClick }: { onClick?: () => void }) {
  const { address, mode, balance, connectDemo } = useWallet();
  const { lang } = useLang();
  if (!address) {
    return (
      <button
        type="button"
        onClick={connectDemo}
        className="flex items-center gap-1.5 rounded-full bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 shadow-lg shadow-amber-500/30 active:scale-95"
      >
        <Zap className="h-3.5 w-3.5" fill="currentColor" aria-hidden /> Judge Mode
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-2 rounded-full border border-slate-700 bg-slate-900/90 px-3 py-1.5 text-xs backdrop-blur"
    >
      <Wallet className="h-3.5 w-3.5 text-emerald-400" aria-hidden />
      <span className="font-mono">{shortAddress(address)}</span>
      <span className="text-zinc-400">{mode === "demo" ? "demo" : mode}</span>
      <span className="font-semibold text-emerald-300">{formatSol(balance, 3, lang)}</span>
    </button>
  );
}
