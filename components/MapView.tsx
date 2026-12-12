"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { createElement, useEffect, useMemo, useRef } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Marker, TileLayer, ZoomControl, useMap, useMapEvents } from "react-leaflet";
import type { LucideIcon } from "lucide-react";
import { CATEGORIES } from "@/lib/categories";
import { isValidMapPosition, updateMapFocus } from "@/lib/client/map-focus";
import { BASEMAPS, type BasemapKey } from "@/lib/tiles";
import type { EcoReport } from "@/lib/types";
import { LeafletMap } from "./LeafletMap";

const SIZE = { low: 26, medium: 30, high: 34, critical: 38 } as const;
/** Pulse speed and intensity grow with severity. */
const PULSE = { low: { d: "3.2s", o: 0.3 }, medium: { d: "2.4s", o: 0.5 }, high: { d: "1.6s", o: 0.7 }, critical: { d: "1.1s", o: 0.9 } } as const;

const svgCache = new Map<string, string>();
export function iconSvg(Icon: LucideIcon, size: number, color = "currentColor") {
  const key = `${Icon.displayName}-${size}-${color}`;
  let svg = svgCache.get(key);
  if (!svg) {
    svg = renderToStaticMarkup(createElement(Icon, { size, color, strokeWidth: 2.4, "aria-hidden": true }));
    svgCache.set(key, svg);
  }
  return svg;
}

function pinIcon(r: EcoReport, selected: boolean) {
  const c = CATEGORIES[r.category];
  const s = SIZE[r.severity];
  const p = PULSE[r.severity];
  return L.divIcon({
    className: `eco-pin${selected ? " selected" : ""}`,
    iconSize: [s, s],
    iconAnchor: [s / 2, s / 2],
    html: `<div class="pin" style="--c:${c.color};--pd:${p.d};--po:${p.o};width:${s}px;height:${s}px;background:${c.color}33"><span class="pulse"></span>${r.severity === "critical" ? '<span class="pulse late"></span>' : ""}${iconSvg(c.icon, Math.round(s * 0.5), c.color)}</div>`,
  });
}

export function Basemap({ kind }: { kind: BasemapKey }) {
  const b = BASEMAPS[kind];
  return (
    <>
      <TileLayer key={`${kind}-base`} url={b.base} attribution={b.attribution} maxNativeZoom={b.maxNativeZoom} maxZoom={19} />
      <TileLayer key={`${kind}-labels`} url={b.labels} maxNativeZoom={b.maxNativeZoom} maxZoom={19} zIndex={2} />
    </>
  );
}

function Controller({ focus, active }: { focus: { lat: number; lng: number; key: string } | null; active: boolean }) {
  const map = useMap();
  const handled = useRef<{ map: L.Map; key: string } | null>(null);
  useEffect(() => {
    if (!active) return;
    const frame = requestAnimationFrame(() => {
      const next = focus && (handled.current?.map !== map || handled.current.key !== focus.key) ? focus : null;
      if (updateMapFocus(map, next) && next) handled.current = { map, key: next.key };
    });
    return () => cancelAnimationFrame(frame);
  }, [active, focus, map]);
  return null;
}

function ClickCatcher({ onClick }: { onClick: () => void }) {
  useMapEvents({ click: onClick });
  return null;
}

export default function MapView({
  reports,
  selectedId,
  onSelect,
  focus,
  active,
  basemap,
}: {
  reports: EcoReport[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  focus: { lat: number; lng: number; key: string } | null;
  active: boolean;
  basemap: BasemapKey;
}) {
  const markers = useMemo(
    () =>
      reports.filter(isValidMapPosition).map((r) => (
        <Marker
          key={r.id}
          position={[r.lat, r.lng]}
          icon={pinIcon(r, r.id === selectedId)}
          zIndexOffset={r.id === selectedId ? 1000 : r.severity === "critical" ? 500 : 0}
          eventHandlers={{
            click: () => onSelect(r.id),
            keydown: ({ originalEvent }) => {
              if (originalEvent.key !== "Enter" && originalEvent.key !== " ") return;
              originalEvent.preventDefault();
              onSelect(r.id);
            },
          }}
          title={r.title}
        />
      )),
    [reports, selectedId, onSelect],
  );

  return (
    <LeafletMap center={[-21.5, -63.5]} zoom={5} minZoom={3} zoomControl={false} className="h-full w-full" worldCopyJump>
      <Basemap kind={basemap} />
      <ZoomControl position="bottomright" />
      <Controller focus={focus} active={active} />
      <ClickCatcher onClick={() => onSelect(null)} />
      {markers}
    </LeafletMap>
  );
}
