"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";
import { SubmissionListItem, SubmissionVerdict } from "@/types";
import { VerdictBadge } from "@/components/verdict-badge";
import { formatTimeMs, formatMemoryKb, formatDate } from "@/lib/utils";
import {
  Terminal,
  RefreshCw,
  Play,
  RotateCcw,
  User as UserIcon,
  Search,
  Loader2,
  ArrowLeft,
} from "lucide-react";

export default function AdminSubmissionsPage() {
  const { isAdmin, loading: authLoading } = useAuth();
  const router = useRouter();

  const [submissions, setSubmissions] = useState<SubmissionListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [rerunningId, setRerunningId] = useState<string | null>(null);

  // Filters
  const [username, setUsername] = useState("");
  const [problemCode, setProblemCode] = useState("");
  const [verdict, setVerdict] = useState<string>("ALL");

  const fetchSubmissions = async () => {
    try {
      const data = await api.submissions.list({
        username: username.trim() || undefined,
        problem_code: problemCode.trim() || undefined,
        verdict: verdict !== "ALL" ? verdict : undefined,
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
    if (!authLoading && !isAdmin) {
      router.push("/");
      return;
    }
    if (isAdmin) {
      fetchSubmissions();
      const interval = setInterval(fetchSubmissions, 4000);
      return () => clearInterval(interval);
    }
  }, [isAdmin, authLoading, username, problemCode, verdict, router]);

  const handleRerun = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setRerunningId(id);
    try {
      await api.admin.rerunSubmission(id);
      await fetchSubmissions();
    } catch (err: any) {
      alert(err.message || "Failed to rerun submission");
    } finally {
      setRerunningId(null);
    }
  };

  if (loading || authLoading) {
    return (
      <div className="flex items-center justify-center py-24 text-muted-foreground text-sm font-mono">
        <Loader2 className="h-5 w-5 animate-spin mr-2" />
        Loading submission log...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Link
              href="/admin"
              className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors"
            >
              <ArrowLeft className="h-3 w-3" /> Admin Dashboard
            </Link>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <Terminal className="h-6 w-6" />
            All Platform Submissions
          </h1>
          <p className="text-xs text-muted-foreground">
            Inspect execution details, view hidden test evaluations, and re-run submissions through the judge queue.
          </p>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Username..."
            className="h-8 w-28 rounded-lg bg-card border border-border px-2.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          />

          <input
            type="text"
            value={problemCode}
            onChange={(e) => setProblemCode(e.target.value)}
            placeholder="Code (A)..."
            className="h-8 w-24 rounded-lg bg-card border border-border px-2.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary font-mono"
          />

          <select
            value={verdict}
            onChange={(e) => setVerdict(e.target.value)}
            className="h-8 rounded-lg bg-card border border-border px-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
          >
            <option value="ALL">All Verdicts</option>
            <option value="ACCEPTED">Accepted</option>
            <option value="WRONG_ANSWER">Wrong Answer</option>
            <option value="TIME_LIMIT_EXCEEDED">TLE</option>
            <option value="MEMORY_LIMIT_EXCEEDED">MLE</option>
            <option value="RUNTIME_ERROR">RTE</option>
            <option value="COMPILATION_ERROR">CE</option>
          </select>

          <button
            onClick={fetchSubmissions}
            className="h-8 px-2.5 rounded-lg bg-secondary text-secondary-foreground hover:bg-secondary/80 border border-border text-xs flex items-center gap-1"
          >
            <RefreshCw className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Submissions Table */}
      <div className="border border-border/80 rounded-xl overflow-hidden bg-card shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="border-b border-border/60 bg-muted/40 text-xs font-semibold text-muted-foreground">
                <th className="py-3 px-4 w-20">ID</th>
                <th className="py-3 px-4 w-32">When</th>
                <th className="py-3 px-4 w-32">User</th>
                <th className="py-3 px-4">Problem</th>
                <th className="py-3 px-4 w-24">Language</th>
                <th className="py-3 px-4 w-44">Verdict</th>
                <th className="py-3 px-4 w-20 text-right">Time</th>
                <th className="py-3 px-4 w-20 text-right">Memory</th>
                <th className="py-3 px-4 w-24 text-right">Action</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-border/40 text-xs font-mono">
              {submissions.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-muted-foreground font-sans">
                    No submissions match your filters.
                  </td>
                </tr>
              ) : (
                submissions.map((sub) => (
                  <tr key={sub.id} className="hover:bg-secondary/20 transition-colors">
                    {/* ID */}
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

                    {/* User */}
                    <td className="py-3 px-4 text-foreground font-medium">
                      <Link
                        href={`/profile/${sub.username}`}
                        className="hover:underline flex items-center gap-1.5"
                      >
                        <UserIcon className="h-3 w-3 text-muted-foreground" />
                        <span>{sub.username}</span>
                      </Link>
                    </td>

                    {/* Problem */}
                    <td className="py-3 px-4 font-sans text-foreground">
                      <Link
                        href={`/problems/${sub.problem_code}`}
                        className="hover:underline"
                      >
                        <span className="font-mono font-bold mr-1">{sub.problem_code}.</span>
                        <span>{sub.problem_title}</span>
                      </Link>
                    </td>

                    {/* Language */}
                    <td className="py-3 px-4 text-muted-foreground">{sub.language}</td>

                    {/* Verdict */}
                    <td className="py-3 px-4">
                      <Link href={`/submissions/${sub.id}`}>
                        <VerdictBadge verdict={sub.verdict} status={sub.status} />
                      </Link>
                    </td>

                    {/* Time */}
                    <td className="py-3 px-4 text-right text-muted-foreground">
                      {formatTimeMs(sub.execution_time_ms)}
                    </td>

                    {/* Memory */}
                    <td className="py-3 px-4 text-right text-muted-foreground">
                      {formatMemoryKb(sub.peak_memory_kb)}
                    </td>

                    {/* Re-run button */}
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={(e) => handleRerun(e, sub.id)}
                        disabled={rerunningId === sub.id}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-secondary hover:bg-secondary/80 text-[11px] text-foreground font-mono transition-colors disabled:opacity-50"
                        title="Re-run this submission in judge worker"
                      >
                        {rerunningId === sub.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <RotateCcw className="h-3 w-3" />
                        )}
                        <span>Re-run</span>
                      </button>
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
