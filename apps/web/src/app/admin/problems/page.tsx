"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";
import { ProblemAdminDetail } from "@/types";
import { DifficultyBadge } from "@/components/difficulty-badge";
import {
  Code2,
  Plus,
  Edit,
  Trash2,
  Eye,
  EyeOff,
  Search,
  Loader2,
  ArrowLeft,
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function AdminProblemsPage() {
  const { isAdmin, loading: authLoading } = useAuth();
  const router = useRouter();

  const [problems, setProblems] = useState<ProblemAdminDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const fetchProblems = async () => {
    try {
      const data = await api.admin.listProblems();
      setProblems(data);
    } catch {
      setProblems([]);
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
      fetchProblems();
    }
  }, [isAdmin, authLoading, router]);

  const handleDelete = async (id: string, code: string) => {
    if (!confirm(`Are you sure you want to delete problem ${code}? All test cases and submissions will be deleted.`)) {
      return;
    }
    try {
      await api.admin.deleteProblem(id);
      setProblems(problems.filter((p) => p.id !== id));
    } catch (err: any) {
      alert(err.message || "Failed to delete problem");
    }
  };

  const handleTogglePublish = async (p: ProblemAdminDetail) => {
    try {
      const updated = await api.admin.updateProblem(p.id, {
        is_published: !p.is_published,
      });
      setProblems(problems.map((item) => (item.id === p.id ? updated : item)));
    } catch (err: any) {
      alert(err.message || "Failed to update problem visibility");
    }
  };

  const filteredProblems = problems.filter(
    (p) =>
      p.code.toLowerCase().includes(search.toLowerCase()) ||
      p.title.toLowerCase().includes(search.toLowerCase())
  );

  if (loading || authLoading) {
    return (
      <div className="flex items-center justify-center py-24 text-muted-foreground text-sm font-mono">
        <Loader2 className="h-5 w-5 animate-spin mr-2" />
        Loading admin problems list...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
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
            <Code2 className="h-6 w-6" />
            Manage Problems ({problems.length})
          </h1>
          <p className="text-xs text-muted-foreground">
            Create, configure limits, manage test suites, and publish programming problems.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search code or title..."
              className="h-9 w-44 sm:w-56 pl-9 pr-3 rounded-lg bg-card border border-border text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          <Link
            href="/admin/problems/new"
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-foreground text-background text-sm font-medium hover:bg-foreground/90 transition-colors shadow-sm"
          >
            <Plus className="h-4 w-4" />
            Create Problem
          </Link>
        </div>
      </div>

      {/* Problems Table */}
      <div className="border border-border/80 rounded-xl overflow-hidden bg-card shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="border-b border-border/60 bg-muted/40 text-xs font-semibold text-muted-foreground">
                <th className="py-3 px-4 w-16">ID</th>
                <th className="py-3 px-4">Problem Title</th>
                <th className="py-3 px-4 w-28">Difficulty</th>
                <th className="py-3 px-4 w-24">Tests</th>
                <th className="py-3 px-4 w-28">Submissions</th>
                <th className="py-3 px-4 w-24">Solved</th>
                <th className="py-3 px-4 w-28">Status</th>
                <th className="py-3 px-4 w-32 text-right">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-border/40 text-xs font-mono">
              {filteredProblems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-muted-foreground font-sans">
                    No problems found. Click "+ Create Problem" to add one.
                  </td>
                </tr>
              ) : (
                filteredProblems.map((prob) => (
                  <tr key={prob.id} className="hover:bg-secondary/20 transition-colors">
                    {/* ID */}
                    <td className="py-3.5 px-4 font-bold text-foreground">
                      {prob.code}
                    </td>

                    {/* Title */}
                    <td className="py-3.5 px-4 font-sans font-medium text-foreground">
                      <Link
                        href={`/problems/${prob.code}`}
                        className="hover:text-primary transition-colors block"
                      >
                        {prob.title}
                      </Link>
                    </td>

                    {/* Difficulty */}
                    <td className="py-3.5 px-4">
                      <DifficultyBadge difficulty={prob.difficulty} />
                    </td>

                    {/* Test cases count */}
                    <td className="py-3.5 px-4 text-muted-foreground">
                      {prob.test_cases?.length || 0}
                    </td>

                    {/* Submissions */}
                    <td className="py-3.5 px-4 text-muted-foreground">
                      {prob.submission_count}
                    </td>

                    {/* Solved */}
                    <td className="py-3.5 px-4 text-muted-foreground">
                      {prob.solved_count}
                    </td>

                    {/* Status Toggle */}
                    <td className="py-3.5 px-4">
                      <button
                        onClick={() => handleTogglePublish(prob)}
                        className={cn(
                          "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium border font-mono transition-colors",
                          prob.is_published
                            ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-500 hover:bg-emerald-500/20"
                            : "bg-zinc-500/10 border-zinc-500/30 text-zinc-400 hover:bg-zinc-500/20"
                        )}
                        title="Click to toggle Draft / Public"
                      >
                        {prob.is_published ? (
                          <>
                            <Eye className="h-3 w-3" />
                            <span>Public</span>
                          </>
                        ) : (
                          <>
                            <EyeOff className="h-3 w-3" />
                            <span>Draft</span>
                          </>
                        )}
                      </button>
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          href={`/admin/problems/${prob.id}/edit`}
                          className="p-1.5 rounded-md hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
                          title="Edit problem"
                        >
                          <Edit className="h-3.5 w-3.5" />
                        </Link>

                        <button
                          onClick={() => handleDelete(prob.id, prob.code)}
                          className="p-1.5 rounded-md hover:bg-rose-500/10 text-muted-foreground hover:text-rose-500 transition-colors"
                          title="Delete problem"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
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
