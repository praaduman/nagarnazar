import type { CategoryId } from "@/lib/types";

export type ReportStatus = "open" | "in_progress" | "resolved";
export type ReportImpact = "minor" | "moderate" | "severe";

export type AISeverity = "None" | "Low" | "Medium" | "High";

export interface AIDetection {
  class: string;
  confidence: number;
  box: [number, number, number, number];
  area_ratio: number;
}

export interface AIAnalysis {
  detections: AIDetection[];
  total_area_ratio: number;
  severity: AISeverity;
  image_width: number;
  image_height: number;
}

export interface DatabaseReport {
  id: string;
  user_id: string;
  category: CategoryId;
  description: string;
  lat: number;
  lng: number;
  impact: ReportImpact;
  photo_url: string | null;
  ai_analysis: AIAnalysis | null;
  status: ReportStatus;
  created_at: string;
  updated_at: string;
}