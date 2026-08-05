"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { AnalysisRunModel } from "../../generated/prisma/models";

interface Props {
  initialLatestRun: AnalysisRunModel | null;
  initialRecentRuns: AnalysisRunModel[];
  enabledKeywordCount: number;
}

interface KeywordProgress {
  keyword: string;
  status: "done" | "running" | "failed" | "waiting";
  collected: number;
  target: number;
}

interface RunDetail {
  run: AnalysisRunModel;
  logs: Array<{ id: string; level: string; message: string; createdAt: string }>;
  keywordProgress: KeywordProgress[];
  overallProgressPercent: number;
}

const STATUS_ICON: Record<KeywordProgress["status"], string> = {
  done: "✓",
  running: "⟳",
  failed: "✗",
  waiting: "○",
};

function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  return d.toLocaleString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function DashboardClient({ initialLatestRun, initialRecentRuns, enabledKeywordCount }: Props) {
  const [latestRun, setLatestRun] = useState(initialLatestRun);
  const [recentRuns, setRecentRuns] = useState(initialRecentRuns);
  const [detail, setDetail] = useState<RunDetail | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isRunning = latestRun?.status === "running";

  useEffect(() => {
    if (!isRunning || !latestRun) return;

    let cancelled = false;
    const poll = async () => {
      const res = await fetch(`/api/analysis/${latestRun.id}`);
      if (!res.ok || cancelled) return;
      const data: RunDetail = await res.json();
      if (cancelled) return;
      setDetail(data);
      setLatestRun(data.run);
      if (data.run.status !== "running") {
        const runsRes = await fetch("/api/analysis");
        if (!runsRes.ok || cancelled) return;
        const { runs } = await runsRes.json();
        setRecentRuns(runs.slice(0, 5));
      }
    };

    poll();
    const interval = setInterval(poll, 3000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [isRunning, latestRun?.id, latestRun]);

  async function handleRunAnalysis() {
    setError(null);
    setStarting(true);
    try {
      const res = await fetch("/api/analysis", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to start analysis.");
        return;
      }
      const runRes = await fetch(`/api/analysis/${data.runId}`);
      const runData: RunDetail = await runRes.json();
      setDetail(runData);
      setLatestRun(runData.run);
    } finally {
      setStarting(false);
    }
  }

  return (
    <>
      <h1>Trendyol Market Research</h1>
      <p className="text-dim mt-0">
        {enabledKeywordCount} keyword{enabledKeywordCount === 1 ? "" : "s"} enabled.{" "}
        <Link href="/keywords">Manage keywords</Link>
      </p>

      <div className="card">
        <h2>Last Analysis</h2>
        {latestRun ? (
          <>
            <div className="stat-grid">
              <div className="stat">
                <div className="value">{latestRun.keywordCount}</div>
                <div className="label">Keywords</div>
              </div>
              <div className="stat">
                <div className="value">{latestRun.resultCount}</div>
                <div className="label">Results</div>
              </div>
              <div className="stat">
                <div className="value">{latestRun.uniqueProductCount}</div>
                <div className="label">Products</div>
              </div>
              <div className="stat">
                <div className="value">{latestRun.uniqueSellerCount}</div>
                <div className="label">Sellers</div>
              </div>
            </div>
            <p className="text-dim">
              {formatDate(latestRun.startedAt)} — <span className={`badge ${latestRun.status}`}>{latestRun.status}</span>
            </p>
          </>
        ) : (
          <p className="empty-state">No analysis has been run yet.</p>
        )}

        <button className="primary" disabled={starting || isRunning} onClick={handleRunAnalysis}>
          {isRunning ? "Analysis Running…" : starting ? "Starting…" : "RUN FULL ANALYSIS"}
        </button>
        {error && (
          <p style={{ color: "var(--error)", marginTop: 12 }}>
            {error}
          </p>
        )}
      </div>

      {isRunning && detail && (
        <div className="card">
          <h2>Current Progress</h2>
          <div className="progress-bar-outer">
            <div className="progress-bar-inner" style={{ width: `${detail.overallProgressPercent}%` }} />
          </div>
          <p className="text-dim">{detail.overallProgressPercent}% of keywords processed</p>

          {detail.keywordProgress.map((kp) => (
            <div className="keyword-progress-row" key={kp.keyword}>
              <span className={`status-icon status-${kp.status}`}>{STATUS_ICON[kp.status]}</span>
              <span style={{ flex: 1 }}>{kp.keyword}</span>
              <span className="text-dim">
                {kp.status === "waiting" ? "waiting" : `${kp.collected}/${kp.target}`}
              </span>
            </div>
          ))}

          {detail.logs.length > 0 && (
            <div className="log-lines" style={{ marginTop: 16 }}>
              {detail.logs.map((log) => (
                <div key={log.id} className={log.level === "error" ? "log-error" : log.level === "warn" ? "log-warn" : ""}>
                  [{new Date(log.createdAt).toLocaleTimeString()}] {log.message}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {!isRunning && latestRun?.status && latestRun.status !== "running" && (
        <div className="card">
          <h2>{latestRun.status === "failed" ? "Analysis Failed" : "Analysis Complete"}</h2>
          <p>
            {latestRun.uniqueProductCount} unique products, {latestRun.uniqueSellerCount} sellers,{" "}
            {latestRun.successfulKeywords}/{latestRun.keywordCount} keywords succeeded.
          </p>
          {latestRun.failedKeywords > 0 && (
            <p style={{ color: "var(--warn)" }}>
              {latestRun.failedKeywords} keyword(s) failed — see Analysis History for details.
            </p>
          )}
          {latestRun.excelPath && (
            <a href={`/api/analysis/${latestRun.id}/download`}>
              <button className="primary">DOWNLOAD EXCEL</button>
            </a>
          )}
        </div>
      )}

      <div className="card">
        <h2>Recent Runs</h2>
        {recentRuns.length === 0 ? (
          <p className="empty-state">No runs yet.</p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Products</th>
                <th>Sellers</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {recentRuns.map((run) => (
                <tr key={run.id}>
                  <td>{formatDate(run.startedAt)}</td>
                  <td>{run.uniqueProductCount}</td>
                  <td>{run.uniqueSellerCount}</td>
                  <td>
                    <span className={`badge ${run.status}`}>{run.status}</span>
                  </td>
                  <td>
                    {run.excelPath && (
                      <a href={`/api/analysis/${run.id}/download`}>
                        <button className="secondary">Excel</button>
                      </a>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p style={{ marginTop: 12 }}>
          <Link href="/analyses">View full history →</Link>
        </p>
      </div>
    </>
  );
}
