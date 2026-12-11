"use client";

import { LangProvider } from "@/components/landing/i18n";
import { useEffect, useState } from "react";
import { AlertsTab } from "@/components/AlertsTab";
import { BottomNav, type Tab } from "@/components/BottomNav";
import { ImpactTab } from "@/components/ImpactTab";
import { MapTab } from "@/components/MapTab";
import { ReportTab } from "@/components/ReportTab";
import { readReportDraft } from "@/lib/client/report-draft";
import { ReportsProvider } from "@/lib/client/reports";
import { ToastProvider } from "@/lib/client/toast";
import { useWallet, WalletProvider } from "@/lib/client/wallet";

function JudgeAutostart() {
  const { address, connectDemo } = useWallet();
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("judge") !== "1") return;
    if (!address) connectDemo();
    url.searchParams.delete("judge");
    window.history.replaceState(null, "", url.pathname + url.search);
  }, [address, connectDemo]);
  return null;
}

export default function AppPage() {
  const [tab, setTab] = useState<Tab>("map");
  const [focusId, setFocusId] = useState<string | null>(null);

  useEffect(() => {
    try { readReportDraft(localStorage); } catch { /* browser storage unavailable */ }
  }, []);

  const openOnMap = (id: string) => {
    setFocusId(id);
    setTab("map");
  };

  return (
    <LangProvider>
    <ToastProvider>
      <WalletProvider>
        <ReportsProvider>
          <JudgeAutostart />
          <main className="relative mx-auto flex h-[100dvh] w-full max-w-md flex-col overflow-hidden bg-app shadow-2xl shadow-black md:border-x md:border-white/[0.06]">
            <div className="relative min-h-0 flex-1">
              <div className={tab === "map" ? "absolute inset-0" : "hidden"}>
                <MapTab focusId={focusId} onFocusHandled={() => setFocusId(null)} active={tab === "map"} />
              </div>
              {tab === "report" && <ReportTab onDone={openOnMap} />}
              {tab === "alerts" && <AlertsTab onOpen={openOnMap} />}
              {tab === "impact" && <ImpactTab onOpen={openOnMap} />}
            </div>
            <BottomNav tab={tab} onChange={setTab} />
          </main>
        </ReportsProvider>
      </WalletProvider>
    </ToastProvider>
    </LangProvider>
  );
}
