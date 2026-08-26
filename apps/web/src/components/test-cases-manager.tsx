"use client";

import React, { useState } from "react";
import { TestCaseCreate } from "@/types";
import { Plus, Trash2, UploadCloud, FileText, Check } from "lucide-react";
import { cn } from "@/lib/utils";

interface TestCasesManagerProps {
  testCases: TestCaseCreate[];
  onChange: (cases: TestCaseCreate[]) => void;
}

export function TestCasesManager({ testCases, onChange }: TestCasesManagerProps) {
  const [showImportModal, setShowImportModal] = useState(false);
  const [rawImportText, setRawImportText] = useState("");
  const [importError, setImportError] = useState<string | null>(null);

  const handleAddTest = () => {
    onChange([
      ...testCases,
      {
        input_data: "",
        expected_output: "",
        is_sample: testCases.length === 0, // default first one to sample
        order_index: testCases.length + 1,
      },
    ]);
  };

  const handleRemoveTest = (index: number) => {
    const next = testCases.filter((_, i) => i !== index);
    onChange(next);
  };

  const handleUpdateTest = (index: number, field: keyof TestCaseCreate, val: any) => {
    const next = [...testCases];
    next[index] = { ...next[index], [field]: val };
    onChange(next);
  };

  const handleImportSubmit = () => {
    setImportError(null);
    if (!rawImportText.trim()) {
      setImportError("Please provide test case data to import.");
      return;
    }

    try {
      // 1. Try parsing JSON format: [{ "input": "...", "output": "...", "is_sample": false }]
      const parsed = JSON.parse(rawImportText);
      if (Array.isArray(parsed)) {
        const importedList: TestCaseCreate[] = parsed.map((item, idx) => ({
          input_data: String(item.input_data ?? item.input ?? ""),
          expected_output: String(item.expected_output ?? item.output ?? ""),
          is_sample: Boolean(item.is_sample ?? item.sample ?? false),
          order_index: testCases.length + idx + 1,
        }));
        onChange([...testCases, ...importedList]);
        setShowImportModal(false);
        setRawImportText("");
        return;
      }
    } catch {
      // 2. If not JSON, parse custom text block delimiter:
      // Format:
      // === INPUT ===
      // ...
      // === OUTPUT ===
      // ...
      // === TEST ===
      try {
        const blocks = rawImportText.split(/=== TEST ===|--- TEST ---/i);
        const importedList: TestCaseCreate[] = [];

        for (const block of blocks) {
          const trimmed = block.trim();
          if (!trimmed) continue;

          let inputStr = "";
          let outputStr = "";

          if (trimmed.includes("=== OUTPUT ===") || trimmed.includes("--- OUTPUT ---")) {
            const parts = trimmed.split(/=== OUTPUT ===|--- OUTPUT ---/i);
            inputStr = parts[0].replace(/=== INPUT ===|--- INPUT ---/i, "").trim();
            outputStr = parts[1].trim();
          } else {
            // Split by newline pair if simple text
            const parts = trimmed.split(/\n\s*\n/);
            inputStr = parts[0] ? parts[0].trim() : "";
            outputStr = parts[1] ? parts[1].trim() : "";
          }

          if (inputStr || outputStr) {
            importedList.push({
              input_data: inputStr + (inputStr.endsWith("\n") ? "" : "\n"),
              expected_output: outputStr + (outputStr.endsWith("\n") ? "" : "\n"),
              is_sample: false,
              order_index: testCases.length + importedList.length + 1,
            });
          }
        }

        if (importedList.length > 0) {
          onChange([...testCases, ...importedList]);
          setShowImportModal(false);
          setRawImportText("");
          return;
        }
      } catch (err: any) {
        setImportError(`Parse error: ${err.message}`);
        return;
      }
    }

    setImportError("Unable to parse test cases. Please use JSON or standard input/output blocks.");
  };

  return (
    <div className="space-y-4">
      {/* Header with actions */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-foreground">
            Test Cases ({testCases.length})
          </h3>
          <p className="text-xs text-muted-foreground">
            Sample tests are shown on the problem statement; non-sample tests are hidden during evaluation.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowImportModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-secondary text-secondary-foreground hover:bg-secondary/80 rounded-md border border-border transition-colors"
          >
            <UploadCloud className="h-3.5 w-3.5" />
            Import Tests
          </button>
          <button
            type="button"
            onClick={handleAddTest}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-foreground text-background hover:bg-foreground/90 rounded-md transition-colors shadow-sm"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Test
          </button>
        </div>
      </div>

      {/* Test Cases List */}
      {testCases.length === 0 ? (
        <div className="text-center py-10 border border-dashed rounded-lg border-border/80 bg-muted/20">
          <FileText className="h-8 w-8 text-muted-foreground mx-auto mb-2 opacity-50" />
          <p className="text-xs text-muted-foreground">No test cases added yet.</p>
          <button
            type="button"
            onClick={handleAddTest}
            className="mt-3 text-xs text-primary font-medium hover:underline"
          >
            + Add First Test Case
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {testCases.map((tc, idx) => (
            <div
              key={idx}
              className={cn(
                "p-4 rounded-lg border transition-colors bg-card",
                tc.is_sample
                  ? "border-emerald-500/30 bg-emerald-500/[0.02]"
                  : "border-border/80"
              )}
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs font-semibold text-foreground">
                    Test #{idx + 1}
                  </span>
                  <label className="flex items-center gap-1.5 text-xs font-medium cursor-pointer text-muted-foreground hover:text-foreground">
                    <input
                      type="checkbox"
                      checked={tc.is_sample}
                      onChange={(e) => handleUpdateTest(idx, "is_sample", e.target.checked)}
                      className="rounded border-border text-emerald-600 focus:ring-emerald-500 h-3.5 w-3.5"
                    />
                    <span>Sample Test (Visible)</span>
                  </label>
                </div>

                <button
                  type="button"
                  onClick={() => handleRemoveTest(idx)}
                  className="text-muted-foreground hover:text-rose-500 p-1 rounded hover:bg-rose-500/10 transition-colors"
                  title="Delete test case"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-mono font-medium text-muted-foreground mb-1">
                    Input Data
                  </label>
                  <textarea
                    rows={4}
                    value={tc.input_data}
                    onChange={(e) => handleUpdateTest(idx, "input_data", e.target.value)}
                    placeholder="e.g. 8"
                    className="w-full rounded-md bg-background border border-border p-2 font-mono text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary resize-y"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono font-medium text-muted-foreground mb-1">
                    Expected Output
                  </label>
                  <textarea
                    rows={4}
                    value={tc.expected_output}
                    onChange={(e) => handleUpdateTest(idx, "expected_output", e.target.value)}
                    placeholder="e.g. YES"
                    className="w-full rounded-md bg-background border border-border p-2 font-mono text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary resize-y"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Bulk Import Modal */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-card border border-border rounded-xl max-w-xl w-full p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h4 className="font-semibold text-sm text-foreground">Import Test Cases in Bulk</h4>
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="text-xs text-muted-foreground hover:text-foreground"
              >
                Close
              </button>
            </div>

            <p className="text-xs text-muted-foreground">
              Paste JSON array or separated blocks. Example JSON:
              <br />
              <code className="text-[11px] text-foreground bg-muted px-1.5 py-0.5 rounded font-mono block mt-1">
                [{'{"input": "8", "output": "YES", "is_sample": true}'}]
              </code>
            </p>

            {importError && (
              <div className="p-2 rounded bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs">
                {importError}
              </div>
            )}

            <textarea
              rows={8}
              value={rawImportText}
              onChange={(e) => setRawImportText(e.target.value)}
              placeholder="Paste JSON or raw test format here..."
              className="w-full rounded-md bg-background border border-border p-3 font-mono text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            />

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="px-3 py-1.5 text-xs text-muted-foreground hover:bg-secondary rounded-md"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleImportSubmit}
                className="px-4 py-1.5 text-xs font-medium bg-foreground text-background rounded-md hover:bg-foreground/90 transition-colors"
              >
                Import Tests
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
