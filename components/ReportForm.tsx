
"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";

import { useAuth } from "./AuthProvider";
import { api, useReports } from "@/lib/client";
import { CATEGORIES, CATEGORY_IDS } from "@/lib/categories";
import type { CategoryId, Impact, LatLng } from "@/lib/types";
import type { DatabaseReport, AIAnalysis } from "@/lib/types/report";

const CampusMap = dynamic(() => import("./CampusMap"), {
  ssr: false,
});

interface DuplicateCandidate {
  id: string;
  category: string;
  description: string;
  distance_meters: number;
  image_similarity_score: number | null;
  duplicate_score: number;
}

interface Result {
  report: DatabaseReport;
  potentialDuplicates?: DuplicateCandidate[];
}

async function shrinkImage(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);

  try {
    for (const [max, quality] of [
      [800, 0.72],
      [640, 0.55],
      [480, 0.4],
    ] as const) {
      const scale = Math.min(
        1,
        max / Math.max(bmp.width, bmp.height)
      );

      const canvas = document.createElement("canvas");

      canvas.width = Math.round(bmp.width * scale);
      canvas.height = Math.round(bmp.height * scale);

      const context = canvas.getContext("2d");

      if (!context) {
        throw new Error("Could not process this image.");
      }

      context.drawImage(
        bmp,
        0,
        0,
        canvas.width,
        canvas.height
      );

      const url = canvas.toDataURL("image/jpeg", quality);

      if (url.length < 600_000) {
        return url;
      }
    }

    throw new Error("That photo is too large to upload.");
  } finally {
    bmp.close();
  }
}

export default function ReportForm() {
  const { user, loading: authLoading } = useAuth();
  const { reports, reload } = useReports();

  const [category, setCategory] =
    useState<CategoryId>("pothole");

  const [impact, setImpact] =
    useState<Impact>("moderate");

  const [notes, setNotes] = useState("");

  const [photo, setPhoto] = useState<{
    url: string;
    name: string;
    file: File;
  } | null>(null);

  const [point, setPoint] = useState<LatLng | null>(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  const [potentialDuplicates, setPotentialDuplicates] =
    useState<DuplicateCandidate[]>([]);

  const [pendingImageEmbedding, setPendingImageEmbedding] =
    useState<number[] | null>(null);

  const fileRef = useRef<HTMLInputElement>(null);

  const active = useMemo(
    () => reports.filter((report) => report.status !== "resolved"),
    [reports]
  );

  function clearDuplicateState() {
    setPotentialDuplicates([]);
    setPendingImageEmbedding(null);
  }

  async function onPhoto(file?: File) {
    if (!file) return;

    setError(null);
    clearDuplicateState();

    try {
      const imageUrl = await shrinkImage(file);

      setPhoto({
        url: imageUrl,
        name: file.name,
        file,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Couldn't read that image. Try a JPEG or PNG."
      );
    }
  }

  function updatePoint(nextPoint: LatLng | null) {
    setPoint(nextPoint);
    clearDuplicateState();
  }

  function useMyLocation() {
    if (!navigator.geolocation) {
      setError(
        "This browser can't share your location. Tap the map instead."
      );
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        updatePoint([
          position.coords.latitude,
          position.coords.longitude,
        ]);
        setError(null);
      },
      () => {
        setError(
          "Location was blocked. Tap the map to set the spot instead."
        );
      },
      {
        enableHighAccuracy: true,
        timeout: 8000,
      }
    );
  }

  async function submitReport(skipDuplicateCheck = false) {
    if (!point || busy) return;

    setBusy(true);
    setError(null);
    setResult(null);

    try {
      let imageEmbedding = pendingImageEmbedding;

      // First submission: calculate image similarity and check nearby reports.
      if (!skipDuplicateCheck) {
        setPotentialDuplicates([]);

        const duplicateResponse = await api<{
          potentialDuplicates: DuplicateCandidate[];
          imageEmbedding: number[] | null;
        }>("/api/reports/duplicates", {
          method: "POST",
          body: JSON.stringify({
            lat: point[0],
            lng: point[1],
            category,
            photo: photo?.url ?? null,
          }),
        });

        imageEmbedding = duplicateResponse.imageEmbedding;

        setPendingImageEmbedding(imageEmbedding);

        if (duplicateResponse.potentialDuplicates.length > 0) {
          setPotentialDuplicates(
            duplicateResponse.potentialDuplicates
          );
          return;
        }
      }

      // If the user chooses to submit despite the warning,
      // reuse the embedding generated during the first check.
      let aiAnalysis: AIAnalysis | null = null;

      if (category === "pothole" && photo?.file) {
        const formData = new FormData();
        formData.append("file", photo.file);

        const aiResponse = await fetch("/api/ai/analyze", {
          method: "POST",
          body: formData,
        });

        if (!aiResponse.ok) {
          throw new Error(
            "AI analysis failed. Please try again."
          );
        }

        aiAnalysis = await aiResponse.json();
      }

      const response = await api<Result>("/api/reports", {
        method: "POST",
        body: JSON.stringify({
          category,
          impact,
          description: notes,
          lat: point[0],
          lng: point[1],
          photo: photo?.url ?? null,
          aiAnalysis,
          imageEmbedding,
        }),
      });

      setResult(response);

      setPotentialDuplicates([]);
      setPendingImageEmbedding(null);

      setNotes("");
      setPhoto(null);
      setPoint(null);

      if (fileRef.current) {
        fileRef.current.value = "";
      }

      await reload();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not submit the report."
      );
    } finally {
      setBusy(false);
    }
  }

  if (authLoading) {
    return (
      <div className="form-card skeleton" aria-busy="true" />
    );
  }

  if (!user) {
    return (
      <div className="form-card">
        <h3>Log in to report</h3>

        <p className="muted">
          Reports are tied to a campus account so you can track
          your submissions.
        </p>

        <Link
          className="btn btn-primary"
          href="/login?next=/report"
        >
          Go to log in
        </Link>
      </div>
    );
  }

  return (
    <div className="flow">
      <form
        className="form-card"
        onSubmit={(event) => {
          event.preventDefault();
          void submitReport();
        }}
      >
        <div className="field">
          <label htmlFor="cat">Category</label>

          <select
            id="cat"
            value={category}
            onChange={(event) => {
              setCategory(event.target.value as CategoryId);
              clearDuplicateState();
            }}
          >
            {CATEGORY_IDS.map((item) => (
              <option key={item} value={item}>
                {CATEGORIES[item].label}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="impact">How bad is it?</label>

          <select
            id="impact"
            value={impact}
            onChange={(event) =>
              setImpact(event.target.value as Impact)
            }
          >
            <option value="minor">Minor, an annoyance</option>
            <option value="moderate">
              Moderate, slows people down
            </option>
            <option value="severe">
              Severe, someone could get hurt
            </option>
          </select>
        </div>

        <div className="field">
          <label htmlFor="photo">Photo</label>

          <input
            id="photo"
            ref={fileRef}
            type="file"
            accept="image/*"
            capture="environment"
            hidden
            onChange={(event) =>
              onPhoto(event.target.files?.[0])
            }
          />

          <button
            type="button"
            className={`photo-drop${photo ? " filled" : ""}`}
            onClick={() => fileRef.current?.click()}
          >
            {photo
              ? `${photo.name} attached. Tap to replace`
              : "Tap to take or attach a photo"}
          </button>

          {photo && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              className="photo-preview"
              src={photo.url}
              alt="Selected photo preview"
            />
          )}
        </div>

        <div className="field">
          <label htmlFor="notes">Notes (optional)</label>

          <textarea
            id="notes"
            rows={3}
            maxLength={500}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Describe the issue..."
          />
        </div>

        <div className="field">
          <label>Location</label>

          {point ? (
            <div className="geo-row">
              <span className="dot2" />
              Location selected: {point[0].toFixed(5)},{" "}
              {point[1].toFixed(5)}
            </div>
          ) : (
            <div className="geo-row muted">
              Tap the map to drop a pin, or use your location.
            </div>
          )}

          <button
            type="button"
            className="btn btn-ghost small"
            onClick={useMyLocation}
          >
            Use my location
          </button>
        </div>

        {potentialDuplicates.length > 0 && (
          <div className="result">
            <h3>Similar reports found</h3>

            <p>
              Existing reports of this category were found near
              your selected location. Check whether one describes
              the same issue.
            </p>

            {potentialDuplicates.map((report) => (
              <div key={report.id} className="result">
                <strong>
                  {CATEGORIES[
                    report.category as CategoryId
                  ]?.label ?? report.category}
                </strong>

                <p>
                  {report.description ||
                    "No description provided."}
                </p>

                <p>
                  Location: {report.distance_meters} metres away
                </p>

                <p>
                  Image similarity:{" "}
                  {report.image_similarity_score === null
                    ? "Unavailable"
                    : `${report.image_similarity_score}%`}
                </p>

                <p>
                  Overall duplicate score:{" "}
                  {report.duplicate_score}%
                </p>

                <Link href="/map">
                  View reports on map
                </Link>
              </div>
            ))}

            <button
              type="button"
              className="btn btn-primary"
              disabled={busy}
              onClick={() => void submitReport(true)}
            >
              {busy
                ? "Submitting..."
                : "Submit as a separate report"}
            </button>

            <button
              type="button"
              className="btn btn-ghost"
              disabled={busy}
              onClick={() => {
                setPotentialDuplicates([]);
                setPendingImageEmbedding(null);
              }}
            >
              Cancel
            </button>
          </div>
        )}

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <div className="submit-row">
          <button
            className="btn btn-primary"
            disabled={!point || busy}
          >
            {busy
              ? category === "pothole" && photo
                ? "Analyzing & submitting..."
                : "Checking & submitting..."
              : "Submit report"}
          </button>

          {!point && (
            <span className="hint">
              Pick a location first.
            </span>
          )}
        </div>

        {result && (
          <div className="result" role="status">
            <p>
              <b>Report submitted successfully.</b> Report ID:{" "}
              {result.report.id}
            </p>

            <Link href="/map">
              See it on the map
            </Link>
          </div>
        )}
      </form>

      <div className="picker-col">
        <CampusMap
          reports={active}
          height={440}
          picker={{
            value: point,
            onChange: updatePoint,
          }}
        />

        <ol className="step-list compact">
          <li className="step">
            <div className="s-num">01</div>

            <div>
              <h4>Choose a location</h4>
              <p>
                Drop a pin directly on the map or use your
                current location.
              </p>
            </div>
          </li>

          <li className="step">
            <div className="s-num">02</div>

            <div>
              <h4>Describe the issue</h4>
              <p>
                Select a category, indicate the impact and attach
                photographic evidence if available.
              </p>
            </div>
          </li>

          <li className="step">
            <div className="s-num">03</div>

            <div>
              <h4>Track your report</h4>
              <p>
                Your report is stored and its status can be
                tracked as it moves through Open, In Progress
                and Resolved.
              </p>
            </div>
          </li>
        </ol>
      </div>
    </div>
  );
}
