"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";
import { UserDashboard, ProblemListItem } from "@/types";
import { DifficultyBadge } from "@/components/difficulty-badge";
import { VerdictBadge } from "@/components/verdict-badge";
import { formatTimeMs, formatMemoryKb, formatDate } from "@/lib/utils";
import {
  Trophy,
  CheckCircle,
  FileCode2,
  Percent,
  ArrowRight,
  Sparkles,
  Compass,
  Flame,
  Code2,
  Terminal,
  LogIn,
} from "lucide-react";

export default function HomePage() {
  const { user, loading: authLoading } = useAuth();
  const [dashboard, setDashboard] = useState<UserDashboard | null>(null);
  const [publicProblems, setPublicProblems] = useState<ProblemListItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      try {
        if (user) {
          const data = await api.dashboard.get();
          setDashboard(data);
        } else {
          const list = await api.problems.list();
          setPublicProblems(list.slice(0, 6));
        }
      } catch {
        // Fallback load public problems
        try {
          const list = await api.problems.list();
          setPublicProblems(list.slice(0, 6));
        } catch {}
      } finally {
        setLoading(false);
      }
    }

    if (!authLoading) {
      loadData();
    }
  }, [user, authLoading]);

  return (
    <div className="space-y-8">
      {/* Hero Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-2xl border border-border/80 bg-gradient-to-br from-card to-secondary/30 shadow-sm">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 text-xs font-medium font-mono">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            CodeArena Online Judge
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            {user ? `Welcome back, ${user.username}` : "Master Algorithms & Competitive Programming"}
          </h1>
          <p className="text-sm text-muted-foreground max-w-xl">
            A minimalistic, modern judge platform built for competitive programmers. Solve curated problems,
            submit solutions, and test against rigorous hidden test suites.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/problems"
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-foreground text-background text-sm font-medium hover:bg-foreground/90 transition-colors shadow-sm"
          >
            <Code2 className="h-4 w-4" />
            Browse Problems
          </Link>
          {!user && (
            <Link
              href="/login"
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-secondary text-secondary-foreground text-sm font-medium hover:bg-secondary/80 border border-border transition-colors"
            >
              <LogIn className="h-4 w-4" />
              Sign in
            </Link>
          )}
        </div>
      </div>

      {/* Authenticated Dashboard Stats */}
      {user && dashboard && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-5 rounded-xl border border-border/80 bg-card shadow-sm space-y-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Problems Solved</span>
              <CheckCircle className="h-4 w-4 text-emerald-500" />
            </div>
            <div className="text-2xl font-bold font-mono text-foreground">
              {dashboard.solved_count}
            </div>
            <p className="text-xs text-muted-foreground">Verified accepted solutions</p>
          </div>

          <div className="p-5 rounded-xl border border-border/80 bg-card shadow-sm space-y-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Total Submissions</span>
              <Terminal className="h-4 w-4 text-blue-500" />
            </div>
            <div className="text-2xl font-bold font-mono text-foreground">
              {dashboard.submissions_count}
            </div>
            <p className="text-xs text-muted-foreground">Sent to the judge worker</p>
          </div>

          <div className="p-5 rounded-xl border border-border/80 bg-card shadow-sm space-y-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Success Rate</span>
              <Percent className="h-4 w-4 text-amber-500" />
            </div>
            <div className="text-2xl font-bold font-mono text-foreground">
              {dashboard.success_rate}%
            </div>
            <p className="text-xs text-muted-foreground">Accepted / total submissions</p>
          </div>
        </div>
      )}

      {/* Main Content Grid: Recent Submissions & Recommended Problems */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Recommended / Explore Problems Column */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-amber-500" />
              <h2 className="text-base font-semibold text-foreground">
                {user ? "Recommended Unsolved Problems" : "Explore Featured Problems"}
              </h2>
            </div>
            <Link
              href="/problems"
              className="text-xs font-medium text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="border border-border/80 rounded-xl overflow-hidden bg-card divide-y divide-border/60">
            {(dashboard ? dashboard.recommended_problems : publicProblems).length === 0 ? (
              <div className="p-8 text-center text-xs text-muted-foreground">
                No unsolved problems found. Great job!
              </div>
            ) : (
              (dashboard ? dashboard.recommended_problems : publicProblems).map((prob) => (
                <Link
                  key={prob.id}
                  href={`/problems/${prob.code}`}
                  className="flex items-center justify-between p-3.5 hover:bg-secondary/40 transition-colors group"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs font-bold text-muted-foreground group-hover:text-foreground w-6">
                      {prob.code}
                    </span>
                    <div>
                      <h4 className="text-sm font-medium text-foreground group-hover:text-primary transition-colors">
                        {prob.title}
                      </h4>
                      <p className="text-xs text-muted-foreground">
                        {prob.solved_count} solved
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <DifficultyBadge difficulty={prob.difficulty} />
                    <span className="text-xs font-medium text-primary opacity-0 group-hover:opacity-100 transition-opacity">
                      Solve →
                    </span>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>

        {/* Recent Submissions Column */}
        <div className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Flame className="h-4 w-4 text-rose-500" />
              <h2 className="text-base font-semibold text-foreground">
                {user ? "Your Recent Submissions" : "Platform Submissions"}
              </h2>
            </div>
            <Link
              href="/submissions"
              className="text-xs font-medium text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="border border-border/80 rounded-xl overflow-hidden bg-card divide-y divide-border/60">
            {dashboard && dashboard.recent_submissions.length > 0 ? (
              dashboard.recent_submissions.map((sub) => (
                <Link
                  key={sub.id}
                  href={`/submissions/${sub.id}`}
                  className="flex items-center justify-between p-3.5 hover:bg-secondary/40 transition-colors group"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-foreground">
                        {sub.problem_code}
                      </span>
                      <span className="text-xs text-muted-foreground truncate max-w-[140px]">
                        {sub.problem_title}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-muted-foreground font-mono">
                      <span>{sub.language}</span>
                      <span>•</span>
                      <span>{formatDate(sub.created_at)}</span>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1">
                    <VerdictBadge verdict={sub.verdict} status={sub.status} />
                    <span className="text-[11px] font-mono text-muted-foreground">
                      {formatTimeMs(sub.execution_time_ms)}
                    </span>
                  </div>
                </Link>
              ))
            ) : (
              <div className="p-8 text-center text-xs text-muted-foreground">
                No recent submissions yet. Open a problem to start coding!
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
