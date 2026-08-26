import React from "react";
import { SubmissionVerdict, SubmissionStatus } from "@/types";
import { getVerdictBadgeClass, cn } from "@/lib/utils";
import {
  CheckCircle2,
  XCircle,
  Clock,
  Cpu,
  AlertTriangle,
  FileCode2,
  Loader2,
  HelpCircle,
} from "lucide-react";

interface VerdictBadgeProps {
  verdict?: SubmissionVerdict | null;
  status?: SubmissionStatus | string;
  className?: string;
  showIcon?: boolean;
}

export function VerdictBadge({
  verdict,
  status,
  className,
  showIcon = true,
}: VerdictBadgeProps) {
  const meta = getVerdictBadgeClass(verdict, status);

  const getIcon = () => {
    if (status && status !== "FINISHED") {
      return <Loader2 className="h-3.5 w-3.5 animate-spin" />;
    }
    switch (verdict) {
      case "ACCEPTED":
        return <CheckCircle2 className="h-3.5 w-3.5" />;
      case "WRONG_ANSWER":
        return <XCircle className="h-3.5 w-3.5" />;
      case "TIME_LIMIT_EXCEEDED":
        return <Clock className="h-3.5 w-3.5" />;
      case "MEMORY_LIMIT_EXCEEDED":
        return <Cpu className="h-3.5 w-3.5" />;
      case "RUNTIME_ERROR":
        return <AlertTriangle className="h-3.5 w-3.5" />;
      case "COMPILATION_ERROR":
        return <FileCode2 className="h-3.5 w-3.5" />;
      default:
        return <HelpCircle className="h-3.5 w-3.5" />;
    }
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border font-mono transition-colors",
        meta.bg,
        className
      )}
    >
      {showIcon && getIcon()}
      <span>{meta.label}</span>
    </span>
  );
}
