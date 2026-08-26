"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { SubmissionListItem, SubmissionVerdict } from "@/types";
import { VerdictBadge } from "@/components/verdict-badge";
import { formatTimeMs, formatMemoryKb, formatDate } from "@/lib/utils";
import {
  Terminal,
  Search,
  Filter,
  RefreshCw,
  Clock,
  User as UserIcon,
} from "lucide-react";

export default function SubmissionsPage() {
  const [submissions, setSubmissions] = useState<SubmissionListItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [usernameFilter, setUsernameFilter] = useState("");
  const [problemFilter, setProblemFilter] = useState("");
  const [verdictFilter, setVerdictFilter] = useState<string>("ALL");

  const fetchSubmissions = async () => {
    try {
      const data = await api.submissions.list({
        username: usernameFilter.trim() || undefined,
        problem_code: problemFilter.trim() || undefined,
        verdict: verdictFilter !== "ALL" ? verdictFilter : undefined,
        limit: 50,
      });
      setSubmissions(data);
    } catch {
      setSubmissions([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSubmissions();
    // Auto-refresh polling every 3 seconds for live submissions
    const interval = setInterval(fetchSubmissions, 3000);
    return () => clearInterval(interval);
  }, [usernameFilter, problemFilter, verdictFilter]);

  const handleFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchSubmissions();
  };

  return (
    <div className="space-y-6">
      {/* Title & Filter Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <Terminal className="h-6 w-6" />
            Submissions
          </h1>
          <p className="text-xs text-muted-foreground">
            Live queue and execution history of submitted solutions across all problems.
          </p>
        </div>

        {/* Filter Toolbar */}
        <form onSubmit={handleFilterSubmit} className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={usernameFilter}
            onChange={(e) => setUsernameFilter(e.target.value)}
            placeholder="User..."
            className="h-8 w-28 sm:w-32 rounded-lg bg-card border border-border px-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          />

          <input
            type="text"
            value={problemFilter}
            onChange={(e) => setProblemFilter(e.target.value)}
            placeholder="Problem code (e.g. A)..."
            className="h-8 w-32 sm:w-40 rounded-lg bg-card border border-border px-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary font-mono"
          />

          <select
            value={verdictFilter}
            onChange={(e) => setVerdictFilter(e.target.value)}
            className="h-8 rounded-lg bg-card border border-border px-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
          >
            <option value="ALL">All Verdicts</option>
            <option value="ACCEPTED">Accepted</option>
            <option value="WRONG_ANSWER">Wrong Answer</option>
            <option value="TIME_LIMIT_EXCEEDED">Time Limit Exceeded</option>
            <option value="MEMORY_LIMIT_EXCEEDED">Memory Limit Exceeded</option>
            <option value="RUNTIME_ERROR">Runtime Error</option>
            <option value="COMPILATION_ERROR">Compilation Error</option>
          </select>

          <button
            type="button"
            onClick={fetchSubmissions}
            className="h-8 px-2.5 rounded-lg bg-secondary text-secondary-foreground hover:bg-secondary/80 border border-border text-xs flex items-center gap-1 transition-colors"
            title="Refresh submissions"
          >
            <RefreshCw className="h-3 w-3" />
          </button>
        </form>
      </div>

      {/* Submissions Table */}
      <div className="border border-border/80 rounded-xl overflow-hidden bg-card shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="border-b border-border/60 bg-muted/40 text-xs font-semibold text-muted-foreground">
                <th className="py-3 px-4 w-20">ID</th>
                <th className="py-3 px-4 w-32">When</th>
                <th className="py-3 px-4 w-32">Author</th>
                <th className="py-3 px-4">Problem</th>
                <th className="py-3 px-4 w-28">Language</th>
                <th className="py-3 px-4 w-44">Verdict</th>
                <th className="py-3 px-4 w-24 text-right">Time</th>
                <th className="py-3 px-4 w-24 text-right">Memory</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-border/40 text-xs font-mono">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-muted-foreground">
                    Loading submissions...
                  </td>
                </tr>
              ) : submissions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-muted-foreground font-sans">
                    No submissions found.
                  </td>
                </tr>
              ) : (
                submissions.map((sub) => (
                  <tr
                    key={sub.id}
                    className="hover:bg-secondary/30 transition-colors group cursor-pointer"
                  >
                    {/* Numeric ID */}
                    <td className="py-3 px-4 font-bold text-foreground">
                      <Link
                        href={`/submissions/${sub.id}`}
                        className="hover:underline text-primary"
                      >
                        #{sub.numeric_id || sub.id.slice(0, 6)}
                      </Link>
                    </td>

                    {/* Time */}
                    <td className="py-3 px-4 text-muted-foreground font-sans">
                      {formatDate(sub.created_at)}
                    </td>

                    {/* Author */}
                    <td className="py-3 px-4 font-medium text-foreground">
                      <Link
                        href={`/profile/${sub.username}`}
                        className="hover:underline flex items-center gap-1.5"
                      >
                        <UserIcon className="h-3 w-3 text-muted-foreground" />
                        <span>{sub.username}</span>
                      </Link>
                    </td>

                    {/* Problem */}
                    <td className="py-3 px-4 font-sans font-medium text-foreground">
                      <Link
                        href={`/problems/${sub.problem_code}`}
                        className="hover:underline"
                      >
                        <span className="font-mono font-bold mr-1.5">
                          {sub.problem_code}.
                        </span>
                        <span>{sub.problem_title}</span>
                      </Link>
                    </td>

                    {/* Language */}
                    <td className="py-3 px-4 text-muted-foreground">
                      {sub.language}
                    </td>

                    {/* Verdict */}
                    <td className="py-3 px-4">
                      <Link href={`/submissions/${sub.id}`}>
                        <VerdictBadge
                          verdict={sub.verdict}
                          status={sub.status}
                        />
                      </Link>
                    </td>

                    {/* Time ms */}
                    <td className="py-3 px-4 text-right text-muted-foreground">
                      {formatTimeMs(sub.execution_time_ms)}
                    </td>

                    {/* Memory kb */}
                    <td className="py-3 px-4 text-right text-muted-foreground">
                      {formatMemoryKb(sub.peak_memory_kb)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
