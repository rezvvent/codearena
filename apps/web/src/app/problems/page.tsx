"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { ProblemListItem } from "@/types";
import { DifficultyBadge } from "@/components/difficulty-badge";
import {
  Check,
  X,
  Search,
  SlidersHorizontal,
  ArrowUpDown,
  Code2,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Plus,
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function ProblemsPage() {
  const { user } = useAuth();
  const [problems, setProblems] = useState<ProblemListItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters & Sorting state
  const [search, setSearch] = useState("");
  const [difficultyFilter, setDifficultyFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<string>("code");
  const [sortOrder, setSortOrder] = useState<string>("asc");

  const fetchProblems = async () => {
    setLoading(true);
    try {
      let minDiff: number | undefined;
      let maxDiff: number | undefined;

      if (difficultyFilter === "800-1200") {
        minDiff = 800;
        maxDiff = 1200;
      } else if (difficultyFilter === "1201-1600") {
        minDiff = 1201;
        maxDiff = 1600;
      } else if (difficultyFilter === "1601-2000") {
        minDiff = 1601;
        maxDiff = 2000;
      } else if (difficultyFilter === "2000+") {
        minDiff = 2001;
      }

      const list = await api.problems.list({
        search: search.trim() || undefined,
        min_difficulty: minDiff,
        max_difficulty: maxDiff,
        sort_by: sortBy,
        sort_order: sortOrder,
      });
      setProblems(list);
    } catch {
      setProblems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProblems();
  }, [difficultyFilter, sortBy, sortOrder]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchProblems();
  };

  const handleSortToggle = (column: string) => {
    if (sortBy === column) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortBy(column);
      setSortOrder("asc");
    }
  };

  return (
    <div className="space-y-6">
      {/* Title and Controls Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <Code2 className="h-6 w-6" />
            Problem Set
          </h1>
          <p className="text-xs text-muted-foreground">
            Explore curated programming challenges and submit your code solutions.
          </p>
        </div>

        {/* Filters and search bar */}
        <div className="flex flex-wrap items-center gap-3">
          {user && (
            <Link
              href="/problems/new"
              className="h-9 inline-flex items-center gap-1.5 px-3 rounded-lg bg-foreground text-background text-xs font-medium hover:bg-foreground/90 transition-colors shadow-sm"
            >
              <Plus className="h-3.5 w-3.5" />
              Create Problem
            </Link>
          )}

          {/* Search Form */}
          <form onSubmit={handleSearchSubmit} className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search problem..."
              className="h-9 w-44 sm:w-56 pl-9 pr-3 rounded-lg bg-card border border-border text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </form>

          {/* Difficulty dropdown */}
          <select
            value={difficultyFilter}
            onChange={(e) => setDifficultyFilter(e.target.value)}
            className="h-9 rounded-lg bg-card border border-border px-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
          >
            <option value="all">All Difficulties</option>
            <option value="800-1200">800 – 1200 (Easy)</option>
            <option value="1201-1600">1201 – 1600 (Medium)</option>
            <option value="1601-2000">1601 – 2000 (Hard)</option>
            <option value="2000+">2000+ (Master)</option>
          </select>
        </div>
      </div>

      {/* Problems Table */}
      <div className="border border-border/80 rounded-xl overflow-hidden bg-card shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="border-b border-border/60 bg-muted/40 text-xs font-semibold text-muted-foreground">
                <th className="py-3 px-4 w-12 text-center">Status</th>
                <th
                  onClick={() => handleSortToggle("code")}
                  className="py-3 px-4 w-20 cursor-pointer hover:text-foreground select-none"
                >
                  <div className="flex items-center gap-1">
                    <span>ID</span>
                    {sortBy === "code" && (
                      <ArrowUpDown className="h-3 w-3 text-primary" />
                    )}
                  </div>
                </th>
                <th
                  onClick={() => handleSortToggle("title")}
                  className="py-3 px-4 cursor-pointer hover:text-foreground select-none"
                >
                  <div className="flex items-center gap-1">
                    <span>Problem</span>
                    {sortBy === "title" && (
                      <ArrowUpDown className="h-3 w-3 text-primary" />
                    )}
                  </div>
                </th>
                <th
                  onClick={() => handleSortToggle("difficulty")}
                  className="py-3 px-4 w-32 cursor-pointer hover:text-foreground select-none"
                >
                  <div className="flex items-center gap-1">
                    <span>Difficulty</span>
                    {sortBy === "difficulty" && (
                      <ArrowUpDown className="h-3 w-3 text-primary" />
                    )}
                  </div>
                </th>
                <th
                  onClick={() => handleSortToggle("solved_count")}
                  className="py-3 px-4 w-28 text-right cursor-pointer hover:text-foreground select-none"
                >
                  <div className="flex items-center justify-end gap-1">
                    <span>Solved</span>
                    {sortBy === "solved_count" && (
                      <ArrowUpDown className="h-3 w-3 text-primary" />
                    )}
                  </div>
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-border/40 text-xs font-mono">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-muted-foreground">
                    Loading problem set...
                  </td>
                </tr>
              ) : problems.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-muted-foreground font-sans">
                    No problems match your current search or filters.
                  </td>
                </tr>
              ) : (
                problems.map((prob) => (
                  <tr
                    key={prob.id}
                    className="hover:bg-secondary/30 transition-colors group cursor-pointer"
                  >
                    {/* Status checkmark/red/empty */}
                    <td className="py-3.5 px-4 text-center">
                      {prob.user_status === "SOLVED" ? (
                        <span className="inline-flex items-center justify-center text-emerald-500" title="Solved">
                          <CheckCircle2 className="h-4 w-4" />
                        </span>
                      ) : prob.user_status === "ATTEMPTED" ? (
                        <span className="inline-flex items-center justify-center text-rose-500" title="Attempted">
                          <XCircle className="h-4 w-4" />
                        </span>
                      ) : (
                        <span className="text-muted-foreground/30">•</span>
                      )}
                    </td>

                    {/* ID */}
                    <td className="py-3.5 px-4 font-bold text-foreground">
                      <Link href={`/problems/${prob.code}`} className="hover:underline">
                        {prob.code}
                      </Link>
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

                    {/* Solved Count */}
                    <td className="py-3.5 px-4 text-right text-muted-foreground font-sans font-medium">
                      {prob.solved_count}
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
