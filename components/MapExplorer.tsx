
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
import type { CategoryId, Vote, LatLng } from "@/lib/types";
import type { DatabaseReport, AIAnalysis } from "@/lib/types/report";

type VotingReport = DatabaseReport & {
  confirmations?: number;
  fixed_votes?: number;
  my_vote?: Vote | null;
};

type SafeRoute = {
  id: string;
  distanceMeters: number;
  durationSeconds: number;
  riskScore: number;
  safetyScore: number;
  riskLevel: "low" | "moderate" | "high";
  recommended: boolean;
  hazards: {
    reportId: string;
    category: string;
    description: string | null;
    impact: string;
    status: string;
    distanceFromRoute: number;
    contribution: number;
  }[];
  geometry: LatLng[];
};

type SafeRouteResponse = {
  routes: SafeRoute[];
  recommendedRouteId: string;
  reportsConsidered: number;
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

function formatDistance(meters: number) {
  return meters >= 1000
    ? `${(meters / 1000).toFixed(2)} km`
    : `${Math.round(meters)} m`;
}

function formatDuration(seconds: number) {
  const minutes = Math.round(seconds / 60);

  if (minutes < 60) return `${minutes} min`;

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  return `${hours} hr ${remainingMinutes} min`;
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

  // Safe Route state
  const [safeRouteMode, setSafeRouteMode] = useState(false);
  const [pointSelection, setPointSelection] = useState<"start" | "destination">("start");
  const [start, setStart] = useState<LatLng | null>(null);
  const [destination, setDestination] = useState<LatLng | null>(null);
  const [routeResult, setRouteResult] = useState<SafeRouteResponse | null>(null);
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);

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

  const selectedRoute = routeResult?.routes.find(
    (route) => route.id === selectedRouteId
  ) ?? routeResult?.routes[0] ?? null;

  function selectMapPoint(point: LatLng) {
    if (pointSelection === "start") {
      setStart(point);
      setPointSelection("destination");
    } else {
      setDestination(point);
    }

    setRouteResult(null);
    setSelectedRouteId(null);
    setRouteError(null);
  }

  function resetSafeRoute() {
    setStart(null);
    setDestination(null);
    setRouteResult(null);
    setSelectedRouteId(null);
    setRouteError(null);
    setPointSelection("start");
  }

  async function calculateSafeRoute() {
    if (!start || !destination) {
      setRouteError("Select both a starting point and a destination.");
      return;
    }

    setRouteLoading(true);
    setRouteError(null);
    setRouteResult(null);

    try {
      const result = (await api("/api/safe", {
        method: "POST",
        body: JSON.stringify({
          start: { lat: start[0], lng: start[1] },
          destination: { lat: destination[0], lng: destination[1] },
        }),
      })) as SafeRouteResponse;

      if (!result.routes?.length) {
        throw new Error("No routes were returned.");
      }

      setRouteResult(result);
      setSelectedRouteId(result.recommendedRouteId);
    } catch (e) {
      setRouteError(
        e instanceof Error ? e.message : "Could not calculate a safe route."
      );
    } finally {
      setRouteLoading(false);
    }
  }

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
      {/* Safe Route controls */}
<section className="safe-route-panel">
  <div className="safe-route-heading">
    <div className="safe-route-title">
      <span className="safe-route-icon">⌁</span>
      <div>
        <h3>Safe Route</h3>
        <p>Find a safer way across campus.</p>
      </div>
    </div>

   <button
  className="safe-route-close"
  onClick={() => {
    if (safeRouteMode) {
      setSafeRouteMode(false);
      resetSafeRoute();
    } else {
      setSafeRouteMode(true);
    }
  }}
>
  {safeRouteMode ? "Close Safe Route" : "Plan a Safe Route"}
</button>
  </div>

  {safeRouteMode && (
    <div className="safe-route-controls">
      <div className="safe-route-location-card">
        <div className="safe-route-location">
          <span className="location-marker start-marker">A</span>
          <div>
            <span className="location-label">STARTING POINT</span>
            <strong>
              {start
                ? `${start[0].toFixed(5)}, ${start[1].toFixed(5)}`
                : "Choose a starting point"}
            </strong>
          </div>
          <button
            className={`location-edit ${pointSelection === "start" ? "active" : ""}`}
            onClick={() => setPointSelection("start")}
          >
            Select
          </button>
        </div>

        <div className="location-connector">
          <span />
        </div>

        <div className="safe-route-location">
          <span className="location-marker destination-marker">B</span>
          <div>
            <span className="location-label">DESTINATION</span>
            <strong>
              {destination
                ? `${destination[0].toFixed(5)}, ${destination[1].toFixed(5)}`
                : "Choose your destination"}
            </strong>
          </div>
          <button
            className={`location-edit ${pointSelection === "destination" ? "active" : ""}`}
            onClick={() => setPointSelection("destination")}
            disabled={!start}
          >
            Select
          </button>
        </div>
      </div>

      <div className="safe-route-instruction">
        <span className="instruction-dot" />
        {!start
          ? "Click on the map to select your starting point."
          : !destination
            ? "Now select your destination on the map."
            : `Ready to find a safe route. Currently selecting: ${pointSelection === "start" ? "starting point" : "destination"}.`}
      </div>

      <div className="safe-route-actions">
        <button
          className="safe-route-reset"
          onClick={resetSafeRoute}
        >
          ↻ Reset
        </button>

        <button
          className="safe-route-submit"
          onClick={calculateSafeRoute}
          disabled={!start || !destination || routeLoading}
        >
          {routeLoading ? (
            "Calculating route..."
          ) : (
            <>⌁ Find safest route <span>→</span></>
          )}
        </button>
      </div>

      {routeError && (
        <p className="form-error" role="alert">
          {routeError}
        </p>
      )}

      {routeResult && (
        <div className="safe-route-results">
          <div className="safe-route-results-heading">
            <div>
              <h4>Route recommendations</h4>
              <p>
                Based on {routeResult.reportsConsidered} active reports.
              </p>
            </div>
            <span className="report-count">
              {routeResult.routes.length} {routeResult.routes.length === 1 ? "route" : "routes"}
            </span>
          </div>

          {routeResult.routes.map((route) => (
            <button
              key={route.id}
              className={`safe-route-option ${selectedRouteId === route.id ? "selected" : ""}`}
              onClick={() => setSelectedRouteId(route.id)}
              aria-pressed={selectedRouteId === route.id}
            >
              <div className="route-card-top">
                <div>
                  <span className={`route-risk-dot risk-dot-${route.riskLevel}`} />
                  <strong>
                    {route.recommended ? "Recommended route" : "Alternative route"}
                  </strong>
                </div>
                {route.recommended && (
                  <span className="route-recommended-label">BEST OPTION</span>
                )}
              </div>

              <div className="route-metrics">
                <div>
                  <strong>{formatDistance(route.distanceMeters)}</strong>
                  <span>Distance</span>
                </div>
                <div>
                  <strong>{formatDuration(route.durationSeconds)}</strong>
                  <span>Est. time</span>
                </div>
                <div>
                  <strong>{route.safetyScore}/100</strong>
                  <span>Safety score</span>
                </div>
              </div>

              <div className="route-card-bottom">
                <span className={`route-risk-label risk-${route.riskLevel}`}>
                  {route.riskLevel.toUpperCase()} RISK
                </span>
                <span>
                  {route.hazards.length === 0
                    ? "No nearby hazards"
                    : `${route.hazards.length} nearby hazards`}
                </span>
              </div>

              <div className="route-score-track">
                <div
                  className={`route-score-fill risk-fill-${route.riskLevel}`}
                  style={{ width: `${route.safetyScore}%` }}
                />
              </div>
            </button>
          ))}

          {selectedRoute && (
            <div className="safe-route-hazards">
              <h4>
                <span>⚑</span> Hazards along selected route
              </h4>

              {selectedRoute.hazards.length === 0 ? (
                <div className="no-hazards">
                  <span className="no-hazards-icon">✓</span>
                  <div>
                    <strong>No reported hazards nearby</strong>
                    <p>No unresolved reports were found within 35 metres of this route.</p>
                  </div>
                </div>
              ) : (
                <div className="hazard-list">
                  {selectedRoute.hazards.map((hazard) => (
                    <div key={hazard.reportId} className="safe-route-hazard">
                      <div>
                        <strong>
                          {CATEGORIES[hazard.category as CategoryId]?.label ??
                            hazard.category}
                        </strong>
                        <span>{hazard.distanceFromRoute} m from route</span>
                      </div>
                      <span className="hazard-impact">
                        {hazard.impact} impact
                      </span>
                      {hazard.description && <p>{hazard.description}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <p className="safe-route-disclaimer">
            Safety scores are estimates based on reported hazards, not a guarantee of road safety.
          </p>
        </div>
      )}
    </div>
  )}
</section>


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
          picker={
        safeRouteMode
        ? {
            value: pointSelection === "start" ? start : destination,
            onChange: selectMapPoint,
           }
        : undefined
          }
        safeRoutes={routeResult?.routes ?? []}
        selectedRouteId={selectedRouteId}
        startPoint={safeRouteMode ? start : null}
        destinationPoint={safeRouteMode ? destination : null}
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
