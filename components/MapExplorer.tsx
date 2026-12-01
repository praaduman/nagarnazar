
"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";

const CampusMap = dynamic(() => import("./CampusMap"), {
  ssr: false,
});

import StatusPill from "./StatusPill";
import { useAuth } from "./AuthProvider";
import { api, useReports } from "@/lib/client";
import { CATEGORIES, CATEGORY_IDS } from "@/lib/categories";
import { timeAgo } from "@/lib/format";
import type { CategoryId, Vote } from "@/lib/types";
import type { DatabaseReport, AIAnalysis } from "@/lib/types/report";

type VotingReport = DatabaseReport & {
  confirmations?: number;
  fixed_votes?: number;
  my_vote?: Vote | null;
};

function AIAssessment({ analysis }: { analysis: AIAnalysis }) {
  return (
    <section className="ai-assessment">
      <h4>AI Road Damage Assessment</h4>

      <div className="detail-meta">
        <strong>AI severity: {analysis.severity}</strong>
      </div>

      <dl className="detail-list">
        <dt>Detected damage</dt>
        <dd>
          {analysis.detections.length > 0
            ? [...new Set(analysis.detections.map((d) => d.class.replace(/_/g, " ")))]
                .join(", ")
            : "No damage detected"}
        </dd>

        <dt>Detections</dt>
        <dd>{analysis.detections.length}</dd>

        <dt>Image area affected</dt>
        <dd>{(analysis.total_area_ratio * 100).toFixed(2)}%</dd>
      </dl>

      {analysis.detections.length > 0 && (
 <div className="ai-detection-list">
  {analysis.detections.map((detection, index) => (
    <div key={index} className="ai-detection-item">
      <div className="ai-detection-heading">
        <span className="ai-detection-number">#{index + 1}</span>
        <strong>{detection.class.replace(/_/g, " ")}</strong>
      </div>

      <div className="ai-detection-metrics">
        <div className="ai-metric">
          <span className="ai-metric-label">Confidence</span>
          <strong>{(detection.confidence * 100).toFixed(1)}%</strong>
        </div>

        <div className="ai-metric">
          <span className="ai-metric-label">Area detected</span>
          <strong>{(detection.area_ratio * 100).toFixed(2)}%</strong>
        </div>
      </div>
    </div>
  ))}
</div>
      )}

      <p className="ai-note">
        This is an automated image assessment and may not reflect the actual
        road condition perfectly.
      </p>
    </section>
  );
}

export default function MapExplorer({
  compact = false,
}: {
  compact?: boolean;
}) {
  const { reports, loading, error, reload } = useReports();
  const { user } = useAuth();

  const [category, setCategory] = useState<CategoryId | "all">("all");
  const [showResolved, setShowResolved] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [voteError, setVoteError] = useState<string | null>(null);
  const [voteSuccess, setVoteSuccess] = useState<string | null>(null);
  const [pendingVote, setPendingVote] = useState<string | null>(null);

  const visible = useMemo(
    () =>
      reports.filter(
        (r) =>
          (showResolved || r.status !== "resolved") &&
          (category === "all" || r.category === category)
      ),
    [reports, showResolved, category]
  );

  const selected =
    (reports.find((r) => r.id === selectedId) as VotingReport | undefined) ??
    null;

  const activeCount = reports.filter(
    (r) => r.status !== "resolved"
  ).length;

  async function vote(report: DatabaseReport, voteValue: Vote) {
    if (pendingVote) return;

    setVoteError(null);
    setVoteSuccess(null);
    setPendingVote(report.id);

    try {
      await api(`/api/reports/${report.id}/vote`, {
        method: "POST",
        body: JSON.stringify({ vote: voteValue }),
      });

      setVoteSuccess(
        voteValue === "exists"
          ? "Your confirmation that this issue exists has been saved."
          : "Your confirmation that this issue is fixed has been saved."
      );

      await reload();
    } catch (e) {
      setVoteError(
        e instanceof Error ? e.message : "Could not save your vote."
      );
    } finally {
      setPendingVote(null);
    }
  }

  return (
    <div className="map-panel" id="map">
      <div className="map-toolbar">
        <div className="live">
          <span className="pulse" />
          {loading
            ? "Loading reports"
            : error
              ? "Offline, retrying"
              : `Live reports, ${activeCount} active`}
        </div>

        <div className="toolbar-right">
          {!compact && (
            <>
              <select
                aria-label="Filter by category"
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as CategoryId | "all")
                }
              >
                <option value="all">All categories</option>
                {CATEGORY_IDS.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORIES[c].label}
                  </option>
                ))}
              </select>

              <label className="check">
                <input
                  type="checkbox"
                  checked={showResolved}
                  onChange={(e) => setShowResolved(e.target.checked)}
                />
                Show resolved
              </label>
            </>
          )}
        </div>
      </div>

      <div className="map-stage">
        <CampusMap
          reports={visible}
          selectedId={selectedId}
          onSelect={(id) => {
            setVoteSuccess(null);
            setVoteError(null);
            setSelectedId(id);
          }}
          height={compact ? 460 : "clamp(480px, 68vh, 720px)"}
        />

        {selected && (
          <aside className="detail" aria-live="polite">
            <button
              className="detail-close"
              aria-label="Close details"
              onClick={() => setSelectedId(null)}
            >
              ×
            </button>

            <div className="detail-id">{selected.id}</div>

            <h3>
              {CATEGORIES[selected.category]?.label ?? selected.category}
            </h3>

            <div className="detail-meta">
              <StatusPill status={selected.status} />
              <span>Impact: {selected.impact}</span>
            </div>

            {selected.photo_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                className="detail-photo"
                src={selected.photo_url}
                alt="Report evidence"
              />
            )}

            {selected.description && (
              <p className="detail-desc">{selected.description}</p>
            )}

            {selected.ai_analysis && (
              <AIAssessment analysis={selected.ai_analysis} />
            )}

            <dl className="detail-list">
              <dt>Reported</dt>
              <dd>{timeAgo(selected.created_at)}</dd>

              <dt>Location</dt>
              <dd>
                {selected.lat.toFixed(5)}, {selected.lng.toFixed(5)}
              </dd>
            </dl>

            {selected.status !== "resolved" &&
              (user ? (
                <div className="vote-section">
                  <p className="vote-prompt">
                    Is this issue still present?
                  </p>

                  <div className="vote-row">
                    <button
                      className="btn btn-ghost"
                      aria-pressed={selected.my_vote === "exists"}
                      disabled={pendingVote !== null}
                      onClick={() => vote(selected, "exists")}
                    >
                      {selected.my_vote === "exists" ? "✓ " : ""}
                      Still exists ({selected.confirmations ?? 0})
                    </button>

                    <button
                      className="btn btn-ghost"
                      aria-pressed={selected.my_vote === "fixed"}
                      disabled={pendingVote !== null}
                      onClick={() => vote(selected, "fixed")}
                    >
                      {selected.my_vote === "fixed" ? "✓ " : ""}
                      It's fixed ({selected.fixed_votes ?? 0})
                    </button>
                  </div>

                  {selected.my_vote && (
                    <p className="vote-success" role="status">
                      You voted:{" "}
                      {selected.my_vote === "exists"
                        ? "Still exists"
                        : "It's fixed"}
                      . You can change your vote.
                    </p>
                  )}
                </div>
              ) : (
                <p className="detail-login">
                  <Link href="/login">Log in</Link> to confirm a report.
                </p>
              ))}

            {voteSuccess && (
              <p className="vote-success" role="status">
                {voteSuccess}
              </p>
            )}

            {voteError && (
              <p className="form-error" role="alert">
                {voteError}
              </p>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}
