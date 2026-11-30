import {
  Eraser,
  MessageSquare,
  Moon,
  PanelLeftClose,
  Plus,
  Settings,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import type { Conversation, ThemeMode } from '../types';

interface SidebarProps {
  conversations: Conversation[];
  activeId: string | null;
  assistantName: string;
  theme: ThemeMode;
  isOpenDesktop: boolean;
  isOpenMobile: boolean;
  hasActiveMessages: boolean;
  isGenerating: boolean;
  onSelectConversation: (id: string) => void;
  onNewChat: () => void;
  onDeleteConversation: (id: string) => void;
  onClearConversation: () => void;
  onToggleTheme: () => void;
  onOpenSettings: () => void;
  onCloseMobile: () => void;
  onToggleDesktop: () => void;
}

function getGroupLabel(timestamp: number): string {
  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  ).getTime();
  const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;
  const sevenDaysAgo = startOfToday - 7 * 24 * 60 * 60 * 1000;

  if (timestamp >= startOfToday) return 'Today';
  if (timestamp >= startOfYesterday) return 'Yesterday';
  if (timestamp >= sevenDaysAgo) return 'Previous 7 days';
  return 'Earlier';
}

function groupConversations(
  conversations: Conversation[]
): Array<{ label: string; items: Conversation[] }> {
  const order = ['Today', 'Yesterday', 'Previous 7 days', 'Earlier'];
  const buckets = new Map<string, Conversation[]>();

  for (const conv of conversations) {
    const label = getGroupLabel(conv.updatedAt);
    const list = buckets.get(label) ?? [];
    list.push(conv);
    buckets.set(label, list);
  }

  return order
    .filter((label) => (buckets.get(label)?.length ?? 0) > 0)
    .map((label) => ({
      label,
      items: buckets.get(label)!,
    }));
}

export function Sidebar({
  conversations,
  activeId,
  assistantName,
  theme,
  isOpenDesktop,
  isOpenMobile,
  hasActiveMessages,
  isGenerating,
  onSelectConversation,
  onNewChat,
  onDeleteConversation,
  onClearConversation,
  onToggleTheme,
  onOpenSettings,
  onCloseMobile,
  onToggleDesktop,
}: SidebarProps) {
  const groups = groupConversations(conversations);

  const sidebarContent = (
    <div className="flex h-full w-[272px] flex-col border-r border-neutral-200 bg-neutral-50/95 text-neutral-900 dark:border-neutral-800 dark:bg-[#14161b] dark:text-neutral-100">
      {/* Top Sidebar Header */}
      <div className="flex items-center justify-between gap-2 px-3.5 pt-3.5 pb-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <div
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-600 text-white dark:bg-teal-500 dark:text-neutral-950"
            aria-hidden="true"
          >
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
              <circle cx="9.5" cy="12" r="1" fill="currentColor" stroke="none" />
              <circle cx="14.5" cy="12" r="1" fill="currentColor" stroke="none" />
            </svg>
          </div>
          <span className="truncate font-semibold tracking-tight text-sm text-neutral-900 dark:text-white">
            {assistantName}
          </span>
        </div>

        {/* Desktop collapse button */}
        <button
          type="button"
          onClick={onToggleDesktop}
          className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-neutral-200/70 hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 lg:inline-flex dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-white"
          aria-label="Collapse sidebar"
          title="Collapse sidebar"
        >
          <PanelLeftClose className="h-4 w-4" />
        </button>

        {/* Mobile close button */}
        <button
          type="button"
          onClick={onCloseMobile}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-neutral-200/70 hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 lg:hidden dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-white"
          aria-label="Close sidebar"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* New Chat Button */}
      <div className="px-3 py-2">
        <button
          type="button"
          onClick={onNewChat}
          className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl border border-neutral-200 bg-white px-3.5 py-2 text-sm font-medium text-neutral-800 transition-colors hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 dark:border-neutral-700/80 dark:bg-neutral-900 dark:text-neutral-100 dark:hover:bg-neutral-800"
        >
          <Plus className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
          <span className="whitespace-nowrap">New chat</span>
        </button>
      </div>

      {/* Conversation History */}
      <nav
        aria-label="Conversation history"
        className="flex-1 overflow-y-auto px-2.5 py-2"
      >
        {conversations.length === 0 ? (
          <div className="px-2.5 py-6 text-center text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
            Your saved conversations will appear here.
          </div>
        ) : (
          <div className="space-y-4">
            {groups.map((group) => (
              <div key={group.label}>
                <div className="px-2.5 pb-1.5 text-xs font-medium text-neutral-500 dark:text-neutral-400">
                  {group.label}
                </div>
                <ul className="space-y-0.5">
                  {group.items.map((conv) => {
                    const isActive = conv.id === activeId;
                    return (
                      <li key={conv.id} className="group relative flex items-center">
                        <button
                          type="button"
                          onClick={() => onSelectConversation(conv.id)}
                          className={`flex min-h-[40px] w-full items-center gap-2.5 rounded-lg pr-9 pl-2.5 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
                            isActive
                              ? 'bg-neutral-200/80 font-medium text-neutral-900 dark:bg-neutral-800 dark:text-white'
                              : 'text-neutral-700 hover:bg-neutral-200/50 dark:text-neutral-300 dark:hover:bg-neutral-800/60'
                          }`}
                          title={conv.title}
                        >
                          <MessageSquare className="h-4 w-4 shrink-0 opacity-60" />
                          <span className="truncate">{conv.title}</span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteConversation(conv.id);
                          }}
                          className="absolute right-1.5 inline-flex h-7 w-7 items-center justify-center rounded-md text-neutral-400 opacity-100 transition-colors hover:bg-neutral-300/60 hover:text-red-600 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-teal-600 lg:opacity-0 lg:group-hover:opacity-100 dark:hover:bg-neutral-700 dark:hover:text-red-400"
                          aria-label={`Delete conversation ${conv.title}`}
                          title="Delete conversation"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </nav>

      {/* Sidebar Bottom Controls */}
      <div className="space-y-1 border-t border-neutral-200 p-2.5 dark:border-neutral-800">
        {hasActiveMessages && (
          <button
            type="button"
            onClick={onClearConversation}
            disabled={isGenerating}
            className="flex min-h-[40px] w-full items-center gap-2.5 rounded-lg px-2.5 text-sm text-neutral-700 transition-colors hover:bg-neutral-200/60 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 dark:text-neutral-300 dark:hover:bg-neutral-800"
          >
            <Eraser className="h-4 w-4 shrink-0 text-neutral-500 dark:text-neutral-400" />
            <span className="whitespace-nowrap">Clear conversation</span>
          </button>
        )}

        <button
          type="button"
          onClick={onToggleTheme}
          className="flex min-h-[40px] w-full items-center justify-between rounded-lg px-2.5 text-sm text-neutral-700 transition-colors hover:bg-neutral-200/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 dark:text-neutral-300 dark:hover:bg-neutral-800"
        >
          <span className="flex items-center gap-2.5 whitespace-nowrap">
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 shrink-0 text-neutral-400" />
            ) : (
              <Moon className="h-4 w-4 shrink-0 text-neutral-500" />
            )}
            <span>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          className="flex min-h-[40px] w-full items-center gap-2.5 rounded-lg px-2.5 text-sm text-neutral-700 transition-colors hover:bg-neutral-200/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 dark:text-neutral-300 dark:hover:bg-neutral-800"
        >
          <Settings className="h-4 w-4 shrink-0 text-neutral-500 dark:text-neutral-400" />
          <span className="whitespace-nowrap">Assistant settings</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent / collapsible sidebar */}
      <aside
        className={`hidden h-full shrink-0 overflow-hidden transition-[width] duration-200 ease-out lg:block ${
          isOpenDesktop ? 'w-[272px]' : 'w-0'
        }`}
        aria-hidden={!isOpenDesktop}
      >
        {isOpenDesktop && sidebarContent}
      </aside>

      {/* Mobile / Tablet slide-over drawer */}
      {isOpenMobile && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-[1px] transition-opacity"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-50 h-full max-w-[85vw] shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
