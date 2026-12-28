
"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";

import { api } from "@/lib/client";
import { CATEGORIES } from "@/lib/categories";
import { timeAgo } from "@/lib/format";

import type {
  DatabaseReport,
  ReportStatus,
} from "@/lib/types/report";

const CampusMap = dynamic(
  () => import("@/components/CampusMap"),
  {
    ssr: false,
    loading: () => (
      <div
        style={{
          height: 420,
          display: "grid",
          placeItems: "center",
          background: "var(--surface, #f5f5f5)",
          borderRadius: 12,
        }}
      >
        Loading map...
      </div>
    ),
  }
);

const STATUS_LABEL: Record<ReportStatus, string> = {
  open: "Open",
  in_progress: "In progress",
  resolved: "Resolved",
};

type Filter = "active" | "all" | "resolved";

type AdminReport = DatabaseReport & {
  duplicate_of?: string | null;
  duplicate_merged_at?: string | null;
};

function formatPercent(value: number) {
  return `${(value * 100).toFixed(2)}%`;
}

export default function ReportsTable({
  initial,
}: {
  initial: DatabaseReport[];
}) {
  const [rows, setRows] = useState<AdminReport[]>(
    () => initial.filter((r): r is DatabaseReport => Boolean(r?.id))
  );

  const [filter, setFilter] = useState<Filter>("active");
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  const [pinned, setPinned] = useState<Set<string>>(new Set());

  const [selectedPrimary, setSelectedPrimary] = useState<
    Record<string, string>
  >({});

  const [mapReportId, setMapReportId] = useState<string | null>(null);
  const [photoById, setPhotoById] = useState<Record<string, string | null>>({});
  const [photoLoadingId, setPhotoLoadingId] = useState<string | null>(null);

  // Fetch the potentially large image only when an admin opens a report on the map.
  useEffect(() => {
    if (
      !mapReportId ||
      Object.prototype.hasOwnProperty.call(photoById, mapReportId)
    ) {
      return;
    }

    let cancelled = false;
    const reportId = mapReportId;

    setPhotoLoadingId(reportId);

    api<{ photo_url: string | null }>(
      `/api/reports/${reportId}/photo`
    )
      .then((result) => {
        if (!cancelled) {
          setPhotoById((current) => ({
            ...current,
            [reportId]: result.photo_url ?? null,
          }));
        }
      })
      .catch((e) => {
        if (!cancelled) {
          setError(
            e instanceof Error
              ? e.message
              : "Could not load the report photo."
          );
          // Cache null to avoid repeatedly requesting a photo that failed.
          setPhotoById((current) => ({
            ...current,
            [reportId]: null,
          }));
        }
      })
      .finally(() => {
        if (!cancelled) setPhotoLoadingId(null);
      });

    return () => {
      cancelled = true;
    };
  }, [mapReportId, photoById]);

  function changeFilter(f: Filter) {
    setFilter(f);
    setPinned(new Set());
  }

  const isResolved = (r: AdminReport) => r.status === "resolved";
  const isMerged = (r: AdminReport) => Boolean(r.duplicate_of);

  const shown = rows
    .filter((r) => Boolean(r?.id))
    .filter((r) => {
      if (pinned.has(r.id)) return true;
      if (filter === "all") return true;

      return filter === "resolved"
        ? isResolved(r)
        : !isResolved(r);
    })
    .sort(
      (a, b) =>
        Number(isResolved(a) && !pinned.has(a.id)) -
          Number(isResolved(b) && !pinned.has(b.id)) ||
        new Date(b.created_at).getTime() -
          new Date(a.created_at).getTime()
    );

  const selectedReport =
    rows.find((r) => r.id === mapReportId) ?? null;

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

      if (!data.report) {
        throw new Error("Unexpected response from server.");
      }

      setRows((current) =>
        current.map((r) =>
          r.id === id
            ? { ...r, ...data.report }
            : r
        )
      );

      setPinned((current) => new Set(current).add(id));
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Could not update the status."
      );
    } finally {
      setSavingId(null);
    }
  }

  async function deleteReport(id: string) {
    const confirmed = window.confirm(
      "Hide this report from NagarNazar?\\n\\n" +
        "The report will be retained in the database and can be restored later."
    );

    if (!confirmed) return;

    setError(null);
    setSavingId(id);

    try {
      await api(`/api/reports/${id}`, {
        method: "DELETE",
      });

      // Remove the report from the current dashboard view.
      setRows((current) =>
        current.filter((report) => report.id !== id)
      );

      setPinned((current) => {
        const next = new Set(current);
        next.delete(id);
        return next;
      });

      // Remove selections involving the deleted report.
      setSelectedPrimary((current) => {
        const next: Record<string, string> = {};

        for (const [duplicateId, primaryId] of Object.entries(current)) {
          if (duplicateId !== id && primaryId !== id) {
            next[duplicateId] = primaryId;
          }
        }

        return next;
      });

      // Close the map if it was displaying the deleted report.
      setMapReportId((current) => (current === id ? null : current));
      setPhotoById((current) => {
        const next = { ...current };
        delete next[id];
        return next;
      });
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Could not delete the report."
      );
    } finally {
      setSavingId(null);
    }
  }

  async function mergeReport(duplicateId: string) {
    const primaryId = selectedPrimary[duplicateId];

    if (!primaryId) {
      setError("Select a primary report first.");
      return;
    }

    if (duplicateId === primaryId) {
      setError("A report cannot be merged into itself.");
      return;
    }

    setError(null);
    setSavingId(duplicateId);

    try {
      await api(`/api/reports/${duplicateId}/merge`, {
        method: "POST",
        body: JSON.stringify({ primaryId }),
      });

      setRows((current) =>
        current.map((r) =>
          r.id === duplicateId
            ? {
                ...r,
                duplicate_of: primaryId,
                duplicate_merged_at: new Date().toISOString(),
              }
            : r
        )
      );

      setSelectedPrimary((current) => {
        const next = { ...current };
        delete next[duplicateId];
        return next;
      });
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Could not merge the reports."
      );
    } finally {
      setSavingId(null);
    }
  }

  async function unmergeReport(duplicateId: string) {
    setError(null);
    setSavingId(duplicateId);

    try {
      await api(`/api/reports/${duplicateId}/unmerge`, {
        method: "POST",
      });

      setRows((current) =>
        current.map((r) =>
          r.id === duplicateId
            ? {
                ...r,
                duplicate_of: null,
                duplicate_merged_at: null,
              }
            : r
        )
      );
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Could not undo the merge."
      );
    } finally {
      setSavingId(null);
    }
  }

  function getPrimaryName(primaryId: string) {
    const primary = rows.find((r) => r.id === primaryId);

    if (!primary) {
      return `Report ${primaryId.slice(0, 8)}`;
    }

    return `${CATEGORIES[primary.category]?.short ?? primary.category} · ${primary.id.slice(0, 8)}`;
  }

  return (
    <div>
      {/* Map panel */}
      {selectedReport && (
        <section
          style={{
            marginBottom: 28,
            padding: 16,
            border: "1px solid var(--border, #444)",
            borderRadius: 12,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
              flexWrap: "wrap",
              marginBottom: 14,
            }}
          >
            <div>
              <h3 style={{ margin: 0 }}>
                Report location
              </h3>
              <small className="muted">
                The selected report is highlighted in blue.
              </small>
            </div>

            <button
              type="button"
              className="btn btn-ghost small"
              onClick={() => setMapReportId(null)}
            >
              Close map
            </button>
          </div>

          <CampusMap
            reports={rows}
            selectedId={mapReportId}
            onSelect={setMapReportId}
            height={420}
          />

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: 16,
              marginTop: 16,
            }}
          >
            <div>
              <small className="muted">Selected report</small>

              <h3 style={{ margin: "5px 0" }}>
                {CATEGORIES[selectedReport.category]?.label ??
                  selectedReport.category}
              </h3>

              <small className="muted">
                ID: {selectedReport.id}
              </small>

              <p style={{ margin: "10px 0" }}>
                {selectedReport.description || "No description provided."}
              </p>

              <div style={{ marginBottom: 6 }}>
                <small className="muted">Status: </small>
                <strong>
                  {STATUS_LABEL[selectedReport.status]}
                </strong>
              </div>

              <div style={{ marginBottom: 6 }}>
                <small className="muted">Impact: </small>
                <strong>{selectedReport.impact}</strong>
              </div>

              <div>
                <small className="muted">Coordinates: </small>
                <strong>
                  {selectedReport.lat.toFixed(6)},{" "}
                  {selectedReport.lng.toFixed(6)}
                </strong>
              </div>

              {selectedReport.duplicate_of && (
                <p style={{ marginTop: 10 }}>
                  <small className="muted">
                    This report is merged into{" "}
                    {getPrimaryName(selectedReport.duplicate_of)}
                  </small>
                </p>
              )}
            </div>

            <div>
              <small className="muted">Submitted photo</small>

              {photoLoadingId === selectedReport.id ? (
                <p className="muted">Loading photo...</p>
              ) : photoById[selectedReport.id] ? (
                <img
                  src={photoById[selectedReport.id] ?? undefined}
                  alt="Selected report"
                  loading="lazy"
                  style={{
                    display: "block",
                    width: "100%",
                    maxHeight: 260,
                    objectFit: "contain",
                    marginTop: 8,
                    borderRadius: 8,
                    background: "var(--surface, #f5f5f5)",
                  }}
                />
              ) : (
                <p className="muted">
                  {Object.prototype.hasOwnProperty.call(photoById, selectedReport.id)
                    ? "No photo attached."
                    : "Photo will load when selected."}
                </p>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Table filters */}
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
              <th>Location</th>
              <th>Duplicate management</th>
              <th>Actions</th>
            </tr>
          </thead>

          <tbody>
            {shown.map((r) => {
              const merged = isMerged(r);

              const possiblePrimaries = rows.filter(
                (candidate) =>
                  candidate.id !== r.id &&
                  candidate.category === r.category &&
                  !candidate.duplicate_of
              );

              return (
                <tr key={r.id}>
                  <td>
                    <span className="rd-name">
                      {CATEGORIES[r.category]?.short ?? r.category}
                    </span>

                    {merged && (
                      <div style={{ marginTop: "6px" }}>
                        <small className="muted">
                          Merged report
                        </small>
                      </div>
                    )}
                  </td>

                  <td>
                    <small>
                      {r.description || "No description"}
                    </small>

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
                          <span className="muted">
                            Model severity:{" "}
                          </span>
                          <strong>{r.ai_analysis.severity}</strong>
                        </div>

                        <div style={{ marginBottom: "6px" }}>
                          <span className="muted">
                            Detected:{" "}
                          </span>

                          {r.ai_analysis.detections.length > 0
                            ? [
                                ...new Set(
                                  r.ai_analysis.detections.map(
                                    (d) => d.class
                                  )
                                ),
                              ].join(", ")
                            : "No road damage detected"}
                        </div>

                        {r.ai_analysis.detections.length > 0 && (
                          <div style={{ marginBottom: "6px" }}>
                            <span className="muted">
                              Detections:{" "}
                            </span>
                            {r.ai_analysis.detections.length}
                          </div>
                        )}

                        <div>
                          <span className="muted">
                            Detected area:{" "}
                          </span>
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
                        setStatus(
                          r.id,
                          e.target.value as ReportStatus
                        )
                      }
                    >
                      {(
                        Object.keys(STATUS_LABEL) as ReportStatus[]
                      ).map((s) => (
                        <option key={s} value={s}>
                          {STATUS_LABEL[s]}
                        </option>
                      ))}
                    </select>
                  </td>

                  {/* View on map */}
                  <td>
                    <button
                      type="button"
                      className="btn btn-ghost small"
                      onClick={() => setMapReportId(r.id)}
                    >
                      {mapReportId === r.id
                        ? "Viewing"
                        : "View on map"}
                    </button>
                  </td>

                  {/* Duplicate management */}
                  <td>
                    {merged ? (
                      <div>
                        <small>
                          Merged into:
                        </small>

                        <p style={{ margin: "4px 0 10px" }}>
                          <strong>
                            {getPrimaryName(r.duplicate_of!)}
                          </strong>
                        </p>

                        <button
                          type="button"
                          className="btn btn-ghost small"
                          disabled={savingId === r.id}
                          onClick={() =>
                            void unmergeReport(r.id)
                          }
                        >
                          {savingId === r.id
                            ? "Working..."
                            : "Undo merge"}
                        </button>
                      </div>
                    ) : (
                      <div style={{ minWidth: "190px" }}>
                        <select
                          aria-label={`Choose primary report for ${r.id}`}
                          value={selectedPrimary[r.id] ?? ""}
                          disabled={
                            savingId === r.id ||
                            possiblePrimaries.length === 0
                          }
                          onChange={(e) =>
                            setSelectedPrimary((current) => ({
                              ...current,
                              [r.id]: e.target.value,
                            }))
                          }
                        >
                          <option value="">
                            Select primary report
                          </option>

                          {possiblePrimaries.map((candidate) => (
                            <option
                              key={candidate.id}
                              value={candidate.id}
                            >
                              {candidate.id.slice(0, 8)} ·{" "}
                              {candidate.description
                                ? candidate.description.slice(0, 35)
                                : "No description"}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          className="btn btn-ghost small"
                          style={{ marginTop: "8px" }}
                          disabled={
                            savingId === r.id ||
                            !selectedPrimary[r.id]
                          }
                          onClick={() =>
                            void mergeReport(r.id)
                          }
                        >
                          {savingId === r.id
                            ? "Merging..."
                            : "Merge into selected"}
                        </button>

                        {possiblePrimaries.length === 0 && (
                          <small className="muted">
                            No eligible primary reports.
                          </small>
                        )}
                      </div>
                    )}
                  </td>

                  {/* Admin actions */}
                  <td>
                    <button
                      type="button"
                      className="btn btn-ghost small"
                      style={{
                        color: "#dc2626",
                        borderColor: "#dc2626",
                      }}
                      disabled={savingId === r.id}
                      onClick={() => void deleteReport(r.id)}
                    >
                      {savingId === r.id ? "Deleting..." : "Delete"}
                    </button>
                  </td>
                </tr>
              );
            })}

            {!shown.length && (
              <tr>
                <td colSpan={8} className="empty">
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
