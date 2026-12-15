import PageHead from "@/components/PageHead";
import ReportsTable from "@/components/ReportsTable";
import { requireRole } from "@/lib/server-auth";
import { fetchAllReportsForAdmin } from "@/lib/server/services/report-service";
import { CATEGORIES } from "@/lib/categories";

export const dynamic = "force-dynamic";
export const metadata = { title: "Dashboard | NagarNazar" };

export default async function Dashboard() {
  const user = await requireRole("admin");
  const reports = await fetchAllReportsForAdmin();

  const open = reports.filter((r) => r.status === "open").length;
  const inProgress = reports.filter((r) => r.status === "in_progress").length;
  const resolved = reports.filter((r) => r.status === "resolved").length;

  const byCategory = Object.entries(
    reports.reduce<Record<string, number>>((acc, r) => {
      acc[r.category] = (acc[r.category] ?? 0) + 1;
      return acc;
    }, {})
  ).sort((a, b) => b[1] - a[1]);

  return (
    <div className="wrap page">
      <PageHead
        title="One dashboard for every department."
        sub="A prioritised, evidence-backed worklist instead of scattered complaints."
      />

      <div className="tiles">
        <div className="tile">
          <div className="num">{open}</div>
          <div className="lbl">Open</div>
        </div>

        <div className="tile">
          <div className="num">{inProgress}</div>
          <div className="lbl">In progress</div>
        </div>

        <div className="tile">
          <div className="num">{resolved}</div>
          <div className="lbl">Resolved</div>
        </div>

        <div className="tile">
          <div className="num">{reports.length}</div>
          <div className="lbl">Total reports</div>
        </div>
      </div>

      <div className="dash-grid">
        <div className="dash-cell">
          <h3>Report overview</h3>

          <table>
            <thead>
              <tr>
                <th>Status</th>
                <th>Count</th>
              </tr>
            </thead>

            <tbody>
              <tr>
                <td>Open</td>
                <td>{open}</td>
              </tr>
              <tr>
                <td>In progress</td>
                <td>{inProgress}</td>
              </tr>
              <tr>
                <td>Resolved</td>
                <td>{resolved}</td>
              </tr>
              <tr>
                <td>Total</td>
                <td>{reports.length}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="dash-cell">
          <h3>Reports by category</h3>

          {byCategory.length === 0 ? (
            <p className="muted">No reports yet.</p>
          ) : (
            byCategory.map(([category, count]) => (
              <div className="cat-row" key={category}>
                <span>
                  {CATEGORIES[category as keyof typeof CATEGORIES]?.label ??
                    category}
                </span>
                <span className="cat-count">{count}</span>
              </div>
            ))
          )}
        </div>
      </div>

      <h2 className="subhead">Worklist</h2>

      <ReportsTable initial={reports} />
    </div>
  );
}