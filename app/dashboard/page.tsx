
import Link from "next/link";
import PageHead from "@/components/PageHead";
import ReportsTable from "@/components/ReportsTable";
import { requireRole } from "@/lib/server-auth";
import { fetchAdminDashboardData } from "@/lib/server/services/report-service";
import { CATEGORIES } from "@/lib/categories";

export const dynamic = "force-dynamic";
export const metadata = { title: "Dashboard | NagarNazar" };

const PAGE_SIZE = 20;

type DashboardProps = {
  searchParams: Promise<{
    page?: string;
  }>;
};

export default async function Dashboard({
  searchParams,
}: DashboardProps) {
  await requireRole("admin");

  const params = await searchParams;

  const requestedPage = Math.max(
    1,
    Number.parseInt(params.page ?? "1", 10) || 1
  );

  const categoryIds = Object.keys(CATEGORIES);

  const dashboard = await fetchAdminDashboardData(
    requestedPage,
    PAGE_SIZE,
    categoryIds
  );

  const {
    reports,
    page,
    total,
    totalPages,
    stats,
  } = dashboard;

  const byCategory = stats.byCategory
    .filter((item) => item.count > 0)
    .sort((a, b) => b.count - a.count);

  return (
    <div className="wrap page">
      <PageHead
        title="One dashboard for every department."
        sub="A prioritised, evidence-backed worklist instead of scattered complaints."
      />

      <div className="tiles">
        <div className="tile">
          <div className="num">{stats.open}</div>
          <div className="lbl">Open</div>
        </div>

        <div className="tile">
          <div className="num">{stats.inProgress}</div>
          <div className="lbl">In progress</div>
        </div>

        <div className="tile">
          <div className="num">{stats.resolved}</div>
          <div className="lbl">Resolved</div>
        </div>

        <div className="tile">
          <div className="num">{total}</div>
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
                <td>{stats.open}</td>
              </tr>
              <tr>
                <td>In progress</td>
                <td>{stats.inProgress}</td>
              </tr>
              <tr>
                <td>Resolved</td>
                <td>{stats.resolved}</td>
              </tr>
              <tr>
                <td>Total</td>
                <td>{total}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="dash-cell">
          <h3>Reports by category</h3>

          {byCategory.length === 0 ? (
            <p className="muted">No reports yet.</p>
          ) : (
            byCategory.map(({ category, count }) => (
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

      <div className="pagination">
        <span className="muted">
          Showing {total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1}
          {" – "}
          {Math.min(page * PAGE_SIZE, total)} of {total} reports
        </span>

        <div className="pagination-controls">
          {page > 1 ? (
            <Link
              href={`/dashboard?page=${page - 1}`}
              className="btn"
            >
              Previous
            </Link>
          ) : (
            <span className="btn disabled">Previous</span>
          )}

          <span className="page-indicator">
            Page {page} of {totalPages}
          </span>

          {page < totalPages ? (
            <Link
              href={`/dashboard?page=${page + 1}`}
              className="btn"
            >
              Next
            </Link>
          ) : (
            <span className="btn disabled">Next</span>
          )}
        </div>
      </div>
    </div>
  );
}
