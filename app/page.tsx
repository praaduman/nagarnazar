
import Link from "next/link";
import MapExplorer from "@/components/MapExplorer";
import { fetchReports } from "@/lib/server/services/report-service";
import { CAMPUS } from "@/lib/config";

export const dynamic = "force-dynamic";

export default async function Home() {
  const reports = await fetchReports();

  const openReports = reports.filter(
    (r) => r.status !== "resolved"
  ).length;

  const categoriesInUse = new Set(
    reports.map((r) => r.category)
  ).size;

  return (
    <>
      <section className="hero">
        <div className="wrap">
          <div className="hero-top">
            <div>
              <div className="eyebrow-line">
                {CAMPUS.name}, campus pilot
              </div>

              <h1>See campus issues. Report them. Track their resolution.</h1>

              <p className="hero-sub">
                NagarNazar brings campus infrastructure complaints onto a
                shared map, making issues easier to report, locate and track.
              </p>
            </div>

            <div className="hero-stats">
              <div className="stat">
                <div className="num">{reports.length}</div>
                <div className="lbl">Total reports</div>
              </div>

              <div className="stat">
                <div className="num">{openReports}</div>
                <div className="lbl">Active reports</div>
              </div>

              <div className="stat">
                <div className="num">{categoriesInUse}</div>
                <div className="lbl">Categories reported</div>
              </div>
            </div>
          </div>

          <MapExplorer compact />

          <div className="hero-actions">
            <Link href="/report" className="btn btn-primary">
              Report an issue
            </Link>

            <Link href="/map" className="btn btn-ghost">
              Open the full map
            </Link>
          </div>
        </div>
      </section>

      <div className="lane" />

      <section className="section">
        <div className="wrap">
          <div className="section-head">
            <h2>From reporting to resolution.</h2>
            <p>
              A shared system for reporting infrastructure problems,
              documenting evidence and tracking their status.
            </p>
          </div>

          <div className="feat-grid">
            <div className="feat">
              <div className="f-index">01</div>
              <h3>Report with evidence</h3>
              <p>
                Submit an issue with its category, location, description
                and a photo to help document the problem.
              </p>
            </div>

            <div className="feat">
              <div className="f-index">02</div>
              <h3>See issues on a shared map</h3>
              <p>
                Reports appear on a map so users can see reported
                infrastructure problems and their current status.
              </p>
            </div>

            <div className="feat">
              <div className="f-index">03</div>
              <h3>Track resolution</h3>
              <p>
                Administrators manage reports and update them through
                Open, In Progress and Resolved.
              </p>
              <Link href="/dashboard" className="inline-link">
                View dashboard
              </Link>
            </div>
          </div>
        </div>
      </section>

      <div className="lane" />

      <section className="section">
        <div className="wrap">
          <div className="section-head">
            <h2>Report an issue in under 60 seconds.</h2>
            <p>Photo, category and location. The rest is straightforward.</p>
          </div>

          <div className="steps-row">
            <div className="step">
              <div className="s-num">01</div>
              <div>
                <h4>Choose the location</h4>
                <p>
                  Drop a pin directly on the map or use your current location.
                </p>
              </div>
            </div>

            <div className="step">
              <div className="s-num">02</div>
              <div>
                <h4>Describe the problem</h4>
                <p>
                  Choose a category, describe the issue and attach a photo
                  if available.
                </p>
              </div>
            </div>

            <div className="step">
              <div className="s-num">03</div>
              <div>
                <h4>Track its progress</h4>
                <p>
                  Follow the report as administrators update its status
                  until it is resolved.
                </p>
              </div>
            </div>
          </div>

          <div className="hero-actions">
            <Link href="/report" className="btn btn-primary">
              Report an issue
            </Link>

            <Link href="/login" className="btn btn-ghost">
              Log in
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
