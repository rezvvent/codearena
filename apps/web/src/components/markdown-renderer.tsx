"use client";

import React, { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import rehypeRaw from "rehype-raw";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils";

interface MarkdownRendererProps {
  content: string;
  className?: string;
}

export function MarkdownRenderer({ content, className }: MarkdownRendererProps) {
  return (
    <div
      className={cn(
        "prose prose-zinc dark:prose-invert max-w-none text-sm leading-relaxed",
        "prose-p:my-2 prose-headings:font-semibold prose-headings:tracking-tight",
        "prose-pre:p-0 prose-pre:bg-transparent prose-pre:border-0",
        "prose-code:font-mono prose-code:text-xs prose-code:bg-muted/80 prose-code:px-1 prose-code:py-0.5 prose-code:rounded prose-code:before:content-none prose-code:after:content-none",
        className
      )}
    >
      <ReactMarkdown
        remarkPlugins={[remarkMath]}
        rehypePlugins={[rehypeKatex, rehypeRaw]}
        components={{
          code({ node, inline, className, children, ...props }: any) {
            const match = /language-(\w+)/.exec(className || "");
            const textContent = String(children).replace(/\n$/, "");

            if (!inline && match) {
              return <CodeBlock language={match[1]} content={textContent} />;
            }

            if (!inline && textContent.includes("\n")) {
              return <CodeBlock language="text" content={textContent} />;
            }

            return (
              <code className={cn("font-mono text-xs bg-muted px-1.5 py-0.5 rounded", className)} {...props}>
                {children}
              </code>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}

function CodeBlock({ language, content }: { language: string; content: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="relative my-3 rounded-lg border border-border/80 bg-muted/40 overflow-hidden group">
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-border/40 bg-muted/70 text-[11px] font-mono text-muted-foreground">
        <span>{language}</span>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1 hover:text-foreground transition-colors"
          title="Copy code"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-emerald-500" />
              <span className="text-emerald-500">Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-3 font-mono text-xs overflow-x-auto text-foreground">
        <code>{content}</code>
      </pre>
    </div>
  );
}
