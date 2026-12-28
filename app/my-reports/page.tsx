
import Link from "next/link";
import PageHead from "@/components/PageHead";
import StatusPill from "@/components/StatusPill";
import { requireUser } from "@/lib/server-auth";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { CATEGORIES } from "@/lib/categories";
import { timeAgo } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata = { title: "My reports | NagarNazar" };

type AIDetection = {
  class: string;
  confidence: number;
  box: [number, number, number, number];
  area_ratio: number;
};

type AIAnalysis = {
  detections: AIDetection[];
  total_area_ratio: number;
  severity: "None" | "Low" | "Medium" | "High";
  image_width: number;
  image_height: number;
};

function severityStyle(severity: AIAnalysis["severity"]) {
  switch (severity) {
    case "High":
      return "bg-red-100 text-red-800";
    case "Medium":
      return "bg-amber-100 text-amber-800";
    case "Low":
      return "bg-green-100 text-green-800";
    default:
      return "bg-gray-100 text-gray-700";
  }
}

export default async function MyReports() {
  const user = await requireUser();
  const supabase = await createSupabaseServerClient();

  const { data: reports, error } = await supabase
    .from("reports")
    .select("id, category, description, status, created_at, ai_analysis")
    .is("deleted_at", null)
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error("Failed to load your reports.");
  }

  return (
    <div className="wrap page narrow">
      <PageHead
        title="My reports"
        sub="Follow what happened to the issues you reported."
      />

      {!reports || reports.length === 0 ? (
        <div className="form-card">
          <h3>No reports yet</h3>
          <p className="muted">
            Spotted something on campus? It takes under a minute.
          </p>
          <Link href="/report" className="btn btn-primary">
            Report an issue
          </Link>
        </div>
      ) : (
        <ul className="my-list">
          {reports.map((report) => {
            const ai = report.ai_analysis as AIAnalysis | null;

            return (
              <li key={report.id} className="my-item">
                <div className="w-full">
                  <b>
                    {CATEGORIES[
                      report.category as keyof typeof CATEGORIES
                    ]?.label ?? report.category}
                  </b>

                  <small>
                    {report.id}, {timeAgo(report.created_at)}
                  </small>

                  <small>{report.description}</small>

                  {ai && (
                    <div className="mt-3 rounded-lg border p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="font-semibold text-sm">
                          AI Road Assessment
                        </span>

                        <span
                          className={`rounded-full px-2 py-1 text-xs font-semibold ${severityStyle(
                            ai.severity
                          )}`}
                        >
                          {ai.severity} severity
                        </span>
                      </div>

                      {ai.detections.length > 0 ? (
                        <div className="space-y-1">
                          {ai.detections.map((detection, index) => (
                            <div
                              key={index}
                              className="text-sm flex justify-between gap-3"
                            >
                              <span>
                                {detection.class.replace(/_/g, " ")}
                              </span>
                              <span className="font-medium">
                                {(detection.confidence * 100).toFixed(1)}%
                                confidence
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm text-gray-500">
                          No road damage detected by the model.
                        </p>
                      )}

                      <div className="text-xs text-gray-500">
                        Detected area:{" "}
                        {(ai.total_area_ratio * 100).toFixed(2)}% of image
                      </div>
                    </div>
                  )}
                </div>

                <StatusPill status={report.status} />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
