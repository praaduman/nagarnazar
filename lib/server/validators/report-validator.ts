import { z } from "zod";
import { CATEGORY_IDS } from "@/lib/categories";

const aiAnalysisSchema = z.object({
  detections: z.array(
    z.object({
      class: z.string(),
      confidence: z.number().min(0).max(1),
      box: z.tuple([
        z.number(),
        z.number(),
        z.number(),
        z.number(),
      ]),
      area_ratio: z.number().min(0).max(1),
    })
  ),
  total_area_ratio: z.number().min(0).max(1),
  severity: z.enum(["None", "Low", "Medium", "High"]),
  image_width: z.number().positive(),
  image_height: z.number().positive(),
});

export const createReportSchema = z.object({
  category: z.enum(CATEGORY_IDS as [string, ...string[]]),
  description: z
    .string()
    .trim()
    .max(500, "Notes can be up to 500 characters.")
    .default(""),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  impact: z.enum(["minor", "moderate", "severe"]),
  photo: z.string().max(650_000).nullable().optional(),
aiAnalysis: aiAnalysisSchema.nullable().optional(),
});

export type CreateReportInput = z.infer<typeof createReportSchema>;