"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { MapPin } from "lucide-react";
import { Marker, useMapEvents } from "react-leaflet";
import { LeafletMap } from "./LeafletMap";
import { Basemap, iconSvg } from "./MapView";

const icon = L.divIcon({
  className: "eco-pin",
  iconSize: [30, 30],
  iconAnchor: [15, 15],
  html: `<div class="pin" style="--c:#34d399;width:30px;height:30px;background:#34d39944"><span class="pulse"></span>${iconSvg(MapPin, 16, "#34d399")}</div>`,
});

function Picker({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({ click: (e) => onPick(e.latlng.lat, e.latlng.lng) });
  return null;
}

export default function LocationPicker({
  value,
  onPick,
}: {
  value: { lat: number; lng: number } | null;
  onPick: (lat: number, lng: number) => void;
}) {
  const center: [number, number] = value ? [value.lat, value.lng] : [-23.2, -65.4];
  return (
    <LeafletMap center={center} zoom={value ? 11 : 6} className="h-56 w-full rounded-xl" attributionControl={false}>
      <Basemap kind="dark" />
      <Picker onPick={onPick} />
      {value && <Marker position={[value.lat, value.lng]} icon={icon} />}
    </LeafletMap>
  );
}
