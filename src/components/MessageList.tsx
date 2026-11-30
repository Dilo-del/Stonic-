import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  ExternalLink,
  RefreshCw,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { QUICK_REFINE_ACTIONS } from '../constants';
import type { ChatMessage } from '../types';
import { MarkdownRenderer } from './MarkdownRenderer';

interface MessageListProps {
  messages: ChatMessage[];
  assistantName: string;
  isGenerating: boolean;
  onRetry: () => void;
  onRegenerate: () => void;
  onRefine: (prompt: string) => void;
}

function formatTime(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(timestamp));
  } catch {
    return '';
  }
}

function stripMarkdownForSpeech(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, ' Code block omitted. ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[#>*_~|-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function MessageList({
  messages,
  assistantName,
  isGenerating,
  onRetry,
  onRegenerate,
  onRefine,
}: MessageListProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const shouldAutoScrollRef = useRef(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  const ttsSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window;

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    shouldAutoScrollRef.current = distanceFromBottom < 120;
  };

  useEffect(() => {
    if (shouldAutoScrollRef.current) {
      bottomRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' });
    }
  }, [messages, isGenerating]);

  useEffect(() => {
    return () => {
      if (ttsSupported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [ttsSupported]);

  const handleCopyMessage = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1800);
    } catch {
      // Ignore if clipboard unavailable
    }
  };

  const handleSpeakMessage = (id: string, text: string) => {
    if (!ttsSupported) return;
    if (speakingId === id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }

    window.speechSynthesis.cancel();
    const cleanText = stripMarkdownForSpeech(text);
    if (!cleanText) return;

    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.onend = () => {
      setSpeakingId((prev) => (prev === id ? null : prev));
    };
    utterance.onerror = () => {
      setSpeakingId((prev) => (prev === id ? null : prev));
    };
    setSpeakingId(id);
    window.speechSynthesis.speak(utterance);
  };

  return (
    <div
      ref={scrollContainerRef}
      onScroll={handleScroll}
      className="flex-1 overflow-y-auto px-4 py-6 sm:px-6"
    >
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
        {messages.map((message, index) => {
          const isUser = message.role === 'user';
          const isLast = index === messages.length - 1;
          const isStreamingPlaceholder =
            !isUser && isLast && isGenerating && message.content === '';

          if (isUser) {
            return (
              <div
                key={message.id}
                className="animate-message-in flex justify-end"
              >
                <div className="max-w-[85%] rounded-2xl bg-neutral-100 px-4 py-3 text-[15px] leading-relaxed text-neutral-900 sm:max-w-[75%] dark:bg-neutral-800 dark:text-neutral-100">
                  {message.image && (
                    <div className="mb-2.5 overflow-hidden rounded-xl border border-neutral-200 dark:border-neutral-700">
                      <img
                        src={message.image.previewUrl}
                        alt={message.image.name || 'Uploaded image'}
                        className="max-h-64 w-auto max-w-full object-contain"
                      />
                    </div>
                  )}
                  {message.content && (
                    <div className="whitespace-pre-wrap">{message.content}</div>
                  )}
                </div>
              </div>
            );
          }

          const showActions =
            (!isLast || !isGenerating) && message.content.trim() !== '';

          return (
            <div
              key={message.id}
              className="animate-message-in flex items-start gap-3.5"
            >
              <div
                className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border text-xs font-semibold ${
                  message.isError
                    ? 'border-red-200 bg-red-50 text-red-600 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-400'
                    : 'border-neutral-200 bg-neutral-50 text-teal-600 dark:border-neutral-800 dark:bg-neutral-900 dark:text-teal-400'
                }`}
                aria-hidden="true"
              >
                {message.isError ? (
                  <AlertCircle className="h-4 w-4" />
                ) : (
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-4 w-4"
                  >
                    <path d="M12 3a9 9 0 0 0-9 9c0 2.1.7 4 1.9 5.5L4 21l3.7-.9A9 9 0 1 0 12 3Z" />
                  </svg>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="mb-1 flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                  <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                    {assistantName}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {formatTime(message.createdAt)}
                  </span>
                </div>

                {isStreamingPlaceholder ? (
                  <div
                    className="flex h-7 items-center gap-1.5"
                    aria-label="Generating response"
                  >
                    <span className="typing-dot h-2 w-2 rounded-full bg-neutral-400 dark:bg-neutral-500" />
                    <span className="typing-dot h-2 w-2 rounded-full bg-neutral-400 dark:bg-neutral-500" />
                    <span className="typing-dot h-2 w-2 rounded-full bg-neutral-400 dark:bg-neutral-500" />
                  </div>
                ) : message.isError ? (
                  <div className="rounded-xl border border-red-200 bg-red-50/70 p-3.5 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200">
                    <p className="leading-relaxed">{message.content}</p>
                    {isLast && !isGenerating && (
                      <button
                        type="button"
                        onClick={onRetry}
                        className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-700 transition-colors hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 dark:border-red-800 dark:bg-neutral-900 dark:text-red-300 dark:hover:bg-red-950/60"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Try again</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    <MarkdownRenderer content={message.content} />

                    {/* Web Search Grounding Sources */}
                    {message.sources && message.sources.length > 0 && (
                      <div className="mt-3 border-t border-neutral-200/80 pt-2.5 dark:border-neutral-800">
                        <div className="mb-1.5 text-xs font-medium text-neutral-500 dark:text-neutral-400">
                          Sources
                        </div>
                        <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                          {message.sources.slice(0, 6).map((src) => (
                            <a
                              key={src.uri}
                              href={src.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex max-w-[260px] items-center gap-1 text-xs font-medium text-teal-700 hover:underline dark:text-teal-400"
                              title={src.title}
                            >
                              <span className="truncate">{src.title}</span>
                              <ExternalLink className="h-3 w-3 shrink-0 opacity-75" />
                            </a>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Response Actions */}
                    {showActions && (
                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            handleCopyMessage(message.id, message.content)
                          }
                          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-200"
                          aria-label="Copy response"
                        >
                          {copiedId === message.id ? (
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

                        {ttsSupported && (
                          <button
                            type="button"
                            onClick={() =>
                              handleSpeakMessage(message.id, message.content)
                            }
                            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-200"
                            aria-label={
                              speakingId === message.id
                                ? 'Stop reading aloud'
                                : 'Read aloud'
                            }
                          >
                            {speakingId === message.id ? (
                              <>
                                <VolumeX className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                                <span>Stop</span>
                              </>
                            ) : (
                              <>
                                <Volume2 className="h-3.5 w-3.5" />
                                <span>Listen</span>
                              </>
                            )}
                          </button>
                        )}

                        {isLast && !isGenerating && (
                          <>
                            <button
                              type="button"
                              onClick={onRegenerate}
                              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-200"
                              aria-label="Regenerate response"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                              <span>Regenerate</span>
                            </button>

                            <span
                              className="mx-1 hidden h-3.5 w-px bg-neutral-200 sm:inline-block dark:bg-neutral-800"
                              aria-hidden="true"
                            />

                            {QUICK_REFINE_ACTIONS.map((action) => (
                              <button
                                key={action.label}
                                type="button"
                                onClick={() => onRefine(action.prompt)}
                                className="rounded-md px-2 py-1 text-xs font-medium text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-200"
                              >
                                {action.label}
                              </button>
                            ))}
                          </>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
