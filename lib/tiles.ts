const ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services";

export type BasemapKey = "dark" | "satellite";

export const BASEMAPS: Record<
  BasemapKey,
  { label: string; base: string; labels: string; maxNativeZoom: number; attribution: string }
> = {
  dark: {
    label: "Mapa",
    base: `${ESRI}/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}`,
    labels: `${ESRI}/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}`,
    maxNativeZoom: 16,
    attribution: "Tiles &copy; Esri &mdash; Esri, HERE, Garmin, &copy; OpenStreetMap contributors",
  },
  satellite: {
    label: "Satélite",
    base: `${ESRI}/World_Imagery/MapServer/tile/{z}/{y}/{x}`,
    labels: `${ESRI}/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}`,
    maxNativeZoom: 19,
    attribution: "Tiles &copy; Esri &mdash; Maxar, Earthstar Geographics, USDA, USGS, AeroGRID, IGN",
  },
};
