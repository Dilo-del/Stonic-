import { useEffect, useState } from 'react';
import { Moon, Sun, Trash2, X } from 'lucide-react';
import { DEFAULT_SETTINGS, INSTRUCTION_PRESETS } from '../constants';
import type { AssistantSettings, ThemeMode } from '../types';

interface SettingsModalProps {
  isOpen: boolean;
  settings: AssistantSettings;
  theme: ThemeMode;
  conversationCount: number;
  onClose: () => void;
  onSaveSettings: (next: AssistantSettings) => void;
  onChangeTheme: (theme: ThemeMode) => void;
  onClearAllConversations: () => void;
}

export function SettingsModal({
  isOpen,
  settings,
  theme,
  conversationCount,
  onClose,
  onSaveSettings,
  onChangeTheme,
  onClearAllConversations,
}: SettingsModalProps) {
  const [name, setName] = useState(settings.assistantName);
  const [instruction, setInstruction] = useState(settings.systemInstruction);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setName(settings.assistantName);
      setInstruction(settings.systemInstruction);
      setConfirmClearAll(false);
    }
  }, [isOpen, settings]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings({
      assistantName: name.trim() || DEFAULT_SETTINGS.assistantName,
      systemInstruction: instruction.trim(),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-xl dark:border-neutral-800 dark:bg-[#161920]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4 dark:border-neutral-800">
          <h2
            id="settings-title"
            className="text-lg font-semibold text-neutral-900 dark:text-white"
          >
            Assistant settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-teal-600 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-white"
            aria-label="Close settings"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-5 p-5">
          {/* Assistant Name */}
          <div>
            <label
              htmlFor="assistant-name"
              className="block text-sm font-medium text-neutral-800 dark:text-neutral-200"
            >
              Assistant name
            </label>
            <input
              id="assistant-name"
              type="text"
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={DEFAULT_SETTINGS.assistantName}
              className="mt-1.5 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 dark:focus:border-teal-500"
            />
          </div>

          {/* Custom Instructions */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="assistant-instructions"
                className="block text-sm font-medium text-neutral-800 dark:text-neutral-200"
              >
                Custom instructions
              </label>
              <button
                type="button"
                onClick={() => setInstruction(DEFAULT_SETTINGS.systemInstruction)}
                className="text-xs font-medium text-teal-600 hover:underline dark:text-teal-400"
              >
                Reset default
              </button>
            </div>
            <textarea
              id="assistant-instructions"
              rows={4}
              maxLength={2000}
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              placeholder="Tell the assistant how you'd like it to respond..."
              className="mt-1.5 w-full resize-y rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-sm leading-relaxed text-neutral-900 placeholder:text-neutral-400 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 dark:focus:border-teal-500"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {INSTRUCTION_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setInstruction(preset.instruction)}
                  className="rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-1 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-800/70 dark:text-neutral-300 dark:hover:bg-neutral-800"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Theme Preference */}
          <div className="flex items-center justify-between gap-4 border-t border-neutral-100 pt-4 dark:border-neutral-800">
            <div>
              <div className="text-sm font-medium text-neutral-800 dark:text-neutral-200">
                Appearance
              </div>
              <div className="text-xs text-neutral-500 dark:text-neutral-400">
                Choose light or dark theme
              </div>
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-neutral-100 p-1 dark:bg-neutral-900">
              <button
                type="button"
                onClick={() => onChangeTheme('light')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  theme === 'light'
                    ? 'bg-white text-neutral-900 shadow-xs'
                    : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-200'
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
                <span>Light</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeTheme('dark')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  theme === 'dark'
                    ? 'bg-neutral-800 text-white shadow-xs'
                    : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-200'
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
                <span>Dark</span>
              </button>
            </div>
          </div>

          {/* Clear All Conversations */}
          {conversationCount > 0 && (
            <div className="flex items-center justify-between gap-4 border-t border-neutral-100 pt-4 dark:border-neutral-800">
              <div>
                <div className="text-sm font-medium text-neutral-800 dark:text-neutral-200">
                  Saved history
                </div>
                <div className="text-xs text-neutral-500 tabular-nums dark:text-neutral-400">
                  {conversationCount}{' '}
                  {conversationCount === 1 ? 'conversation' : 'conversations'} stored locally
                </div>
              </div>
              {confirmClearAll ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClearAllConversations();
                      setConfirmClearAll(false);
                    }}
                    className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-red-700"
                  >
                    Confirm delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearAll(false)}
                    className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/40"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete all</span>
                </button>
              )}
            </div>
          )}

          {/* Footer Buttons */}
          <div className="flex items-center justify-end gap-2.5 border-t border-neutral-100 pt-4 dark:border-neutral-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-sm font-medium text-neutral-600 transition-colors hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-teal-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-teal-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 dark:bg-teal-500 dark:text-neutral-950 dark:hover:bg-teal-400"
            >
              Save changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
