import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface MarkdownRendererProps {
  content: string;
}

interface CodeBlockProps {
  language: string;
  code: string;
}

function CodeBlock({ language, code }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored if clipboard unavailable
    }
  };

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-neutral-200 bg-neutral-50 dark:border-neutral-800 dark:bg-[#111318]">
      <div className="flex items-center justify-between border-b border-neutral-200 px-3.5 py-2 text-xs text-neutral-500 dark:border-neutral-800 dark:text-neutral-400">
        <span className="font-mono lowercase">
          {language || 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-neutral-600 transition-colors hover:bg-neutral-200/60 hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white"
          aria-label="Copy code"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 text-[13px] leading-relaxed text-neutral-800 dark:text-neutral-200">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function isSafeUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === 'http:' ||
      parsed.protocol === 'https:' ||
      parsed.protocol === 'mailto:'
    );
  } catch {
    return false;
  }
}

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const tokens: React.ReactNode[] = [];
  const pattern =
    /(`[^`]+`|\*\*[^*]+\*\*|__[^_]+__|~~[^~]+~~|\*[^*\n]+\*|_[^_\n]+_|\[[^\]]+\]\([^)]+\))/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const key = `${keyPrefix}-${idx++}`;

    if (token.startsWith('`') && token.endsWith('`')) {
      tokens.push(
        <code
          key={key}
          className="rounded-md bg-neutral-100 px-1.5 py-0.5 font-mono text-[0.875em] text-neutral-800 dark:bg-neutral-800 dark:text-neutral-200"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (
      (token.startsWith('**') && token.endsWith('**')) ||
      (token.startsWith('__') && token.endsWith('__'))
    ) {
      tokens.push(
        <strong key={key} className="font-semibold text-neutral-900 dark:text-white">
          {renderInline(token.slice(2, -2), key)}
        </strong>
      );
    } else if (token.startsWith('~~') && token.endsWith('~~')) {
      tokens.push(
        <del key={key} className="opacity-75">
          {renderInline(token.slice(2, -2), key)}
        </del>
      );
    } else if (
      (token.startsWith('*') && token.endsWith('*')) ||
      (token.startsWith('_') && token.endsWith('_'))
    ) {
      tokens.push(
        <em key={key} className="italic">
          {renderInline(token.slice(1, -1), key)}
        </em>
      );
    } else if (token.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (linkMatch && isSafeUrl(linkMatch[2])) {
        tokens.push(
          <a
            key={key}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-teal-700 underline decoration-teal-700/40 underline-offset-2 hover:decoration-teal-700 dark:text-teal-400 dark:decoration-teal-400/40 dark:hover:decoration-teal-400"
          >
            {linkMatch[1]}
          </a>
        );
      } else {
        tokens.push(token);
      }
    }

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }

  return tokens;
}

function renderTextBlocks(text: string, blockPrefix: string): React.ReactNode[] {
  const lines = text.split('\n');
  const elements: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      elements.push(
        <hr
          key={`${blockPrefix}-hr-${i}`}
          className="my-4 border-neutral-200 dark:border-neutral-800"
        />
      );
      i++;
      continue;
    }

    // Headings
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const headingText = headingMatch[2];
      const key = `${blockPrefix}-h-${i}`;
      if (level === 1) {
        elements.push(
          <h1
            key={key}
            className="mt-4 mb-2 text-xl font-semibold tracking-tight text-neutral-900 first:mt-0 dark:text-white"
          >
            {renderInline(headingText, key)}
          </h1>
        );
      } else if (level === 2) {
        elements.push(
          <h2
            key={key}
            className="mt-4 mb-2 text-lg font-semibold tracking-tight text-neutral-900 first:mt-0 dark:text-white"
          >
            {renderInline(headingText, key)}
          </h2>
        );
      } else {
        elements.push(
          <h3
            key={key}
            className="mt-3 mb-1.5 text-base font-semibold text-neutral-900 first:mt-0 dark:text-white"
          >
            {renderInline(headingText, key)}
          </h3>
        );
      }
      i++;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      const key = `${blockPrefix}-bq-${i}`;
      elements.push(
        <blockquote
          key={key}
          className="my-3 rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-neutral-700 dark:border-neutral-800 dark:bg-neutral-900/60 dark:text-neutral-300"
        >
          {quoteLines.map((ql, qi) => (
            <p key={`${key}-${qi}`} className="leading-relaxed">
              {renderInline(ql, `${key}-${qi}`)}
            </p>
          ))}
        </blockquote>
      );
      continue;
    }

    // Simple Markdown Table
    if (
      trimmed.startsWith('|') &&
      i + 1 < lines.length &&
      /^\|?[\s:-]+\|/.test(lines[i + 1].trim())
    ) {
      const parseRow = (row: string) =>
        row
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((cell) => cell.trim());

      const headers = parseRow(lines[i]);
      i += 2; // Skip header + separator
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(parseRow(lines[i]));
        i++;
      }

      const key = `${blockPrefix}-tbl-${i}`;
      elements.push(
        <div
          key={key}
          className="my-3 overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-800"
        >
          <table className="w-full border-collapse text-left text-sm">
            <thead className="bg-neutral-50 dark:bg-neutral-900/70">
              <tr>
                {headers.map((h, hi) => (
                  <th
                    key={`${key}-h-${hi}`}
                    className="border-b border-neutral-200 px-3.5 py-2 font-semibold text-neutral-900 dark:border-neutral-800 dark:text-neutral-100"
                  >
                    {renderInline(h, `${key}-h-${hi}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, ri) => (
                <tr
                  key={`${key}-r-${ri}`}
                  className="border-b border-neutral-100 last:border-b-0 dark:border-neutral-800/70"
                >
                  {headers.map((_, ci) => (
                    <td
                      key={`${key}-r-${ri}-c-${ci}`}
                      className="px-3.5 py-2 text-neutral-700 tabular-nums dark:text-neutral-300"
                    >
                      {renderInline(row[ci] ?? '', `${key}-r-${ri}-c-${ci}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Unordered list
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*+]\s+/, ''));
        i++;
      }
      const key = `${blockPrefix}-ul-${i}`;
      elements.push(
        <ul
          key={key}
          className="my-2.5 list-disc space-y-1.5 pl-6 text-neutral-800 dark:text-neutral-200"
        >
          {items.map((item, ii) => (
            <li key={`${key}-${ii}`} className="leading-relaxed">
              {renderInline(item, `${key}-${ii}`)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ''));
        i++;
      }
      const key = `${blockPrefix}-ol-${i}`;
      elements.push(
        <ol
          key={key}
          className="my-2.5 list-decimal space-y-1.5 pl-6 text-neutral-800 dark:text-neutral-200"
        >
          {items.map((item, ii) => (
            <li key={`${key}-${ii}`} className="leading-relaxed">
              {renderInline(item, `${key}-${ii}`)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Paragraph (collect contiguous plain lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(#{1,4}\s+|[-*+]\s+|\d+\.\s+|>\s?|(-{3,}|\*{3,}|_{3,})$|\|)/.test(
        lines[i].trim()
      )
    ) {
      paraLines.push(lines[i]);
      i++;
    }
    const key = `${blockPrefix}-p-${i}`;
    elements.push(
      <p
        key={key}
        className="my-2.5 leading-relaxed text-neutral-800 first:mt-0 last:mb-0 dark:text-neutral-200"
      >
        {paraLines.map((pl, pi) => (
          <React.Fragment key={`${key}-${pi}`}>
            {pi > 0 && <br />}
            {renderInline(pl, `${key}-${pi}`)}
          </React.Fragment>
        ))}
      </p>
    );
  }

  return elements;
}

export function MarkdownRenderer({ content }: MarkdownRendererProps) {
  const parts: Array<{ type: 'text' | 'code'; content: string; lang?: string }> =
    [];
  const fenceRegex = /```([a-zA-Z0-9_+-]*)\n([\s\S]*?)```/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = fenceRegex.exec(content)) !== null) {
    if (match.index > lastIndex) {
      parts.push({
        type: 'text',
        content: content.slice(lastIndex, match.index),
      });
    }
    parts.push({
      type: 'code',
      lang: match[1] || '',
      content: match[2].replace(/\n$/, ''),
    });
    lastIndex = fenceRegex.lastIndex;
  }

  const remaining = content.slice(lastIndex);
  // Handle unclosed fenced code block gracefully while streaming
  const unclosedFence = /^([\s\S]*?)```([a-zA-Z0-9_+-]*)\n([\s\S]*)$/.exec(
    remaining
  );
  if (unclosedFence) {
    if (unclosedFence[1]) {
      parts.push({ type: 'text', content: unclosedFence[1] });
    }
    parts.push({
      type: 'code',
      lang: unclosedFence[2] || '',
      content: unclosedFence[3],
    });
  } else if (remaining) {
    parts.push({ type: 'text', content: remaining });
  }

  return (
    <div className="min-w-0 break-words text-[15px]">
      {parts.map((part, index) =>
        part.type === 'code' ? (
          <CodeBlock
            key={`code-${index}`}
            language={part.lang ?? ''}
            code={part.content}
          />
        ) : (
          <React.Fragment key={`text-${index}`}>
            {renderTextBlocks(part.content, `blk-${index}`)}
          </React.Fragment>
        )
      )}
    </div>
  );
}
