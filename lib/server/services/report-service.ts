import { getReports, createReportRecord } from "@/lib/server/repositories/report-repository";
import type { CreateReportInput } from "@/lib/server/validators/report-validator";

export async function fetchReports(filters?: {
  status?: string;
  category?: string;
}) {
  return getReports(filters);
}

export async function submitReport(
  userId: string,
  input: CreateReportInput
) {
  return createReportRecord(userId, input);
}