"use client";

import { createLeafletContext, LeafletProvider } from "@react-leaflet/core";
import { map as createMap, type LatLngTuple, type MapOptions } from "leaflet";
import { useEffect, useRef, useState, type ReactNode } from "react";

type Props = Pick<MapOptions, "attributionControl" | "minZoom" | "worldCopyJump" | "zoomControl"> & {
  center: LatLngTuple;
  zoom: number;
  className: string;
  children: ReactNode;
};

export function LeafletMap({ center, zoom, className, children, ...options }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const initial = useRef({ ...options, center, zoom });
  const [context, setContext] = useState<ReturnType<typeof createLeafletContext> | null>(null);

  useEffect(() => {
    if (!container.current) return;
    const map = createMap(container.current, initial.current);
    setContext(createLeafletContext(map));
    return () => { map.remove(); };
  }, []);

  return (
    <div ref={container} className={className}>
      {context && <LeafletProvider value={context}>{children}</LeafletProvider>}
    </div>
  );
}
