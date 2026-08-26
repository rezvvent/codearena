"use client";

import React, { useEffect, useState } from "react";
import { SubmissionDetail, SubmissionStatus, SubmissionVerdict } from "@/types";
import { VerdictBadge } from "@/components/verdict-badge";
import { formatTimeMs, formatMemoryKb } from "@/lib/utils";
import { CheckCircle2, Clock, Cpu, AlertCircle, Loader2, Sparkles } from "lucide-react";
import Link from "next/link";

interface LiveSubmissionStepperProps {
  submissionId: string;
  initialData?: SubmissionDetail;
  onFinish?: (finalData: SubmissionDetail) => void;
}

export function LiveSubmissionStepper({
  submissionId,
  initialData,
  onFinish,
}: LiveSubmissionStepperProps) {
  const [submission, setSubmission] = useState<SubmissionDetail | null>(initialData || null);
  const [currentMessage, setCurrentMessage] = useState<string>("Waiting for judge...");
  const [currentTest, setCurrentTest] = useState<number>(0);
  const [totalTests, setTotalTests] = useState<number>(initialData?.total_tests || 0);

  useEffect(() => {
    let eventSource: EventSource | null = null;
    let isMounted = true;

    // Connect to SSE stream
    try {
      eventSource = new EventSource(`/api/submissions/${submissionId}/events`);

      eventSource.onmessage = (e) => {
        try {
          const data = JSON.parse(e.data);
          if (!isMounted) return;

          if (data.message) {
            setCurrentMessage(data.message);
          }
          if (data.current_test) {
            setCurrentTest(data.current_test);
          }
          if (data.total_tests) {
            setTotalTests(data.total_tests);
          }

          setSubmission((prev) => {
            const updated: any = {
              ...(prev || {}),
              id: data.submission_id || submissionId,
              status: data.status,
              verdict: data.verdict,
              passed_tests: data.passed_tests !== undefined ? data.passed_tests : prev?.passed_tests,
              total_tests: data.total_tests || prev?.total_tests || totalTests,
              execution_time_ms: data.execution_time_ms || prev?.execution_time_ms,
              peak_memory_kb: data.peak_memory_kb || prev?.peak_memory_kb,
              compiler_output: data.compiler_output || prev?.compiler_output,
            };
            return updated;
          });

          if (data.status === "FINISHED") {
            if (eventSource) {
              eventSource.close();
            }
            if (onFinish) {
              onFinish(data);
            }
          }
        } catch {
          // Ignore JSON parse err
        }
      };

      eventSource.onerror = () => {
        if (eventSource) {
          eventSource.close();
        }
      };
    } catch {
      // Ignore SSE init err
    }

    return () => {
      isMounted = false;
      if (eventSource) {
        eventSource.close();
      }
    };
  }, [submissionId, onFinish]);

  const isFinished = submission?.status === "FINISHED";

  return (
    <div className="p-4 rounded-xl border border-border/80 bg-card shadow-sm space-y-4">
      {/* Header with status badge */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs text-muted-foreground font-semibold">
            Submission #{submission?.numeric_id || submissionId.slice(0, 8)}
          </span>
          <VerdictBadge
            verdict={submission?.verdict}
            status={submission?.status}
          />
        </div>

        <Link
          href={`/submissions/${submissionId}`}
          className="text-xs text-primary hover:underline font-medium"
        >
          View Full Details →
        </Link>
      </div>

      {/* Progress & Live indicator */}
      {!isFinished ? (
        <div className="space-y-2 py-2">
          <div className="flex items-center justify-between text-xs text-muted-foreground font-mono">
            <span className="flex items-center gap-2">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-500" />
              {currentMessage}
            </span>
            {totalTests > 0 && currentTest > 0 && (
              <span>
                {currentTest} / {totalTests}
              </span>
            )}
          </div>

          <div className="w-full bg-muted/60 rounded-full h-1.5 overflow-hidden">
            <div
              className="bg-blue-500 h-1.5 rounded-full transition-all duration-300 animate-pulse"
              style={{
                width:
                  totalTests > 0
                    ? `${Math.max(5, (currentTest / totalTests) * 100)}%`
                    : "30%",
              }}
            />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2 py-2 border-y border-border/60 text-xs">
          <div className="flex flex-col">
            <span className="text-[11px] text-muted-foreground">Passed Tests</span>
            <span className="font-mono font-semibold text-foreground">
              {submission?.passed_tests || 0} / {submission?.total_tests || 0}
            </span>
          </div>

          <div className="flex flex-col">
            <span className="text-[11px] text-muted-foreground">Time</span>
            <span className="font-mono font-semibold text-foreground">
              {formatTimeMs(submission?.execution_time_ms)}
            </span>
          </div>

          <div className="flex flex-col">
            <span className="text-[11px] text-muted-foreground">Memory</span>
            <span className="font-mono font-semibold text-foreground">
              {formatMemoryKb(submission?.peak_memory_kb)}
            </span>
          </div>
        </div>
      )}

      {/* Compiler output if error */}
      {submission?.verdict === "COMPILATION_ERROR" && submission?.compiler_output && (
        <div className="rounded-lg bg-zinc-950 p-3 text-xs font-mono text-rose-400 overflow-x-auto max-h-48">
          <p className="font-bold text-rose-300 mb-1">Compilation Output:</p>
          <pre>{submission.compiler_output}</pre>
        </div>
      )}
    </div>
  );
}
