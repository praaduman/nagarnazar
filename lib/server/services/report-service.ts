
import {
  getReports,
  createReportRecord,
  findPotentialDuplicates,
  getAdminDashboardData,
} from "@/lib/server/repositories/report-repository";

import { generateImageEmbedding } from "@/lib/server/image-embedding";

import type { CreateReportInput } from "@/lib/server/validators/report-validator";

export async function fetchReports(filters?: {
  status?: string;
  category?: string;
}) {
  return getReports(filters);
}

export async function submitReport(
  userId: string,
  input: CreateReportInput,
  suppliedEmbedding?: number[] | null
) {
  const imageEmbedding =
    suppliedEmbedding ??
    await generateImageEmbedding(input.photo);

  const potentialDuplicates = await findPotentialDuplicates({
    lat: input.lat,
    lng: input.lng,
    category: input.category,
  });

  const report = await createReportRecord(
    userId,
    input,
    imageEmbedding
  );

  return {
    report,
    potentialDuplicates,
  };
}

export async function fetchAdminDashboardData(
  page: number,
  pageSize: number,
  categoryIds: string[]
) {
  return getAdminDashboardData(page, pageSize, categoryIds);
}
