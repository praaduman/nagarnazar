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
    .is("duplicate_of", null)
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
  input: CreateReportInput,
  imageEmbedding?: number[] | null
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
      image_embedding: imageEmbedding
        ? `[${imageEmbedding.join(",")}]`
        : null,
    })
    .select()
    .single();

  if (error) throw new Error(error.message);

  return report;
}


export async function saveReportEmbedding(
  reportId: string,
  embedding: number[]
) {
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase
    .from("reports")
    .update({
      image_embedding: `[${embedding.join(",")}]`,
    })
    .eq("id", reportId);

  if (error) throw new Error(error.message);
}



export async function findPotentialDuplicates(input: {
  lat: number;
  lng: number;
  category: string;
  radiusMeters?: number;
}) {
  const supabase = await createSupabaseServerClient();

  const radius = input.radiusMeters ?? 50;
  const latRange = radius / 111320;
  const lngRange =
    radius /
    (111320 * Math.max(0.01, Math.cos((input.lat * Math.PI) / 180)));

  const cutoff = new Date(
    Date.now() - 30 * 24 * 60 * 60 * 1000
  ).toISOString();

  const { data, error } = await supabase
    .from("reports")
    .select(
      "id, category, description, lat, lng, photo_url, created_at, image_embedding"
    )
    .is("duplicate_of", null)
    .eq("category", input.category)
    .gte("created_at", cutoff)
    .gte("lat", input.lat - latRange)
    .lte("lat", input.lat + latRange)
    .gte("lng", input.lng - lngRange)
    .lte("lng", input.lng + lngRange);

  if (error) throw new Error(error.message);

  return (data ?? [])
    .map((report) => {
      const lat1 = (input.lat * Math.PI) / 180;
      const lat2 = (report.lat * Math.PI) / 180;
      const deltaLat = lat2 - lat1;
      const deltaLng =
        ((report.lng - input.lng) * Math.PI) / 180;

      const a =
        Math.sin(deltaLat / 2) ** 2 +
        Math.cos(lat1) *
          Math.cos(lat2) *
          Math.sin(deltaLng / 2) ** 2;

      const distance = 6371000 * 2 * Math.atan2(
        Math.sqrt(a),
        Math.sqrt(1 - a)
      );

      return {
        ...report,
        distance_meters: Math.round(distance),
      };
    })
    .filter((report) => report.distance_meters <= radius)
    .sort((a, b) => a.distance_meters - b.distance_meters);
}

export async function getAllReportsForAdmin() {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("reports")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);

  return (data ?? []).map((report) => {
    const { image_embedding: _embedding, ...safeReport } = report;
    return safeReport;
  });
}