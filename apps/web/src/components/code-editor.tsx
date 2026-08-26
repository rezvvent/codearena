"use client";

import React, { useRef } from "react";
import Editor, { OnMount } from "@monaco-editor/react";
import { SubmissionLanguage } from "@/types";
import { LANGUAGE_OPTIONS, STARTER_TEMPLATES } from "@/lib/utils";
import { RotateCcw, Check, Loader2, Sparkles } from "lucide-react";

interface CodeEditorProps {
  language: SubmissionLanguage;
  onLanguageChange: (lang: SubmissionLanguage) => void;
  value: string;
  onChange: (val: string) => void;
  savingStatus?: "idle" | "saving" | "saved" | "error";
  lastSavedAt?: string | null;
  height?: string;
  readOnly?: boolean;
}

export function CodeEditor({
  language,
  onLanguageChange,
  value,
  onChange,
  savingStatus = "idle",
  lastSavedAt,
  height = "520px",
  readOnly = false,
}: CodeEditorProps) {
  const editorRef = useRef<any>(null);

  const handleEditorDidMount: OnMount = (editor, monaco) => {
    editorRef.current = editor;
  };

  const handleResetTemplate = () => {
    if (confirm("Reset editor to default starter code for this language?")) {
      const template = STARTER_TEMPLATES[language] || "";
      onChange(template);
    }
  };

  const currentOption = LANGUAGE_OPTIONS.find((l) => l.value === language) || LANGUAGE_OPTIONS[0];

  return (
    <div className="flex flex-col h-full border border-border/80 rounded-xl overflow-hidden bg-card shadow-sm">
      {/* Top Editor Toolbar */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-border/60 bg-muted/30 text-xs">
        {/* Language selector */}
        <div className="flex items-center gap-3">
          <label className="text-muted-foreground font-medium">Language:</label>
          <select
            value={language}
            onChange={(e) => onLanguageChange(e.target.value as SubmissionLanguage)}
            disabled={readOnly}
            className="h-8 rounded-md bg-background border border-border px-2.5 py-1 text-xs font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer disabled:opacity-50"
          >
            {LANGUAGE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Status indicator & Reset action */}
        <div className="flex items-center gap-4">
          {/* Autosave badge */}
          {!readOnly && (
            <div className="flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
              {savingStatus === "saving" && (
                <>
                  <Loader2 className="h-3 w-3 animate-spin text-blue-500" />
                  <span>Saving...</span>
                </>
              )}
              {savingStatus === "saved" && (
                <>
                  <Check className="h-3 w-3 text-emerald-500" />
                  <span>Saved {lastSavedAt ? `at ${lastSavedAt}` : ""}</span>
                </>
              )}
              {savingStatus === "error" && (
                <span className="text-rose-500">Failed to save draft</span>
              )}
            </div>
          )}

          {!readOnly && (
            <button
              onClick={handleResetTemplate}
              className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground px-2 py-1 rounded hover:bg-muted transition-colors"
              title="Reset starter template"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Monaco Code Editor Area */}
      <div className="flex-1 w-full min-h-[350px]">
        <Editor
          height={height}
          language={currentOption.monacoLang}
          value={value}
          onChange={(val) => onChange(val || "")}
          onMount={handleEditorDidMount}
          theme="vs-dark"
          options={{
            fontSize: 13,
            fontFamily: '"JetBrains Mono", "Fira Code", monospace',
            tabSize: 4,
            minimap: { enabled: false },
            scrollBeyondLastLine: false,
            automaticLayout: true,
            lineNumbers: "on",
            readOnly: readOnly,
            cursorBlinking: "smooth",
            smoothScrolling: true,
            padding: { top: 12, bottom: 12 },
            renderLineHighlight: "all",
          }}
        />
      </div>
    </div>
  );
}
