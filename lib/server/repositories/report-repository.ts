import { createSupabaseServerClient } from "@/lib/supabase-server";
import { getCurrentUser } from "@/lib/server-auth";
import type { CreateReportInput } from "@/lib/server/validators/report-validator";

type VoteSummary = {
  report_id: string;
  confirmations: number;
  fixed_votes: number;
  my_vote: "exists" | "fixed" | null;
};

export async function getReports(filters?: {
  status?: string;
  category?: string;
}) {
  const supabase = await createSupabaseServerClient();
  const user = await getCurrentUser();

  let query = supabase
    .from("reports")
    .select("*")
    .order("created_at", { ascending: false });

  if (filters?.status) {
    query = query.eq("status", filters.status);
  }

  if (filters?.category) {
    query = query.eq("category", filters.category);
  }

  const { data: reports, error } = await query;

  if (error) {
    throw new Error(error.message);
  }

  if (!reports || reports.length === 0) {
    return reports;
  }

  const reportIds = reports.map((report) => report.id);

  const { data: voteSummariesRaw, error: votesError } = await supabase.rpc(
    "get_report_vote_summary",
    {
      p_report_ids: reportIds,
    }
  );

  if (votesError) {
    throw new Error(votesError.message);
  }

  const voteSummaries = voteSummariesRaw as VoteSummary[] | null;

  return reports.map((report) => {
    const summary = voteSummaries?.find(
      (vote: VoteSummary) => vote.report_id === report.id
    );

    return {
      ...report,
      confirmations: summary?.confirmations ?? 0,
      fixed_votes: summary?.fixed_votes ?? 0,
      my_vote: summary?.my_vote ?? null,
    };
  });
}

export async function createReportRecord(
  userId: string,
  input: CreateReportInput
) {
  const supabase = await createSupabaseServerClient();

  const { data: report, error } = await supabase
    .from("reports")
    .insert({
      user_id: userId,
      category: input.category,
      description: input.description,
      lat: input.lat,
      lng: input.lng,
      impact: input.impact,
      photo_url: input.photo ?? null,
      ai_analysis: input.aiAnalysis ?? null,
    })
    .select()
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return report;
}