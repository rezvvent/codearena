import React from "react";
import Link from "next/link";
import { Terminal } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t border-border/40 bg-background/50 py-6 text-xs text-muted-foreground">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Terminal className="h-3.5 w-3.5" />
          <span>CodeArena Competitive Programming Judge System</span>
        </div>

        <div className="flex items-center gap-4">
          <Link href="/problems" className="hover:text-foreground transition-colors">
            Problems
          </Link>
          <Link href="/submissions" className="hover:text-foreground transition-colors">
            Submissions
          </Link>
          <span className="text-border">|</span>
          <span className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Judge Online
          </span>
        </div>
      </div>
    </footer>
  );
}
