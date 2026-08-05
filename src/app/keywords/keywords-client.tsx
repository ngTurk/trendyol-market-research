"use client";

import { useState } from "react";
import type { KeywordModel } from "../../generated/prisma/models";

interface Props {
  initialKeywords: KeywordModel[];
}

export function KeywordsClient({ initialKeywords }: Props) {
  const [keywords, setKeywords] = useState(initialKeywords);
  const [value, setValue] = useState("");
  const [group, setGroup] = useState("");
  const [maxResults, setMaxResults] = useState(40);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    const res = await fetch("/api/keywords");
    const data = await res.json();
    setKeywords(data.keywords);
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!value.trim()) return;

    const res = await fetch("/api/keywords", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ value, group: group || null, maxResults }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error);
      return;
    }
    setValue("");
    setGroup("");
    await refresh();
  }

  async function toggleEnabled(id: string, enabled: boolean) {
    await fetch(`/api/keywords/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled }),
    });
    await refresh();
  }

  async function handleDelete(id: string) {
    await fetch(`/api/keywords/${id}`, { method: "DELETE" });
    await refresh();
  }

  const enabledCount = keywords.filter((k) => k.enabled).length;

  return (
    <>
      <h1>Keywords</h1>
      <p className="text-dim mt-0">
        {enabledCount} of {keywords.length} enabled. Every "Run Full Analysis" processes all enabled keywords.
      </p>

      <div className="card">
        <h2>Add Keyword</h2>
        <form className="keyword-form" onSubmit={handleAdd}>
          <input
            type="text"
            placeholder="e.g. duvar halısı"
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
          <input
            type="text"
            placeholder="Group (optional)"
            value={group}
            onChange={(e) => setGroup(e.target.value)}
          />
          <input
            type="number"
            min={1}
            max={200}
            value={maxResults}
            onChange={(e) => setMaxResults(Number(e.target.value))}
          />
          <button className="primary" type="submit">
            Add
          </button>
        </form>
        {error && <p style={{ color: "var(--error)" }}>{error}</p>}
      </div>

      <div className="card">
        <h2>All Keywords</h2>
        {keywords.length === 0 ? (
          <p className="empty-state">No keywords yet — add one above.</p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Keyword</th>
                <th>Group</th>
                <th>Max Results</th>
                <th>Last Analyzed</th>
                <th>Enabled</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {keywords.map((kw) => (
                <tr key={kw.id}>
                  <td>{kw.value}</td>
                  <td className="text-dim">{kw.group ?? "—"}</td>
                  <td>{kw.maxResults}</td>
                  <td className="text-dim">
                    {kw.lastAnalyzedAt ? new Date(kw.lastAnalyzedAt).toLocaleDateString() : "never"}
                  </td>
                  <td>
                    <input
                      type="checkbox"
                      checked={kw.enabled}
                      onChange={(e) => toggleEnabled(kw.id, e.target.checked)}
                    />
                  </td>
                  <td>
                    <button className="secondary" onClick={() => handleDelete(kw.id)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
