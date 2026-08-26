"use client";

import React, { useState, useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";
import { TestCaseCreate } from "@/types";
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
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function CreateProblemPage() {
  const router = useRouter();
  const pathname = usePathname();
  const isAdminRoute = pathname.startsWith("/admin/");
  const { user, isAdmin, loading: authLoading } = useAuth();
  const backHref = isAdminRoute ? "/admin/problems" : "/problems";
  const draftStorageKey = user ? `problem-create-draft:${user.id}` : null;

  // Problem form state
  const [code, setCode] = useState("A");
  const [title, setTitle] = useState("");
  const [difficulty, setDifficulty] = useState(800);
  const [timeLimitMs, setTimeLimitMs] = useState(1000);
  const [memoryLimitMb, setMemoryLimitMb] = useState(256);
  const [isPublished, setIsPublished] = useState(true);

  const [statementMd, setStatementMd] = useState("");
  const [inputMd, setInputMd] = useState("");
  const [outputMd, setOutputMd] = useState("");
  const [notesMd, setNotesMd] = useState("");

  const [testCases, setTestCases] = useState<TestCaseCreate[]>(
    isAdminRoute
      ? [
          { input_data: "8\n", expected_output: "YES\n", is_sample: true, order_index: 1 },
          { input_data: "3\n", expected_output: "NO\n", is_sample: false, order_index: 2 },
        ]
      : [{ input_data: "", expected_output: "", is_sample: true, order_index: 1 }]
  );

  // Active view tab: "editor" | "preview"
  const [activeTab, setActiveTab] = useState<"editor" | "preview">("editor");

  // Autosave status
  const [savingStatus, setSavingStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 1. Load saved draft on mount
  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/login");
      return;
    }
    if (!authLoading && isAdminRoute && !isAdmin) {
      router.push("/problems");
      return;
    }

    async function loadDraft() {
      try {
        const draft = isAdminRoute
          ? await api.admin.getDraft()
          : draftStorageKey
            ? JSON.parse(localStorage.getItem(draftStorageKey) || "null")
            : null;
        if (draft && draft.draft_data) {
          const d = draft.draft_data;
          if (d.code) setCode(d.code);
          if (d.title) setTitle(d.title);
          if (d.difficulty) setDifficulty(d.difficulty);
          if (d.time_limit_ms) setTimeLimitMs(d.time_limit_ms);
          if (d.memory_limit_mb) setMemoryLimitMb(d.memory_limit_mb);
          if (isAdminRoute && d.is_published !== undefined) setIsPublished(d.is_published);
          if (d.statement_md) setStatementMd(d.statement_md);
          if (d.input_md) setInputMd(d.input_md);
          if (d.output_md) setOutputMd(d.output_md);
          if (d.notes_md) setNotesMd(d.notes_md);
          if (d.test_cases) setTestCases(d.test_cases);

          setSavingStatus("saved");
          setLastSavedAt(new Date(draft.updated_at).toLocaleTimeString());
        }
      } catch {
        // No draft
      }
    }

    if ((isAdminRoute && isAdmin) || (!isAdminRoute && user)) {
      loadDraft();
    }
  }, [isAdmin, isAdminRoute, authLoading, draftStorageKey, router, user]);

  // 2. Debounced Autosave for Admin Draft
  const draftTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const triggerAutosave = () => {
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
        const res = isAdminRoute
          ? await api.admin.saveDraft({ draft_data: payload })
          : {
              updated_at: new Date().toISOString(),
              draft_data: payload,
            };
        if (!isAdminRoute && draftStorageKey) {
          localStorage.setItem(draftStorageKey, JSON.stringify(res));
        }
        setSavingStatus("saved");
        setLastSavedAt(new Date(res.updated_at).toLocaleTimeString());
      } catch {
        setSavingStatus("error");
      }
    }, 1500);
  };

  // Watch state changes for autosave
  useEffect(() => {
    if (title || statementMd) {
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

  // 3. Publish / Create problem
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Please specify a problem title.");
      return;
    }
    if (!statementMd.trim()) {
      setError("Please provide a problem statement.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const payload = {
        code: code.trim(),
        title: title.trim(),
        difficulty: Number(difficulty),
        time_limit_ms: Number(timeLimitMs),
        memory_limit_mb: Number(memoryLimitMb),
        is_published: isAdminRoute ? isPublished : true,
        statement_md: statementMd,
        input_md: inputMd,
        output_md: outputMd,
        notes_md: notesMd || null,
        test_cases: testCases,
      };

      if (isAdminRoute) {
        await api.admin.createProblem(payload);
      } else {
        await api.problems.create(payload);
      }

      // Clear draft data
      if (isAdminRoute) {
        await api.admin.saveDraft({ draft_data: {} });
      } else if (draftStorageKey) {
        localStorage.removeItem(draftStorageKey);
      }

      router.push(isAdminRoute ? "/admin/problems" : `/problems/${encodeURIComponent(code.trim())}`);
    } catch (err: any) {
      setError(err.message || "Failed to create problem.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header & Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border/60">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Link
              href={backHref}
              className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors"
            >
              <ArrowLeft className="h-3 w-3" /> Problems List
            </Link>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <Code2 className="h-6 w-6" />
            {isAdminRoute ? "Create New Problem" : "Create Your Problem"}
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
              <span className="text-rose-500">Draft save error</span>
            )}
            {savingStatus === "idle" && <span>Draft ready</span>}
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
                  placeholder="e.g. A or 1001"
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
                  placeholder="e.g. Watermelon"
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
                {isAdminRoute ? (
                  <select
                    value={isPublished ? "public" : "draft"}
                    onChange={(e) => setIsPublished(e.target.value === "public")}
                    className="w-full rounded-lg bg-background border border-border px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
                  >
                    <option value="public">Public (Published)</option>
                    <option value="draft">Draft (Hidden)</option>
                  </select>
                ) : (
                  <div className="w-full rounded-lg bg-background border border-border px-3 py-2 text-sm text-foreground">
                    Public (Published)
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Problem Statement Markdown */}
          <div className="rounded-xl border border-border/80 bg-card p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-mono font-bold uppercase tracking-wider text-muted-foreground">
                2. Problem Statement (Markdown & LaTeX)
              </label>
              <span className="text-[11px] text-muted-foreground">LaTeX math supported: $w$, $\sum A_i$</span>
            </div>
            <textarea
              rows={6}
              required
              value={statementMd}
              onChange={(e) => setStatementMd(e.target.value)}
              placeholder="Describe the problem context, rules, and objective..."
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
                placeholder="The first line contains integer $w$ ($1 \le w \le 100$)..."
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
                placeholder="Print `YES`, if the watermelon can be divided..."
                className="w-full rounded-lg bg-background border border-border p-3 text-sm text-foreground font-mono focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>

          {/* Notes Specification */}
          <div className="rounded-xl border border-border/80 bg-card p-5 shadow-sm space-y-3">
            <label className="text-xs font-mono font-bold uppercase tracking-wider text-muted-foreground block">
              5. Notes (Optional)
            </label>
            <textarea
              rows={3}
              value={notesMd}
              onChange={(e) => setNotesMd(e.target.value)}
              placeholder="Additional explanations, examples explanation, or hints..."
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
              onClick={() => router.push(backHref)}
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
              <span>Publish Problem</span>
            </button>
          </div>
        </form>
      ) : (
        /* Live Preview Mode */
        <div className="space-y-6 border border-border/80 rounded-2xl p-6 bg-card shadow-sm">
          <div className="flex items-center justify-between pb-4 border-b border-border/60">
            <div className="space-y-1">
              <h2 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-3">
                <span>{code}. {title || "Untitled Problem"}</span>
                <DifficultyBadge difficulty={difficulty} />
              </h2>
            </div>

            <div className="flex items-center gap-4 text-xs font-mono text-muted-foreground bg-muted/30 px-3.5 py-2 rounded-lg border border-border/50">
              <div className="flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-amber-500" />
                <span>Time limit: {formatTimeMs(timeLimitMs)}</span>
              </div>
              <span className="text-border">|</span>
              <div className="flex items-center gap-1.5">
                <Cpu className="h-3.5 w-3.5 text-blue-500" />
                <span>Memory limit: {memoryLimitMb} MB</span>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-muted-foreground">
              Statement
            </h3>
            <MarkdownRenderer content={statementMd || "_No statement written yet._"} />
          </div>

          <div className="space-y-4">
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-muted-foreground">
              Input
            </h3>
            <MarkdownRenderer content={inputMd || "_No input description._"} />
          </div>

          <div className="space-y-4">
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-muted-foreground">
              Output
            </h3>
            <MarkdownRenderer content={outputMd || "_No output description._"} />
          </div>

          {/* Sample Tests in Preview */}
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
