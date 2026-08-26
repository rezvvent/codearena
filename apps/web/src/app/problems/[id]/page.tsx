"use client";

import React, { useEffect, useState, useRef, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { ProblemDetail, SubmissionLanguage, SubmissionDetail } from "@/types";
import { MarkdownRenderer } from "@/components/markdown-renderer";
import { CodeEditor } from "@/components/code-editor";
import { DifficultyBadge } from "@/components/difficulty-badge";
import { LiveSubmissionStepper } from "@/components/live-submission-stepper";
import { STARTER_TEMPLATES, formatTimeMs, formatMemoryKb } from "@/lib/utils";
import {
  Clock,
  Cpu,
  Copy,
  Check,
  Send,
  Loader2,
  AlertCircle,
  Code2,
  CheckCircle2,
  ArrowLeft,
} from "lucide-react";

export default function ProblemDetailPage() {
  const params = useParams();
  const router = useRouter();
  const idOrCode = String(params.id);
  const { user } = useAuth();

  const [problem, setProblem] = useState<ProblemDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Editor & Submission state
  const [language, setLanguage] = useState<SubmissionLanguage>("cpp20");
  const [code, setCode] = useState<string>(STARTER_TEMPLATES.cpp20);
  const [savingStatus, setSavingStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [activeSubmission, setActiveSubmission] = useState<SubmissionDetail | null>(null);

  // Copy helper for samples
  const [copiedIndex, setCopiedIndex] = useState<string | null>(null);

  // 1. Fetch problem metadata and user's saved draft
  useEffect(() => {
    async function loadProblem() {
      setLoading(true);
      try {
        const prob = await api.problems.get(idOrCode);
        setProblem(prob);

        // Load saved solution draft if logged in
        if (user) {
          try {
            const draft = await api.problems.getDraft(idOrCode);
            if (draft && draft.source_code) {
              setCode(draft.source_code);
              if (draft.language && STARTER_TEMPLATES[draft.language as SubmissionLanguage]) {
                setLanguage(draft.language as SubmissionLanguage);
              }
              setSavingStatus("saved");
              setLastSavedAt(new Date(draft.updated_at).toLocaleTimeString());
            }
          } catch {
            // No draft saved yet
          }
        }
      } catch (err: any) {
        setError(err.message || "Failed to load problem");
      } finally {
        setLoading(false);
      }
    }

    loadProblem();
  }, [idOrCode, user]);

  // 2. Debounced solution draft autosave
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const handleCodeChange = (newCode: string) => {
    setCode(newCode);

    if (!user || !problem) return;

    setSavingStatus("saving");
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    saveTimeoutRef.current = setTimeout(async () => {
      try {
        const res = await api.problems.saveDraft(idOrCode, {
          language,
          source_code: newCode,
        });
        setSavingStatus("saved");
        setLastSavedAt(new Date(res.updated_at).toLocaleTimeString());
      } catch {
        setSavingStatus("error");
      }
    }, 1500); // 1.5s debounce
  };

  const handleLanguageChange = (newLang: SubmissionLanguage) => {
    setLanguage(newLang);
    // If current code is the starter template of another language, switch template
    const isStarterCode = Object.values(STARTER_TEMPLATES).some((t) => t === code);
    if (isStarterCode || !code.trim()) {
      setCode(STARTER_TEMPLATES[newLang]);
    }
  };

  // 3. Submit solution
  const handleSubmit = async () => {
    if (!user) {
      router.push("/login");
      return;
    }

    if (!code.trim()) {
      setSubmitError("Please write code before submitting.");
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    try {
      const sub = await api.problems.submit(idOrCode, {
        language,
        source_code: code,
      });
      setActiveSubmission(sub);
    } catch (err: any) {
      setSubmitError(err.message || "Failed to submit solution");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIndex(key);
      setTimeout(() => setCopiedIndex(null), 1500);
    } catch {}
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-muted-foreground text-sm font-mono">
        <Loader2 className="h-5 w-5 animate-spin mr-2" />
        Loading problem statement...
      </div>
    );
  }

  if (error || !problem) {
    return (
      <div className="p-8 text-center space-y-4">
        <div className="text-rose-500 font-semibold">{error || "Problem not found"}</div>
        <Link
          href="/problems"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-secondary text-xs font-medium"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Problem Set
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb & Metadata Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border/60">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Link
              href="/problems"
              className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors"
            >
              <ArrowLeft className="h-3 w-3" /> Problems
            </Link>
            <span className="text-muted-foreground/40">•</span>
            <span className="font-mono text-xs font-bold text-foreground">
              {problem.code}
            </span>
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-3">
            <span>
              {problem.code}. {problem.title}
            </span>
            <DifficultyBadge difficulty={problem.difficulty} />
          </h1>
        </div>

        {/* Limits bar */}
        <div className="flex items-center gap-4 text-xs font-mono text-muted-foreground bg-muted/30 px-3.5 py-2 rounded-lg border border-border/50">
          <div className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-amber-500" />
            <span>Time limit: {formatTimeMs(problem.time_limit_ms)}</span>
          </div>
          <span className="text-border">|</span>
          <div className="flex items-center gap-1.5">
            <Cpu className="h-3.5 w-3.5 text-blue-500" />
            <span>Memory limit: {problem.memory_limit_mb} MB</span>
          </div>
        </div>
      </div>

      {/* Main Split View: Left = Statement, Right = Code Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Problem Specification */}
        <div className="lg:col-span-6 space-y-6">
          {/* Statement */}
          <div className="rounded-xl border border-border/80 bg-card p-5 shadow-sm space-y-3">
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-muted-foreground">
              Statement
            </h3>
            <MarkdownRenderer content={problem.statement_md} />
          </div>

          {/* Input Description */}
          <div className="rounded-xl border border-border/80 bg-card p-5 shadow-sm space-y-3">
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-muted-foreground">
              Input
            </h3>
            <MarkdownRenderer content={problem.input_md} />
          </div>

          {/* Output Description */}
          <div className="rounded-xl border border-border/80 bg-card p-5 shadow-sm space-y-3">
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-muted-foreground">
              Output
            </h3>
            <MarkdownRenderer content={problem.output_md} />
          </div>

          {/* Examples */}
          {problem.samples && problem.samples.length > 0 && (
            <div className="rounded-xl border border-border/80 bg-card p-5 shadow-sm space-y-4">
              <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-muted-foreground">
                Examples
              </h3>

              <div className="space-y-4">
                {problem.samples.map((sample, idx) => (
                  <div key={sample.id || idx} className="space-y-2">
                    <span className="text-xs font-mono font-semibold text-muted-foreground">
                      Example #{idx + 1}
                    </span>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {/* Sample Input */}
                      <div className="border border-border/80 rounded-lg overflow-hidden bg-background">
                        <div className="flex items-center justify-between px-3 py-1.5 bg-muted/40 border-b border-border/60 text-[11px] font-mono text-muted-foreground">
                          <span>Input</span>
                          <button
                            onClick={() => handleCopy(sample.input_data, `in-${idx}`)}
                            className="flex items-center gap-1 hover:text-foreground transition-colors"
                          >
                            {copiedIndex === `in-${idx}` ? (
                              <Check className="h-3 w-3 text-emerald-500" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            <span>Copy</span>
                          </button>
                        </div>
                        <pre className="p-3 text-xs font-mono overflow-x-auto text-foreground whitespace-pre">
                          {sample.input_data}
                        </pre>
                      </div>

                      {/* Sample Output */}
                      <div className="border border-border/80 rounded-lg overflow-hidden bg-background">
                        <div className="flex items-center justify-between px-3 py-1.5 bg-muted/40 border-b border-border/60 text-[11px] font-mono text-muted-foreground">
                          <span>Output</span>
                          <button
                            onClick={() => handleCopy(sample.expected_output, `out-${idx}`)}
                            className="flex items-center gap-1 hover:text-foreground transition-colors"
                          >
                            {copiedIndex === `out-${idx}` ? (
                              <Check className="h-3 w-3 text-emerald-500" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            <span>Copy</span>
                          </button>
                        </div>
                        <pre className="p-3 text-xs font-mono overflow-x-auto text-foreground whitespace-pre">
                          {sample.expected_output}
                        </pre>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Notes if present */}
          {problem.notes_md && (
            <div className="rounded-xl border border-border/80 bg-card p-5 shadow-sm space-y-3">
              <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-muted-foreground">
                Notes
              </h3>
              <MarkdownRenderer content={problem.notes_md} />
            </div>
          )}
        </div>

        {/* Right Column: Code Editor & Submission Pipeline */}
        <div className="lg:col-span-6 space-y-4 lg:sticky lg:top-20">
          {/* Live Submission Status Card if active */}
          {activeSubmission && (
            <LiveSubmissionStepper
              submissionId={activeSubmission.id}
              initialData={activeSubmission}
            />
          )}

          {/* Code Editor */}
          <div className="space-y-3">
            <CodeEditor
              language={language}
              onLanguageChange={handleLanguageChange}
              value={code}
              onChange={handleCodeChange}
              savingStatus={savingStatus}
              lastSavedAt={lastSavedAt}
              height="480px"
            />

            {submitError && (
              <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{submitError}</span>
              </div>
            )}

            {/* Submit Action Button */}
            <div className="flex items-center justify-between pt-1">
              <div className="text-xs text-muted-foreground">
                {user ? (
                  <span>Ready to submit against hidden test cases.</span>
                ) : (
                  <span>
                    Please <Link href="/login" className="text-primary hover:underline">sign in</Link> to submit.
                  </span>
                )}
              </div>

              <button
                onClick={handleSubmit}
                disabled={submitting}
                className="flex items-center gap-2 px-5 py-2 rounded-lg bg-foreground text-background font-medium text-sm hover:bg-foreground/90 transition-colors disabled:opacity-50 shadow-sm"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                <span>Submit Solution</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
