"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { SubmissionDetail } from "@/types";
import { VerdictBadge } from "@/components/verdict-badge";
import { LiveSubmissionStepper } from "@/components/live-submission-stepper";
import { formatTimeMs, formatMemoryKb, formatDate } from "@/lib/utils";
import {
  Terminal,
  Clock,
  Cpu,
  User as UserIcon,
  Code2,
  Copy,
  Check,
  ArrowLeft,
  Loader2,
  AlertCircle,
  FileCode2,
  RefreshCw,
} from "lucide-react";

export default function SubmissionDetailPage() {
  const params = useParams();
  const id = String(params.id);
  const { user, isAdmin } = useAuth();

  const [submission, setSubmission] = useState<SubmissionDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const fetchSubmission = async () => {
    try {
      const data = await api.submissions.get(id);
      setSubmission(data);
    } catch (err: any) {
      setError(err.message || "Failed to load submission");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSubmission();
  }, [id]);

  const handleCopyCode = async () => {
    if (!submission?.source_code) return;
    try {
      await navigator.clipboard.writeText(submission.source_code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1500);
    } catch {}
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-muted-foreground text-sm font-mono">
        <Loader2 className="h-5 w-5 animate-spin mr-2" />
        Loading submission report...
      </div>
    );
  }

  if (error || !submission) {
    return (
      <div className="p-8 text-center space-y-4">
        <div className="text-rose-500 font-semibold">{error || "Submission not found"}</div>
        <Link
          href="/submissions"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-secondary text-xs font-medium"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Submissions
        </Link>
      </div>
    );
  }

  const isFinished = submission.status === "FINISHED";

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Top Header & Breadcrumbs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border/60">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Link
              href="/submissions"
              className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors"
            >
              <ArrowLeft className="h-3 w-3" /> Submissions
            </Link>
            <span className="text-muted-foreground/40">•</span>
            <span className="font-mono text-xs font-bold text-foreground">
              #{submission.numeric_id || submission.id.slice(0, 8)}
            </span>
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-3">
            <span>Submission #{submission.numeric_id || submission.id.slice(0, 8)}</span>
            <VerdictBadge verdict={submission.verdict} status={submission.status} />
          </h1>
        </div>

        <button
          onClick={fetchSubmission}
          className="self-start sm:self-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-secondary text-secondary-foreground text-xs hover:bg-secondary/80 border border-border transition-colors"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>

      {/* Live SSE progress runner if not yet finished */}
      {!isFinished && (
        <LiveSubmissionStepper
          submissionId={submission.id}
          initialData={submission}
          onFinish={(finalData) => fetchSubmission()}
        />
      )}

      {/* Overview Metadata Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl border border-border/80 bg-card shadow-sm space-y-1">
          <span className="text-xs text-muted-foreground">Problem</span>
          <Link
            href={`/problems/${submission.problem_code}`}
            className="font-medium text-sm text-foreground hover:text-primary transition-colors block truncate"
          >
            {submission.problem_code}. {submission.problem_title}
          </Link>
        </div>

        <div className="p-4 rounded-xl border border-border/80 bg-card shadow-sm space-y-1">
          <span className="text-xs text-muted-foreground">Author</span>
          <Link
            href={`/profile/${submission.username}`}
            className="font-medium text-sm text-foreground hover:text-primary transition-colors block font-mono"
          >
            {submission.username}
          </Link>
        </div>

        <div className="p-4 rounded-xl border border-border/80 bg-card shadow-sm space-y-1">
          <span className="text-xs text-muted-foreground">Peak Time</span>
          <div className="font-semibold font-mono text-sm text-foreground">
            {formatTimeMs(submission.execution_time_ms)}
          </div>
        </div>

        <div className="p-4 rounded-xl border border-border/80 bg-card shadow-sm space-y-1">
          <span className="text-xs text-muted-foreground">Peak Memory</span>
          <div className="font-semibold font-mono text-sm text-foreground">
            {formatMemoryKb(submission.peak_memory_kb)}
          </div>
        </div>
      </div>

      {/* Test Cases Results Breakdown */}
      {submission.test_results && submission.test_results.length > 0 && (
        <div className="rounded-xl border border-border/80 bg-card overflow-hidden shadow-sm space-y-0">
          <div className="px-4 py-3 border-b border-border/60 bg-muted/30 flex items-center justify-between">
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-muted-foreground">
              Test Execution Breakdown ({submission.passed_tests}/{submission.total_tests} Passed)
            </h3>
            {isAdmin && (
              <span className="text-[11px] text-amber-500 font-mono">
                Admin mode: full excerpts available
              </span>
            )}
          </div>

          <div className="divide-y divide-border/40 font-mono text-xs">
            {submission.test_results.map((tr) => (
              <div key={tr.id} className="p-3.5 hover:bg-secondary/20 transition-colors space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="font-bold text-foreground">
                      Test #{tr.test_number}
                    </span>
                    <VerdictBadge verdict={tr.verdict} showIcon={false} />
                  </div>

                  <div className="flex items-center gap-4 text-muted-foreground">
                    <span>{formatTimeMs(tr.execution_time_ms)}</span>
                    <span>{formatMemoryKb(tr.memory_kb)}</span>
                  </div>
                </div>

                {tr.checker_message && (
                  <p className="text-[11px] text-muted-foreground font-sans">
                    {tr.checker_message}
                  </p>
                )}

                {/* Excerpt inspection if available (e.g. for admin or samples) */}
                {tr.stdout_excerpt && (
                  <div className="mt-2 rounded bg-zinc-950 p-2 text-[11px] text-zinc-300 overflow-x-auto">
                    <span className="text-zinc-500 font-bold block mb-1">Output Excerpt:</span>
                    <pre>{tr.stdout_excerpt}</pre>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Compilation Output if error */}
      {submission.compiler_output && (
        <div className="rounded-xl border border-rose-500/30 bg-zinc-950 p-4 shadow-sm space-y-2">
          <div className="flex items-center gap-2 text-rose-400 font-semibold text-xs font-mono">
            <FileCode2 className="h-4 w-4" />
            <span>Compiler Output / Diagnostic Log</span>
          </div>
          <pre className="text-xs font-mono text-rose-300 overflow-x-auto whitespace-pre-wrap">
            {submission.compiler_output}
          </pre>
        </div>
      )}

      {/* Source Code Viewer */}
      <div className="rounded-xl border border-border/80 bg-card overflow-hidden shadow-sm">
        <div className="px-4 py-2.5 bg-muted/40 border-b border-border/60 flex items-center justify-between text-xs font-mono text-muted-foreground">
          <span>Source Code ({submission.language})</span>
          <button
            onClick={handleCopyCode}
            className="flex items-center gap-1 hover:text-foreground transition-colors"
          >
            {copiedCode ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-500" />
                <span className="text-emerald-500">Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copy Source</span>
              </>
            )}
          </button>
        </div>

        <pre className="p-4 bg-zinc-950 text-zinc-100 font-mono text-xs overflow-x-auto leading-relaxed">
          <code>{submission.source_code}</code>
        </pre>
      </div>
    </div>
  );
}
