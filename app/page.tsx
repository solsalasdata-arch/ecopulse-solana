"use client";

import { useState } from "react";
import { AlertsTab } from "@/components/AlertsTab";
import { BottomNav, type Tab } from "@/components/BottomNav";
import { ImpactTab } from "@/components/ImpactTab";
import { MapTab } from "@/components/MapTab";
import { ReportTab } from "@/components/ReportTab";
import { ReportsProvider } from "@/lib/client/reports";
import { ToastProvider } from "@/lib/client/toast";
import { WalletProvider } from "@/lib/client/wallet";

export default function Home() {
  const [tab, setTab] = useState<Tab>("map");
  const [focusId, setFocusId] = useState<string | null>(null);

  const openOnMap = (id: string) => {
    setFocusId(id);
    setTab("map");
  };

  return (
    <ToastProvider>
      <WalletProvider>
        <ReportsProvider>
          <main className="relative mx-auto flex h-[100dvh] w-full max-w-md flex-col overflow-hidden bg-slate-950 shadow-2xl shadow-black md:border-x md:border-slate-800">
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
  );
}
