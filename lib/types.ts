export type Category = "fire" | "frost" | "drought" | "flood";
export type Severity = "low" | "medium" | "high" | "critical";

export type ReportStatus = "pending" | "verified";

export interface ReportMetric {
  label: string;
  value: string;
}

export interface EcoReport {
  id: string;
  category: Category;
  severity: Severity;
  title: string;
  description: string;
  lat: number;
  lng: number;
  locationName: string;
  imageUrl: string | null;
  photoVerified: boolean;
  sha256: string;
  walletAddress: string | null;
  trustScore: number;
  verificationSummary: string | null;
  verificationSource: string | null;
  status: ReportStatus;
  confirmations: number;
  corroborations?: number;
  confirmedBy: string[];
  gpsAccuracy: number | null;
  metrics: ReportMetric[];
  source: "seed" | "citizen";
  createdAt: string;
  signature: string | null;
  explorerUrl: string | null;
  rewardLamports: number;
}

export interface NewReportInput {
  category: Category;
  severity: Severity;
  description: string;
  lat: number;
  lng: number;
  gpsAccuracy: number | null;
  walletAddress: string;
  imageDataUrl: string | null;
  locationName?: string;
}
