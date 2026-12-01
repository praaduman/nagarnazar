
"use client";

import { useState } from "react";
import { api } from "@/lib/client";
import { CATEGORIES } from "@/lib/categories";
import { timeAgo } from "@/lib/format";
import type { DatabaseReport, ReportStatus } from "@/lib/types/report";

const STATUS_LABEL: Record<ReportStatus, string> = {
  open: "Open",
  in_progress: "In progress",
  resolved: "Resolved",
};

type Filter = "active" | "all" | "resolved";

function formatPercent(value: number) {
  return `${(value * 100).toFixed(2)}%`;
}

export default function ReportsTable({
  initial,
}: {
  initial: DatabaseReport[];
}) {
  const [rows, setRows] = useState<DatabaseReport[]>(
    () => initial.filter((r): r is DatabaseReport => Boolean(r?.id))
  );

  const [filter, setFilter] = useState<Filter>("active");
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [pinned, setPinned] = useState<Set<string>>(new Set());

  function changeFilter(f: Filter) {
    setFilter(f);
    setPinned(new Set());
  }

  const isResolved = (r: DatabaseReport) => r.status === "resolved";

  const shown = rows
    .filter((r): r is DatabaseReport => Boolean(r?.id))
    .filter((r) => {
      if (pinned.has(r.id)) return true;
      if (filter === "all") return true;
      return filter === "resolved" ? isResolved(r) : !isResolved(r);
    })
    .sort(
      (a, b) =>
        Number(isResolved(a) && !pinned.has(a.id)) -
          Number(isResolved(b) && !pinned.has(b.id)) ||
        new Date(b.created_at).getTime() -
          new Date(a.created_at).getTime()
    );

  async function setStatus(id: string, status: ReportStatus) {
    setError(null);
    setSavingId(id);

    try {
      const data = await api<{ report?: DatabaseReport }>(
        `/api/reports/${id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ status }),
        }
      );

      if (!data.report) throw new Error("Unexpected response from server.");

      const updated = data.report;
      setRows((rs) => rs.map((r) => (r.id === id ? updated : r)));
      setPinned((p) => new Set(p).add(id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update the status.");
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div>
      <div className="table-head">
        <div className="toggle-group">
          {(["active", "resolved", "all"] as const).map((f) => (
            <button
              key={f}
              className={filter === f ? "active" : ""}
              onClick={() => changeFilter(f)}
            >
              {f === "active"
                ? "Needs action"
                : f === "resolved"
                  ? "Resolved"
                  : "All"}
            </button>
          ))}
        </div>

        <span className="muted">{shown.length} reports</span>
      </div>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Issue</th>
              <th>Description & AI assessment</th>
              <th>Impact</th>
              <th>Date</th>
              <th>Status</th>
            </tr>
          </thead>

          <tbody>
            {shown.map((r) => (
              <tr key={r.id}>
                <td>
                  <span className="rd-name">
                    {CATEGORIES[r.category]?.short ?? r.category}
                  </span>
                </td>

                <td>
                  <small>{r.description || "No description"}</small>

                  {r.ai_analysis && (
                    <div
                      style={{
                        marginTop: "10px",
                        padding: "10px",
                        border: "1px solid var(--border, #444)",
                        borderRadius: "8px",
                      }}
                    >
                      <div
                        style={{
                          fontSize: "11px",
                          fontWeight: 700,
                          marginBottom: "6px",
                        }}
                      >
                        AI ROAD ASSESSMENT
                      </div>

                      <div style={{ marginBottom: "6px" }}>
                        <span className="muted">Model severity: </span>
                        <strong>{r.ai_analysis.severity}</strong>
                      </div>

                      <div style={{ marginBottom: "6px" }}>
                        <span className="muted">Detected: </span>
                        {r.ai_analysis.detections.length > 0
                          ? [
                              ...new Set(
                                r.ai_analysis.detections.map((d) => d.class)
                              ),
                            ].join(", ")
                          : "No road damage detected"}
                      </div>

                      {r.ai_analysis.detections.length > 0 && (
                        <div style={{ marginBottom: "6px" }}>
                          <span className="muted">Detections: </span>
                          {r.ai_analysis.detections.length}
                        </div>
                      )}

                      <div>
                        <span className="muted">Detected area: </span>
                        {formatPercent(
                          r.ai_analysis.total_area_ratio
                        )}
                      </div>
                    </div>
                  )}

                  {!r.ai_analysis && (
                    <div
                      style={{
                        marginTop: "6px",
                        fontSize: "11px",
                        opacity: 0.6,
                      }}
                    >
                      No AI assessment
                    </div>
                  )}
                </td>

                <td>
                  <small className={`impact-${r.impact}`}>
                    {r.impact}
                  </small>
                </td>

                <td>
                  <small suppressHydrationWarning>
                    {timeAgo(r.created_at)}
                  </small>
                </td>

                <td>
                  <select
                    aria-label={`Status for ${r.id}`}
                    className={`status-select st-${r.status}`}
                    value={r.status}
                    disabled={savingId === r.id}
                    onChange={(e) =>
                      setStatus(r.id, e.target.value as ReportStatus)
                    }
                  >
                    {(Object.keys(STATUS_LABEL) as ReportStatus[]).map((s) => (
                      <option key={s} value={s}>
                        {STATUS_LABEL[s]}
                      </option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}

            {!shown.length && (
              <tr>
                <td colSpan={5} className="empty">
                  Nothing here. Reports matching this view will appear here.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
