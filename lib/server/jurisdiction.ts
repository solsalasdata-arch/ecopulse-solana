import "server-only";

export interface Region {
  key: string;
  name: string;
  country: string;
  /** Lowercase, accent-free names used to match source text. */
  names: string[];
  /** Fragments that identify the region's own government hosts (e.g. jujuy.gob.ar, mapascordoba.gob.ar). */
  hosts: string[];
  /** Approximate bounding box: [minLat, maxLat, minLng, maxLng]. */
  bbox: [number, number, number, number];
}

const AR: Omit<Region, "country">[] = [
  { key: "jujuy", name: "Jujuy", names: ["jujuy", "jujena", "jujeno"], hosts: ["jujuy"], bbox: [-24.6, -21.75, -67.3, -64.1] },
  { key: "salta", name: "Salta", names: ["salta", "saltena", "salteno"], hosts: ["salta"], bbox: [-26.4, -21.99, -68.6, -62.3] },
  { key: "tucuman", name: "Tucumán", names: ["tucuman"], hosts: ["tucuman"], bbox: [-28.0, -26.0, -66.2, -64.5] },
  { key: "catamarca", name: "Catamarca", names: ["catamarca"], hosts: ["catamarca"], bbox: [-30.1, -25.1, -69.1, -64.9] },
  { key: "sde", name: "Santiago del Estero", names: ["santiago del estero"], hosts: ["santiagodelestero", "sde"], bbox: [-30.0, -25.6, -65.2, -61.5] },
  { key: "larioja", name: "La Rioja", names: ["la rioja"], hosts: ["larioja"], bbox: [-32.0, -27.7, -69.7, -65.4] },
  { key: "formosa", name: "Formosa", names: ["formosa"], hosts: ["formosa"], bbox: [-26.9, -22.0, -62.4, -57.5] },
  { key: "chaco", name: "Chaco", names: ["chaco"], hosts: ["chaco"], bbox: [-28.0, -24.0, -63.4, -58.3] },
  { key: "misiones", name: "Misiones", names: ["misiones"], hosts: ["misiones"], bbox: [-28.2, -25.5, -56.1, -53.6] },
  { key: "corrientes", name: "Corrientes", names: ["corrientes"], hosts: ["corrientes"], bbox: [-30.8, -27.2, -59.7, -55.6] },
  { key: "sanjuan", name: "San Juan", names: ["san juan"], hosts: ["sanjuan"], bbox: [-32.6, -28.4, -70.6, -66.7] },
  { key: "cordoba", name: "Córdoba", names: ["cordoba", "cordobes", "cordobesa"], hosts: ["cordoba", "cba"], bbox: [-35.0, -29.5, -65.8, -61.8] },
  { key: "santafe", name: "Santa Fe", names: ["santa fe", "santafesino"], hosts: ["santafe"], bbox: [-34.4, -28.0, -62.9, -58.8] },
  { key: "entrerios", name: "Entre Ríos", names: ["entre rios", "entrerriano"], hosts: ["entrerios"], bbox: [-34.1, -30.1, -60.8, -57.8] },
  { key: "sanluis", name: "San Luis", names: ["san luis"], hosts: ["sanluis"], bbox: [-36.0, -31.8, -67.3, -64.9] },
  { key: "mendoza", name: "Mendoza", names: ["mendoza", "mendocino"], hosts: ["mendoza"], bbox: [-37.6, -32.0, -70.6, -66.5] },
  { key: "caba", name: "Ciudad de Buenos Aires", names: ["caba", "ciudad de buenos aires"], hosts: ["buenosaires"], bbox: [-34.71, -34.53, -58.54, -58.33] },
  { key: "pba", name: "Buenos Aires", names: ["provincia de buenos aires", "bonaerense"], hosts: ["gba", "pba"], bbox: [-41.1, -33.2, -63.4, -56.6] },
  { key: "lapampa", name: "La Pampa", names: ["la pampa", "pampeano"], hosts: ["lapampa"], bbox: [-39.3, -35.0, -68.3, -63.4] },
  { key: "neuquen", name: "Neuquén", names: ["neuquen"], hosts: ["neuquen"], bbox: [-41.1, -36.1, -71.95, -68.0] },
  { key: "rionegro", name: "Río Negro", names: ["rio negro", "rionegrino"], hosts: ["rionegro"], bbox: [-42.0, -37.5, -71.9, -62.8] },
  { key: "chubut", name: "Chubut", names: ["chubut"], hosts: ["chubut"], bbox: [-46.0, -42.0, -72.2, -63.6] },
  { key: "santacruz", name: "Santa Cruz", names: ["santa cruz"], hosts: ["santacruz"], bbox: [-52.4, -46.0, -73.6, -65.7] },
  { key: "tdf", name: "Tierra del Fuego", names: ["tierra del fuego", "ushuaia"], hosts: ["tierradelfuego"], bbox: [-55.1, -52.6, -68.7, -63.8] },
];

export const AR_PROVINCES: Region[] = AR.map((p) => ({ ...p, country: "AR" }));

/** Rough country boxes for the LatAm network (checked after Argentine provinces). */
const COUNTRIES: { code: string; name: string; bbox: [number, number, number, number] }[] = [
  { code: "BO", name: "Bolivia", bbox: [-22.9, -9.7, -69.7, -57.8] },
  { code: "PE", name: "Perú", bbox: [-18.4, -0.0, -81.4, -68.6] },
  { code: "CL", name: "Chile", bbox: [-56.0, -17.5, -75.7, -67.0] },
  { code: "PY", name: "Paraguay", bbox: [-27.6, -19.3, -62.7, -54.2] },
  { code: "BR", name: "Brasil", bbox: [-33.8, 5.3, -74.0, -34.7] },
];

/** Hosts valid for any Argentine report (national agencies) or any report at all (global datasets). */
export const NATIONAL_AR = ["smn.gob.ar", "argentina.gob.ar", "inta.gob.ar", "ina.gob.ar", "conae.gov.ar", "ign.gob.ar", "segemar.gob.ar"];
export const GLOBAL = ["firms.modaps.eosdis.nasa.gov", "earthdata.nasa.gov", "nasa.gov", "copernicus.eu", "reliefweb.int", "gdacs.org", "wmo.int", "crc-sas.org"];

/** Official government TLD → country. */
const GOV_TLD: [RegExp, string][] = [
  [/\.(gob|gov)\.ar$/, "AR"],
  [/\.gob\.bo$/, "BO"],
  [/\.gob\.pe$/, "PE"],
  [/\.gov\.br$/, "BR"],
  [/\.(gob|gov)\.cl$/, "CL"],
  [/\.gov\.py$/, "PY"],
];

const inBox = (lat: number, lng: number, [a, b, c, d]: [number, number, number, number]) => lat >= a && lat <= b && lng >= c && lng <= d;
const area = ([a, b, c, d]: [number, number, number, number]) => (b - a) * (d - c);

export const fold = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export interface ReportZone {
  country: string | null;
  province: Region | null;
}

/** Province from the location name when it names one, otherwise the smallest bounding box containing the point. */
export function zoneFor(lat: number, lng: number, locationName = ""): ReportZone {
  const text = fold(locationName);
  const named = AR_PROVINCES.find((p) => p.names.some((n) => new RegExp(`\\b${n}\\b`).test(text)) && inBox(lat, lng, p.bbox));
  if (named) return { country: "AR", province: named };
  const boxed = AR_PROVINCES.filter((p) => inBox(lat, lng, p.bbox)).sort((x, y) => area(x.bbox) - area(y.bbox))[0];
  if (boxed) return { country: "AR", province: boxed };
  const country = COUNTRIES.find((c) => inBox(lat, lng, c.bbox));
  return { country: country?.code ?? null, province: null };
}

export type Scope = "provincial" | "national" | "global" | "foreign" | "unknown";

const hostMatches = (host: string, list: string[]) => list.some((d) => host === d || host.endsWith(`.${d}`));

/** Jurisdiction of a source relative to the report zone, from its host and, for non-government sites, its text. */
export function sourceScope(host: string, text: string, zone: ReportZone): Scope {
  if (hostMatches(host, GLOBAL)) return "global";
  const govCountry = GOV_TLD.find(([re]) => re.test(host))?.[1];
  if (govCountry) {
    if (zone.country && govCountry !== zone.country) return "foreign";
    if (govCountry === "AR") {
      if (hostMatches(host, NATIONAL_AR)) return "national";
      const labels = host.replace(/\.(gob|gov)\.ar$/, "");
      const owner = AR_PROVINCES.find((p) => p.hosts.some((h) => labels.split(/[.-]/).some((l) => l === h || l.includes(h) && h.length >= 5)));
      if (owner) return owner.key === zone.province?.key ? "provincial" : "foreign";
      return "unknown";
    }
    return "national";
  }
  if (zone.province) {
    const mentionsOwn = zone.province.names.some((n) => text.includes(n));
    const mentionsOther = AR_PROVINCES.some((p) => p.key !== zone.province!.key && p.names.some((n) => new RegExp(`\\b${n}\\b`).test(text)));
    if (!mentionsOwn && mentionsOther) return "foreign";
  }
  return "unknown";
}
