"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";
import { AdminDashboardStats } from "@/types";
import { DifficultyBadge } from "@/components/difficulty-badge";
import { VerdictBadge } from "@/components/verdict-badge";
import { formatTimeMs, formatDate } from "@/lib/utils";
import {
  ShieldAlert,
  Code2,
  Users,
  Terminal,
  Plus,
  ArrowRight,
  Loader2,
  CheckCircle2,
  FileCode,
} from "lucide-react";

export default function AdminDashboardPage() {
  const { isAdmin, loading: authLoading } = useAuth();
  const router = useRouter();
  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authLoading && !isAdmin) {
      router.push("/");
      return;
    }

    async function loadStats() {
      try {
        const data = await api.admin.getStats();
        setStats(data);
      } catch {
        // Ignore
      } finally {
        setLoading(false);
      }
    }

    if (isAdmin) {
      loadStats();
    }
  }, [isAdmin, authLoading, router]);

  if (loading || authLoading) {
    return (
      <div className="flex items-center justify-center py-24 text-muted-foreground text-sm font-mono">
        <Loader2 className="h-5 w-5 animate-spin mr-2" />
        Loading admin control center...
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border/60">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs text-amber-500 font-semibold font-mono bg-amber-500/10 px-2.5 py-0.5 rounded-full border border-amber-500/20 mb-1.5">
            <ShieldAlert className="h-3.5 w-3.5" />
            Admin Privileges Active
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Platform Management
          </h1>
          <p className="text-xs text-muted-foreground">
            Manage programming problems, test suites, users, and submission evaluations.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/admin/problems/new"
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-foreground text-background text-sm font-medium hover:bg-foreground/90 transition-colors shadow-sm"
          >
            <Plus className="h-4 w-4" />
            Create Problem
          </Link>
        </div>
      </div>

      {/* Overview Stats Cards */}
      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div className="p-5 rounded-xl border border-border/80 bg-card shadow-sm space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Total Problems</span>
              <Code2 className="h-4 w-4 text-primary" />
            </div>
            <div className="text-3xl font-bold font-mono text-foreground">
              {stats.total_problems}
            </div>
            <Link href="/admin/problems" className="text-xs text-primary hover:underline block pt-1">
              Manage problems →
            </Link>
          </div>

          <div className="p-5 rounded-xl border border-border/80 bg-card shadow-sm space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Total Users</span>
              <Users className="h-4 w-4 text-blue-500" />
            </div>
            <div className="text-3xl font-bold font-mono text-foreground">
              {stats.total_users}
            </div>
            <Link href="/admin/users" className="text-xs text-primary hover:underline block pt-1">
              View users →
            </Link>
          </div>

          <div className="p-5 rounded-xl border border-border/80 bg-card shadow-sm space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Total Submissions</span>
              <Terminal className="h-4 w-4 text-purple-500" />
            </div>
            <div className="text-3xl font-bold font-mono text-foreground">
              {stats.total_submissions}
            </div>
            <Link href="/admin/submissions" className="text-xs text-primary hover:underline block pt-1">
              Inspect submissions →
            </Link>
          </div>

          <div className="p-5 rounded-xl border border-border/80 bg-card shadow-sm space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Accepted Solutions</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            </div>
            <div className="text-3xl font-bold font-mono text-foreground">
              {stats.accepted_submissions}
            </div>
            <span className="text-xs text-muted-foreground block pt-1">
              {stats.total_submissions > 0
                ? `${Math.round((stats.accepted_submissions / stats.total_submissions) * 100)}% pass rate`
                : "No submissions yet"}
            </span>
          </div>
        </div>
      )}

      {/* Recent Problems & Recent Submissions Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Problems column */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
              <Code2 className="h-4 w-4" />
              Recent Problems
            </h2>
            <Link
              href="/admin/problems"
              className="text-xs font-medium text-muted-foreground hover:text-foreground flex items-center gap-1"
            >
              All problems <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="border border-border/80 rounded-xl overflow-hidden bg-card divide-y divide-border/60">
            {stats?.recent_problems.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between p-3.5 hover:bg-secondary/30 transition-colors"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-foreground">
                      {p.code}.
                    </span>
                    <span className="text-sm font-medium text-foreground">
                      {p.title}
                    </span>
                    {!p.is_published && (
                      <span className="text-[10px] bg-zinc-500/20 text-zinc-400 px-1.5 py-0.5 rounded font-mono">
                        DRAFT
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-muted-foreground font-mono">
                    {p.test_cases?.length || 0} test cases • {p.solved_count} solved
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <DifficultyBadge difficulty={p.difficulty} />
                  <Link
                    href={`/admin/problems/${p.id}/edit`}
                    className="text-xs text-primary hover:underline font-medium"
                  >
                    Edit
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Submissions column */}
        <div className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
              <Terminal className="h-4 w-4" />
              Latest Submissions
            </h2>
            <Link
              href="/admin/submissions"
              className="text-xs font-medium text-muted-foreground hover:text-foreground flex items-center gap-1"
            >
              Inspect all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="border border-border/80 rounded-xl overflow-hidden bg-card divide-y divide-border/60">
            {stats?.recent_submissions.map((sub) => (
              <div
                key={sub.id}
                className="flex items-center justify-between p-3.5 hover:bg-secondary/30 transition-colors"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-foreground">
                      #{sub.numeric_id || sub.id.slice(0, 6)}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      by {sub.username}
                    </span>
                  </div>
                  <div className="text-xs text-muted-foreground font-mono">
                    {sub.problem_code} • {formatTimeMs(sub.execution_time_ms)}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <VerdictBadge verdict={sub.verdict} status={sub.status} />
                  <Link
                    href={`/submissions/${sub.id}`}
                    className="text-xs text-primary hover:underline font-medium"
                  >
                    Inspect
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
