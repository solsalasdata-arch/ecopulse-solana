import type { Map } from "leaflet";

type Position = { lat: number; lng: number };
type FocusMap = Pick<Map, "invalidateSize" | "getSize" | "getZoom" | "flyTo">;

export function isValidMapPosition({ lat, lng }: Position) {
  return Number.isFinite(lat) && Math.abs(lat) <= 90 && Number.isFinite(lng) && Math.abs(lng) <= 180;
}

export function updateMapFocus(map: FocusMap, focus: Position | null) {
  map.invalidateSize({ pan: false });
  if (!focus || !isValidMapPosition(focus)) return false;
  const size = map.getSize();
  const zoom = Math.max(map.getZoom(), 10);
  if (!(size.x > 0 && size.y > 0) || !Number.isFinite(zoom)) return false;
  map.flyTo([Math.max(-90, focus.lat - 0.04), focus.lng], zoom, { duration: 0.8 });
  return true;
}
