"use client";

import React, { useState, useEffect, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";
import { TestCaseCreate, ProblemAdminDetail } from "@/types";
import { TestCasesManager } from "@/components/test-cases-manager";
import { MarkdownRenderer } from "@/components/markdown-renderer";
import { DifficultyBadge } from "@/components/difficulty-badge";
import { formatTimeMs } from "@/lib/utils";
import {
  Code2,
  Save,
  Eye,
  Check,
  Loader2,
  AlertCircle,
  Clock,
  Cpu,
  ArrowLeft,
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function EditProblemPage() {
  const params = useParams();
  const id = String(params.id);
  const router = useRouter();
  const { isAdmin, loading: authLoading } = useAuth();

  // Problem form state
  const [problem, setProblem] = useState<ProblemAdminDetail | null>(null);
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [difficulty, setDifficulty] = useState(800);
  const [timeLimitMs, setTimeLimitMs] = useState(1000);
  const [memoryLimitMb, setMemoryLimitMb] = useState(256);
  const [isPublished, setIsPublished] = useState(true);

  const [statementMd, setStatementMd] = useState("");
  const [inputMd, setInputMd] = useState("");
  const [outputMd, setOutputMd] = useState("");
  const [notesMd, setNotesMd] = useState("");

  const [testCases, setTestCases] = useState<TestCaseCreate[]>([]);

  // Active view tab: "editor" | "preview"
  const [activeTab, setActiveTab] = useState<"editor" | "preview">("editor");

  // Autosave status
  const [savingStatus, setSavingStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 1. Fetch initial problem data
  useEffect(() => {
    if (!authLoading && !isAdmin) {
      router.push("/");
      return;
    }

    async function loadProblem() {
      setLoading(true);
      try {
        const prob = await api.admin.getProblem(id);
        setProblem(prob);
        setCode(prob.code);
        setTitle(prob.title);
        setDifficulty(prob.difficulty);
        setTimeLimitMs(prob.time_limit_ms);
        setMemoryLimitMb(prob.memory_limit_mb);
        setIsPublished(prob.is_published);
        setStatementMd(prob.statement_md);
        setInputMd(prob.input_md);
        setOutputMd(prob.output_md);
        setNotesMd(prob.notes_md || "");
        setTestCases(
          prob.test_cases?.map((t) => ({
            input_data: t.input_data,
            expected_output: t.expected_output,
            is_sample: t.is_sample,
            order_index: t.order_index,
          })) || []
        );

        // Check if there was an autosaved draft for this problem
        try {
          const draft = await api.admin.getDraft(id);
          if (draft && draft.draft_data && Object.keys(draft.draft_data).length > 0) {
            const d = draft.draft_data;
            if (d.title) setTitle(d.title);
            if (d.statement_md) setStatementMd(d.statement_md);
            if (d.input_md) setInputMd(d.input_md);
            if (d.output_md) setOutputMd(d.output_md);
            if (d.notes_md !== undefined) setNotesMd(d.notes_md);
            if (d.test_cases) setTestCases(d.test_cases);
            setSavingStatus("saved");
            setLastSavedAt(new Date(draft.updated_at).toLocaleTimeString());
          }
        } catch {}
      } catch (err: any) {
        setError(err.message || "Failed to load problem");
      } finally {
        setLoading(false);
      }
    }

    if (isAdmin) {
      loadProblem();
    }
  }, [id, isAdmin, authLoading, router]);

  // 2. Debounced Autosave for Admin Draft
  const draftTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const triggerAutosave = () => {
    if (!problem) return;
    setSavingStatus("saving");
    if (draftTimeoutRef.current) {
      clearTimeout(draftTimeoutRef.current);
    }

    draftTimeoutRef.current = setTimeout(async () => {
      try {
        const payload = {
          code,
          title,
          difficulty,
          time_limit_ms: timeLimitMs,
          memory_limit_mb: memoryLimitMb,
          is_published: isPublished,
          statement_md: statementMd,
          input_md: inputMd,
          output_md: outputMd,
          notes_md: notesMd,
          test_cases: testCases,
        };
        const res = await api.admin.saveDraft({
          problem_id: id,
          draft_data: payload,
        });
        setSavingStatus("saved");
        setLastSavedAt(new Date(res.updated_at).toLocaleTimeString());
      } catch {
        setSavingStatus("error");
      }
    }, 1500);
  };

  useEffect(() => {
    if (problem && (title !== problem.title || statementMd !== problem.statement_md)) {
      triggerAutosave();
    }
  }, [
    code,
    title,
    difficulty,
    timeLimitMs,
    memoryLimitMb,
    isPublished,
    statementMd,
    inputMd,
    outputMd,
    notesMd,
    testCases,
  ]);

  // 3. Save updates to PostgreSQL
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !statementMd.trim()) {
      setError("Title and statement cannot be empty.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      // 1. Update problem metadata
      await api.admin.updateProblem(id, {
        code: code.trim(),
        title: title.trim(),
        difficulty: Number(difficulty),
        time_limit_ms: Number(timeLimitMs),
        memory_limit_mb: Number(memoryLimitMb),
        is_published: isPublished,
        statement_md: statementMd,
        input_md: inputMd,
        output_md: outputMd,
        notes_md: notesMd || null,
      });

      // 2. Overwrite test cases
      // Delete old and re-add or bulk import
      if (problem?.test_cases) {
        for (const tc of problem.test_cases) {
          await api.admin.deleteTestCase(tc.id).catch(() => {});
        }
      }
      if (testCases.length > 0) {
        await api.admin.bulkImportTests(id, testCases);
      }

      // Clear draft
      await api.admin.saveDraft({ problem_id: id, draft_data: {} });

      router.push("/admin/problems");
    } catch (err: any) {
      setError(err.message || "Failed to update problem.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-muted-foreground text-sm font-mono">
        <Loader2 className="h-5 w-5 animate-spin mr-2" />
        Loading problem editor...
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header & Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border/60">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Link
              href="/admin/problems"
              className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors"
            >
              <ArrowLeft className="h-3 w-3" /> Problems List
            </Link>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <Code2 className="h-6 w-6" />
            Edit Problem {code}
          </h1>
        </div>

        {/* Status & Actions toolbar */}
        <div className="flex items-center gap-3">
          {/* Autosave badge */}
          <div className="flex items-center gap-1.5 font-mono text-xs text-muted-foreground bg-muted/40 px-3 py-1.5 rounded-lg border border-border/40">
            {savingStatus === "saving" && (
              <>
                <Loader2 className="h-3 w-3 animate-spin text-blue-500" />
                <span>Saving draft...</span>
              </>
            )}
            {savingStatus === "saved" && (
              <>
                <Check className="h-3 w-3 text-emerald-500" />
                <span>Draft saved {lastSavedAt ? `at ${lastSavedAt}` : ""}</span>
              </>
            )}
            {savingStatus === "error" && (
              <span className="text-rose-500">Draft error</span>
            )}
            {savingStatus === "idle" && <span>Synced</span>}
          </div>

          {/* View Tab Toggle */}
          <div className="flex rounded-lg border border-border bg-card p-0.5 text-xs font-medium">
            <button
              type="button"
              onClick={() => setActiveTab("editor")}
              className={cn(
                "px-3 py-1 rounded-md transition-colors",
                activeTab === "editor"
                  ? "bg-secondary text-foreground font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Editor
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("preview")}
              className={cn(
                "px-3 py-1 rounded-md flex items-center gap-1.5 transition-colors",
                activeTab === "preview"
                  ? "bg-secondary text-foreground font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Eye className="h-3.5 w-3.5" />
              Preview
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Editor View */}
      {activeTab === "editor" ? (
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* General Metadata Card */}
          <div className="rounded-xl border border-border/80 bg-card p-5 shadow-sm space-y-4">
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-muted-foreground">
              1. General Information & Limits
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">
                  Problem Code / ID
                </label>
                <input
                  type="text"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="w-full rounded-lg bg-background border border-border px-3 py-2 text-sm font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-muted-foreground mb-1">
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-lg bg-background border border-border px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 pt-2">
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">
                  Difficulty Rating
                </label>
                <input
                  type="number"
                  min={100}
                  max={4000}
                  step={100}
                  value={difficulty}
                  onChange={(e) => setDifficulty(Number(e.target.value))}
                  className="w-full rounded-lg bg-background border border-border px-3 py-2 text-sm font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">
                  Time Limit (ms)
                </label>
                <input
                  type="number"
                  min={100}
                  max={10000}
                  step={100}
                  value={timeLimitMs}
                  onChange={(e) => setTimeLimitMs(Number(e.target.value))}
                  className="w-full rounded-lg bg-background border border-border px-3 py-2 text-sm font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">
                  Memory Limit (MB)
                </label>
                <input
                  type="number"
                  min={16}
                  max={1024}
                  step={16}
                  value={memoryLimitMb}
                  onChange={(e) => setMemoryLimitMb(Number(e.target.value))}
                  className="w-full rounded-lg bg-background border border-border px-3 py-2 text-sm font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">
                  Visibility
                </label>
                <select
                  value={isPublished ? "public" : "draft"}
                  onChange={(e) => setIsPublished(e.target.value === "public")}
                  className="w-full rounded-lg bg-background border border-border px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
                >
                  <option value="public">Public (Published)</option>
                  <option value="draft">Draft (Hidden)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Problem Statement Markdown */}
          <div className="rounded-xl border border-border/80 bg-card p-5 shadow-sm space-y-3">
            <label className="text-xs font-mono font-bold uppercase tracking-wider text-muted-foreground block">
              2. Problem Statement
            </label>
            <textarea
              rows={6}
              required
              value={statementMd}
              onChange={(e) => setStatementMd(e.target.value)}
              className="w-full rounded-lg bg-background border border-border p-3 text-sm text-foreground font-mono focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          {/* Input & Output Specifications */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-border/80 bg-card p-5 shadow-sm space-y-3">
              <label className="text-xs font-mono font-bold uppercase tracking-wider text-muted-foreground block">
                3. Input Description
              </label>
              <textarea
                rows={5}
                required
                value={inputMd}
                onChange={(e) => setInputMd(e.target.value)}
                className="w-full rounded-lg bg-background border border-border p-3 text-sm text-foreground font-mono focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            <div className="rounded-xl border border-border/80 bg-card p-5 shadow-sm space-y-3">
              <label className="text-xs font-mono font-bold uppercase tracking-wider text-muted-foreground block">
                4. Output Description
              </label>
              <textarea
                rows={5}
                required
                value={outputMd}
                onChange={(e) => setOutputMd(e.target.value)}
                className="w-full rounded-lg bg-background border border-border p-3 text-sm text-foreground font-mono focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>

          {/* Notes */}
          <div className="rounded-xl border border-border/80 bg-card p-5 shadow-sm space-y-3">
            <label className="text-xs font-mono font-bold uppercase tracking-wider text-muted-foreground block">
              5. Notes (Optional)
            </label>
            <textarea
              rows={3}
              value={notesMd}
              onChange={(e) => setNotesMd(e.target.value)}
              className="w-full rounded-lg bg-background border border-border p-3 text-sm text-foreground font-mono focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          {/* Test Cases Manager */}
          <div className="rounded-xl border border-border/80 bg-card p-5 shadow-sm">
            <TestCasesManager testCases={testCases} onChange={setTestCases} />
          </div>

          {/* Submit Action */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => router.push("/admin/problems")}
              className="px-4 py-2 rounded-lg text-sm text-muted-foreground hover:bg-secondary transition-colors"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={submitting}
              className="flex items-center gap-2 px-6 py-2.5 rounded-lg bg-foreground text-background font-medium text-sm hover:bg-foreground/90 transition-colors disabled:opacity-50 shadow-sm"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>Save Changes</span>
            </button>
          </div>
        </form>
      ) : (
        /* Preview Mode */
        <div className="space-y-6 border border-border/80 rounded-2xl p-6 bg-card shadow-sm">
          <div className="flex items-center justify-between pb-4 border-b border-border/60">
            <h2 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-3">
              <span>{code}. {title || "Untitled Problem"}</span>
              <DifficultyBadge difficulty={difficulty} />
            </h2>
            <div className="flex items-center gap-4 text-xs font-mono text-muted-foreground bg-muted/30 px-3.5 py-2 rounded-lg border border-border/50">
              <span>Time: {formatTimeMs(timeLimitMs)}</span>
              <span>•</span>
              <span>Memory: {memoryLimitMb} MB</span>
            </div>
          </div>

          <div className="space-y-4">
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-muted-foreground">
              Statement
            </h3>
            <MarkdownRenderer content={statementMd} />
          </div>

          <div className="space-y-4">
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-muted-foreground">
              Input
            </h3>
            <MarkdownRenderer content={inputMd} />
          </div>

          <div className="space-y-4">
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-muted-foreground">
              Output
            </h3>
            <MarkdownRenderer content={outputMd} />
          </div>

          <div className="space-y-4">
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-muted-foreground">
              Sample Examples ({testCases.filter((t) => t.is_sample).length})
            </h3>
            {testCases.filter((t) => t.is_sample).map((tc, idx) => (
              <div key={idx} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="border border-border/80 rounded-lg overflow-hidden bg-background">
                  <div className="px-3 py-1.5 bg-muted/40 border-b border-border/60 text-[11px] font-mono text-muted-foreground">
                    Input #{idx + 1}
                  </div>
                  <pre className="p-3 text-xs font-mono whitespace-pre">{tc.input_data}</pre>
                </div>
                <div className="border border-border/80 rounded-lg overflow-hidden bg-background">
                  <div className="px-3 py-1.5 bg-muted/40 border-b border-border/60 text-[11px] font-mono text-muted-foreground">
                    Output #{idx + 1}
                  </div>
                  <pre className="p-3 text-xs font-mono whitespace-pre">{tc.expected_output}</pre>
                </div>
              </div>
            ))}
          </div>

          {notesMd && (
            <div className="space-y-4 pt-4 border-t border-border/60">
              <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-muted-foreground">
                Notes
              </h3>
              <MarkdownRenderer content={notesMd} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
