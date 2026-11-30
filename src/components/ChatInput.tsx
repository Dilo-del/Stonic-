import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Globe,
  ImagePlus,
  Mic,
  MicOff,
  Square,
  X,
} from 'lucide-react';
import { AI_MODES } from '../constants';
import type { AiMode, ImageAttachment } from '../types';
import { processImageFile } from '../utils/image';

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
}

interface ChatInputProps {
  value: string;
  isGenerating: boolean;
  assistantName: string;
  aiMode: AiMode;
  useWebSearch: boolean;
  pendingImage: ImageAttachment | null;
  onChange: (value: string) => void;
  onChangeMode: (mode: AiMode) => void;
  onToggleWebSearch: () => void;
  onAttachImage: (image: ImageAttachment | null) => void;
  onSend: () => void;
  onStop: () => void;
}

function getSpeechRecognitionConstructor():
  | (new () => SpeechRecognitionInstance)
  | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as Record<string, unknown>;
  const ctor = win.SpeechRecognition ?? win.webkitSpeechRecognition;
  return typeof ctor === 'function'
    ? (ctor as new () => SpeechRecognitionInstance)
    : null;
}

export function ChatInput({
  value,
  isGenerating,
  assistantName,
  aiMode,
  useWebSearch,
  pendingImage,
  onChange,
  onChangeMode,
  onToggleWebSearch,
  onAttachImage,
  onSend,
  onStop,
}: ChatInputProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const baseValueBeforeSpeechRef = useRef('');

  const [isListening, setIsListening] = useState(false);
  const [attachError, setAttachError] = useState<string | null>(null);
  const speechSupported = Boolean(getSpeechRecognitionConstructor());

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [value]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const stopDictation = () => {
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    setIsListening(false);
  };

  const toggleDictation = () => {
    if (isListening) {
      stopDictation();
      return;
    }

    const SpeechCtor = getSpeechRecognitionConstructor();
    if (!SpeechCtor) return;

    const recognition = new SpeechCtor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = navigator.language || 'en-US';
    baseValueBeforeSpeechRef.current = value.trim() ? `${value.trim()} ` : '';

    recognition.onresult = (event) => {
      let transcript = '';
      for (let i = 0; i < event.results.length; i++) {
        transcript += event.results[i][0]?.transcript ?? '';
      }
      onChange(`${baseValueBeforeSpeechRef.current}${transcript}`);
    };

    recognition.onerror = () => {
      setIsListening(false);
      recognitionRef.current = null;
    };

    recognition.onend = () => {
      setIsListening(false);
      recognitionRef.current = null;
    };

    recognitionRef.current = recognition;
    setIsListening(true);
    recognition.start();
  };

  const handleImageFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setAttachError(null);
    try {
      const processed = await processImageFile(files[0]);
      onAttachImage(processed);
    } catch (err) {
      setAttachError(
        err instanceof Error ? err.message : 'Could not attach this image.'
      );
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          setAttachError(null);
          void processImageFile(file)
            .then((processed) => onAttachImage(processed))
            .catch((err) =>
              setAttachError(
                err instanceof Error ? err.message : 'Could not paste image.'
              )
            );
          break;
        }
      }
    }
  };

  const canSend =
    (value.trim().length > 0 || Boolean(pendingImage)) && !isGenerating;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (canSend) {
        if (isListening) stopDictation();
        onSend();
      }
    }
  };

  const handleSendClick = () => {
    if (isListening) stopDictation();
    onSend();
  };

  return (
    <div className="border-t border-neutral-100 bg-white px-4 pt-2.5 pb-4 sm:px-6 dark:border-neutral-800/70 dark:bg-[#0f1115]">
      <div className="mx-auto w-full max-w-3xl">
        {/* AI Modes & Web Search Toolbar */}
        <div className="mb-2 flex items-center justify-between gap-2 overflow-x-auto pb-0.5">
          <div
            className="flex items-center gap-1 rounded-lg bg-neutral-100 p-0.5 dark:bg-[#161920]"
            role="group"
            aria-label="Assistant mode"
          >
            {AI_MODES.map((mode) => {
              const active = aiMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => onChangeMode(mode.id)}
                  title={mode.description}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-teal-600 ${
                    active
                      ? 'bg-white text-neutral-900 shadow-xs dark:bg-neutral-800 dark:text-white'
                      : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-200'
                  }`}
                >
                  {mode.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onToggleWebSearch}
            aria-pressed={useWebSearch}
            title="Ground answers with live Google Search sources"
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-teal-600 ${
              useWebSearch
                ? 'border-teal-600/40 bg-teal-50 text-teal-700 dark:border-teal-500/40 dark:bg-teal-950/40 dark:text-teal-300'
                : 'border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900 dark:border-neutral-800 dark:bg-[#161920] dark:text-neutral-400 dark:hover:text-neutral-200'
            }`}
          >
            <Globe className="h-3.5 w-3.5" />
            <span>Web search</span>
          </button>
        </div>

        {/* Main Input Container */}
        <div className="rounded-2xl border border-neutral-200 bg-neutral-50/70 px-3 py-2 transition-colors focus-within:border-teal-600 focus-within:bg-white dark:border-neutral-700/80 dark:bg-[#161920] dark:focus-within:border-teal-500 dark:focus-within:bg-[#161920]">
          {/* Attached Image Preview */}
          {pendingImage && (
            <div className="mb-2 flex items-center gap-2.5 border-b border-neutral-200/80 pb-2 dark:border-neutral-800">
              <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-neutral-200 bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900">
                <img
                  src={pendingImage.previewUrl}
                  alt={pendingImage.name || 'Attached image'}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-medium text-neutral-800 dark:text-neutral-200">
                  {pendingImage.name || 'Image attached'}
                </div>
                <div className="text-xs text-neutral-500 dark:text-neutral-400">
                  Ready for vision analysis
                </div>
              </div>
              <button
                type="button"
                onClick={() => onAttachImage(null)}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-neutral-500 transition-colors hover:bg-neutral-200/70 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-white"
                aria-label="Remove attached image"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <div className="flex items-end gap-1.5">
            {/* Hidden image file input */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={(e) => {
                void handleImageFiles(e.target.files);
                e.target.value = '';
              }}
            />

            {/* Attach Image button */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isGenerating}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-neutral-500 transition-colors hover:bg-neutral-200/60 hover:text-neutral-900 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-teal-600 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-white"
              aria-label="Attach image"
              title="Attach image for AI analysis"
            >
              <ImagePlus className="h-4 w-4" />
            </button>

            {/* Voice Dictation button */}
            {speechSupported && (
              <button
                type="button"
                onClick={toggleDictation}
                disabled={isGenerating}
                className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-teal-600 ${
                  isListening
                    ? 'bg-red-50 text-red-600 hover:bg-red-100 dark:bg-red-950/50 dark:text-red-400'
                    : 'text-neutral-500 hover:bg-neutral-200/60 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-white'
                }`}
                aria-label={isListening ? 'Stop voice input' : 'Voice input'}
                title={isListening ? 'Stop voice input' : 'Speak your message'}
              >
                {isListening ? (
                  <MicOff className="h-4 w-4" />
                ) : (
                  <Mic className="h-4 w-4" />
                )}
              </button>
            )}

            <textarea
              ref={textareaRef}
              value={value}
              onChange={(e) => onChange(e.target.value)}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              placeholder={
                isListening
                  ? 'Listening...'
                  : pendingImage
                    ? 'Ask a question about this image...'
                    : `Message ${assistantName}...`
              }
              rows={1}
              aria-label="Message input"
              className="max-h-[180px] min-h-[26px] flex-1 resize-none bg-transparent px-1 py-1.5 text-[15px] leading-relaxed text-neutral-900 placeholder:text-neutral-400 focus:outline-none dark:text-neutral-100 dark:placeholder:text-neutral-500"
            />

            {isGenerating ? (
              <button
                type="button"
                onClick={onStop}
                className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-neutral-900 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-neutral-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-300"
                aria-label="Stop generating"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                <span className="whitespace-nowrap">Stop generating</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSendClick}
                disabled={!canSend}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white transition-colors hover:bg-teal-700 disabled:cursor-not-allowed disabled:bg-neutral-200 disabled:text-neutral-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 dark:bg-teal-500 dark:text-neutral-950 dark:hover:bg-teal-400 dark:disabled:bg-neutral-800 dark:disabled:text-neutral-600"
                aria-label="Send message"
                title="Send message"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {attachError ? (
          <div className="mt-1.5 flex items-center justify-center gap-2 text-xs text-red-600 dark:text-red-400">
            <span>{attachError}</span>
            <button
              type="button"
              onClick={() => setAttachError(null)}
              className="underline"
            >
              Dismiss
            </button>
          </div>
        ) : (
          <p className="mt-2 text-center text-xs text-neutral-400 dark:text-neutral-500">
            Enter to send · Shift + Enter for new line · Paste or attach images
          </p>
        )}
      </div>
    </div>
  );
}
