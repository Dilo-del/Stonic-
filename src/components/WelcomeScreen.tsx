import { ArrowUpRight } from 'lucide-react';
import { EXAMPLE_PROMPTS } from '../constants';
import type { AiMode, PromptStarter } from '../types';

interface WelcomeScreenProps {
  assistantName: string;
  onSelectPrompt: (prompt: string, mode?: AiMode) => void;
}

export function WelcomeScreen({
  assistantName,
  onSelectPrompt,
}: WelcomeScreenProps) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-4 py-8 sm:px-6">
      <div className="mb-8 text-center">
        <div
          className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-neutral-200 bg-neutral-50 text-teal-600 dark:border-neutral-800 dark:bg-neutral-900 dark:text-teal-400"
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-6 w-6"
          >
            <path d="M12 3a9 9 0 0 0-9 9c0 2.1.7 4 1.9 5.5L4 21l3.7-.9A9 9 0 1 0 12 3Z" />
            <circle cx="9.5" cy="12" r="1" fill="currentColor" stroke="none" />
            <circle cx="14.5" cy="12" r="1" fill="currentColor" stroke="none" />
          </svg>
        </div>
        <h1 className="mx-auto max-w-xl text-2xl font-semibold tracking-tight text-neutral-900 text-balance sm:text-3xl dark:text-white">
          How can {assistantName} help you today?
        </h1>
        <p className="mx-auto mt-2.5 max-w-lg text-sm leading-relaxed text-neutral-500 sm:text-[15px] dark:text-neutral-400">
          Ask a question, upload an image, search the web, draft writing, translate languages, or explore code.
        </p>
      </div>

      <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
        {EXAMPLE_PROMPTS.map((starter: PromptStarter) => (
          <button
            key={starter.id}
            type="button"
            onClick={() => onSelectPrompt(starter.prompt, starter.mode)}
            className="group flex flex-col justify-between rounded-xl border border-neutral-200 bg-white p-4 text-left transition-colors hover:border-neutral-300 hover:bg-neutral-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 dark:border-neutral-800 dark:bg-[#15181e] dark:hover:border-neutral-700 dark:hover:bg-[#1a1e26]"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                  {starter.category}
                </span>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-neutral-400 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-teal-600 dark:group-hover:text-teal-400" />
              </div>
              <div className="mt-1.5 text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                {starter.title}
              </div>
            </div>
            <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
              {starter.prompt}
            </p>
          </button>
        ))}
      </div>
    </div>
  );
}
