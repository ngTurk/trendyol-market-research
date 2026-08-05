import { prisma } from "../../lib/db/client";

export const dynamic = "force-dynamic";

function formatDate(value: Date | null): string {
  if (!value) return "—";
  return value.toLocaleString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default async function AnalysesPage() {
  const runs = await prisma.analysisRun.findMany({
    orderBy: { startedAt: "desc" },
    include: { errors: true },
  });

  return (
    <>
      <h1>Analysis History</h1>
      <p className="text-dim mt-0">Every run is kept — historical snapshots are never overwritten.</p>

      {runs.length === 0 ? (
        <div className="card">
          <p className="empty-state">No analyses have been run yet.</p>
        </div>
      ) : (
        runs.map((run) => (
          <div className="card" key={run.id}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
              <div>
                <h2 style={{ marginBottom: 4 }}>{formatDate(run.startedAt)}</h2>
                <span className={`badge ${run.status}`}>{run.status}</span>
              </div>
              {run.excelPath && (
                <a href={`/api/analysis/${run.id}/download`}>
                  <button className="secondary">Excel</button>
                </a>
              )}
            </div>
            <div className="stat-grid" style={{ marginTop: 16 }}>
              <div className="stat">
                <div className="value">{run.uniqueProductCount}</div>
                <div className="label">Products</div>
              </div>
              <div className="stat">
                <div className="value">{run.uniqueSellerCount}</div>
                <div className="label">Sellers</div>
              </div>
              <div className="stat">
                <div className="value">{run.resultCount}</div>
                <div className="label">Observations</div>
              </div>
              <div className="stat">
                <div className="value">
                  {run.successfulKeywords}/{run.keywordCount}
                </div>
                <div className="label">Keywords OK</div>
              </div>
            </div>
            {run.errors.length > 0 && (
              <div style={{ marginTop: 12 }}>
                <p className="text-dim" style={{ marginBottom: 4 }}>
                  Failed keywords:
                </p>
                {run.errors.map((err) => (
                  <p key={err.id} style={{ fontSize: 13, color: "var(--warn)", margin: "2px 0" }}>
                    "{err.keywordValue}" — {err.reason}
                  </p>
                ))}
              </div>
            )}
          </div>
        ))
      )}
    </>
  );
}
