import React from "react";
import { cn } from "@/lib/utils";

interface DifficultyBadgeProps {
  difficulty: number;
  className?: string;
}

export function DifficultyBadge({ difficulty, className }: DifficultyBadgeProps) {
  // Codeforces-inspired difficulty coloring
  const getColorClass = (diff: number) => {
    if (diff < 1200) {
      return "text-zinc-600 dark:text-zinc-400 bg-zinc-500/10 border-zinc-500/20";
    }
    if (diff < 1400) {
      return "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20";
    }
    if (diff < 1600) {
      return "text-cyan-600 dark:text-cyan-400 bg-cyan-500/10 border-cyan-500/20";
    }
    if (diff < 1900) {
      return "text-blue-600 dark:text-blue-400 bg-blue-500/10 border-blue-500/20";
    }
    if (diff < 2100) {
      return "text-purple-600 dark:text-purple-400 bg-purple-500/10 border-purple-500/20";
    }
    if (diff < 2400) {
      return "text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/20";
    }
    return "text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/20 font-bold";
  };

  return (
    <span
      className={cn(
        "inline-flex items-center px-2 py-0.5 rounded text-xs font-mono font-medium border",
        getColorClass(difficulty),
        className
      )}
    >
      {difficulty}
    </span>
  );
}
