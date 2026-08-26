import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { SubmissionLanguage, SubmissionVerdict } from "@/types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatTimeMs(ms?: number | null): string {
  if (ms === null || ms === undefined) return "—";
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

export function formatMemoryKb(kb?: number | null): string {
  if (kb === null || kb === undefined) return "—";
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export function formatDate(dateString: string): string {
  try {
    const d = new Date(dateString);
    return d.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return dateString;
  }
}

export const LANGUAGE_OPTIONS: { value: SubmissionLanguage; label: string; monacoLang: string }[] = [
  { value: "cpp20", label: "GNU C++20", monacoLang: "cpp" },
  { value: "cpp17", label: "GNU C++17", monacoLang: "cpp" },
  { value: "python3", label: "Python 3.12", monacoLang: "python" },
  { value: "javascript", label: "Node.js (JavaScript)", monacoLang: "javascript" },
];

export const STARTER_TEMPLATES: Record<SubmissionLanguage, string> = {
  cpp20: `#include <iostream>
#include <vector>
#include <string>
#include <algorithm>

using namespace std;

int main() {
    ios_base::sync_with_stdio(false);
    cin.tie(NULL);

    // Solution code here
    int w;
    if (cin >> w) {
        if (w > 2 && w % 2 == 0) {
            cout << "YES\\n";
        } else {
            cout << "NO\\n";
        }
    }

    return 0;
}
`,
  cpp17: `#include <iostream>
#include <vector>
#include <string>
#include <algorithm>

using namespace std;

int main() {
    ios_base::sync_with_stdio(false);
    cin.tie(NULL);

    // Solution code here
    int w;
    if (cin >> w) {
        if (w > 2 && w % 2 == 0) {
            cout << "YES\\n";
        } else {
            cout << "NO\\n";
        }
    }

    return 0;
}
`,
  python3: `import sys

def main():
    input_data = sys.stdin.read().split()
    if not input_data:
        return
    
    w = int(input_data[0])
    if w > 2 and w % 2 == 0:
        print("YES")
    else:
        print("NO")

if __name__ == "__main__":
    main()
`,
  javascript: `const fs = require('fs');

function main() {
    const input = fs.readFileSync(0, 'utf-8').trim();
    if (!input) return;

    const w = parseInt(input, 10);
    if (w > 2 && w % 2 === 0) {
        console.log("YES");
    } else {
        console.log("NO");
    }
}

main();
`,
};

export function getVerdictBadgeClass(verdict?: SubmissionVerdict | null, status?: string): {
  bg: string;
  text: string;
  label: string;
} {
  if (status && status !== "FINISHED") {
    return {
      bg: "bg-blue-500/10 border-blue-500/20 text-blue-500",
      text: "text-blue-500",
      label: status === "COMPILING" ? "Compiling" : status === "RUNNING" ? "Running" : "Queued",
    };
  }

  switch (verdict) {
    case "ACCEPTED":
      return {
        bg: "bg-emerald-500/10 border-emerald-500/30 text-emerald-500 dark:text-emerald-400",
        text: "text-emerald-600 dark:text-emerald-400",
        label: "Accepted",
      };
    case "WRONG_ANSWER":
      return {
        bg: "bg-rose-500/10 border-rose-500/30 text-rose-500 dark:text-rose-400",
        text: "text-rose-600 dark:text-rose-400",
        label: "Wrong Answer",
      };
    case "TIME_LIMIT_EXCEEDED":
      return {
        bg: "bg-amber-500/10 border-amber-500/30 text-amber-500 dark:text-amber-400",
        text: "text-amber-600 dark:text-amber-400",
        label: "Time Limit Exceeded",
      };
    case "MEMORY_LIMIT_EXCEEDED":
      return {
        bg: "bg-purple-500/10 border-purple-500/30 text-purple-500 dark:text-purple-400",
        text: "text-purple-600 dark:text-purple-400",
        label: "Memory Limit Exceeded",
      };
    case "RUNTIME_ERROR":
      return {
        bg: "bg-orange-500/10 border-orange-500/30 text-orange-500 dark:text-orange-400",
        text: "text-orange-600 dark:text-orange-400",
        label: "Runtime Error",
      };
    case "COMPILATION_ERROR":
      return {
        bg: "bg-zinc-500/10 border-zinc-500/30 text-zinc-500 dark:text-zinc-400",
        text: "text-zinc-600 dark:text-zinc-400",
        label: "Compilation Error",
      };
    default:
      return {
        bg: "bg-zinc-500/10 border-zinc-500/20 text-zinc-400",
        text: "text-zinc-400",
        label: "Pending",
      };
  }
}
