import type { EcoReport } from "./types";

export function approximateCoordinate(value: number) {
  return Number(value.toFixed(2));
}

export function approximateReportLocation(report: EcoReport): EcoReport {
  return { ...report, lat: approximateCoordinate(report.lat), lng: approximateCoordinate(report.lng) };
}
