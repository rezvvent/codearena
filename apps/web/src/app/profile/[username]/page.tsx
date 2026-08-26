"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/api";
import { UserProfile } from "@/types";
import { DifficultyBadge } from "@/components/difficulty-badge";
import { formatDate } from "@/lib/utils";
import {
  User as UserIcon,
  CheckCircle,
  Terminal,
  Percent,
  Calendar,
  ShieldCheck,
  Code2,
  Loader2,
  ArrowLeft,
} from "lucide-react";

export default function UserProfilePage() {
  const params = useParams();
  const username = String(params.username);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadProfile() {
      setLoading(true);
      try {
        const data = await api.users.getProfile(username);
        setProfile(data);
      } catch (err: any) {
        setError(err.message || "User profile not found");
      } finally {
        setLoading(false);
      }
    }

    loadProfile();
  }, [username]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-muted-foreground text-sm font-mono">
        <Loader2 className="h-5 w-5 animate-spin mr-2" />
        Loading profile for {username}...
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="p-8 text-center space-y-4">
        <div className="text-rose-500 font-semibold">{error || "User not found"}</div>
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
    <div className="space-y-8 max-w-4xl mx-auto">
      {/* Profile Header Card */}
      <div className="p-6 rounded-2xl border border-border/80 bg-card shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="h-16 w-16 rounded-2xl bg-foreground text-background flex items-center justify-center text-2xl font-bold font-mono shadow-md">
            {profile.username.charAt(0).toUpperCase()}
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-foreground font-mono">
                {profile.username}
              </h1>
              {profile.role === "ADMIN" && (
                <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-500 border border-amber-500/20 font-semibold font-mono">
                  <ShieldCheck className="h-3 w-3" />
                  ADMIN
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Calendar className="h-3.5 w-3.5" />
              <span>Joined {formatDate(profile.created_at)}</span>
            </div>
          </div>
        </div>

        <Link
          href={`/submissions?username=${profile.username}`}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-secondary text-secondary-foreground text-xs font-medium hover:bg-secondary/80 border border-border transition-colors"
        >
          <Terminal className="h-3.5 w-3.5" />
          View Submissions
        </Link>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-xl border border-border/80 bg-card shadow-sm space-y-1">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Problems Solved</span>
            <CheckCircle className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="text-3xl font-bold font-mono text-foreground">
            {profile.solved_count}
          </div>
        </div>

        <div className="p-5 rounded-xl border border-border/80 bg-card shadow-sm space-y-1">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Total Submissions</span>
            <Terminal className="h-4 w-4 text-blue-500" />
          </div>
          <div className="text-3xl font-bold font-mono text-foreground">
            {profile.submissions_count}
          </div>
        </div>

        <div className="p-5 rounded-xl border border-border/80 bg-card shadow-sm space-y-1">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Success Rate</span>
            <Percent className="h-4 w-4 text-amber-500" />
          </div>
          <div className="text-3xl font-bold font-mono text-foreground">
            {profile.success_rate}%
          </div>
        </div>
      </div>

      {/* Solved Problems List */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
            <Code2 className="h-4 w-4" />
            Solved Problems ({profile.solved_problems.length})
          </h2>
        </div>

        <div className="border border-border/80 rounded-xl overflow-hidden bg-card divide-y divide-border/60">
          {profile.solved_problems.length === 0 ? (
            <div className="p-8 text-center text-xs text-muted-foreground font-sans">
              No problems solved yet.
            </div>
          ) : (
            profile.solved_problems.map((item) => (
              <Link
                key={item.problem_id}
                href={`/problems/${item.code}`}
                className="flex items-center justify-between p-3.5 hover:bg-secondary/40 transition-colors group"
              >
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs font-bold text-foreground w-8">
                    {item.code}
                  </span>
                  <div>
                    <h4 className="text-sm font-medium text-foreground group-hover:text-primary transition-colors">
                      {item.title}
                    </h4>
                    <span className="text-xs text-muted-foreground font-mono">
                      Solved {formatDate(item.solved_at)}
                    </span>
                  </div>
                </div>

                <DifficultyBadge difficulty={item.difficulty} />
              </Link>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
