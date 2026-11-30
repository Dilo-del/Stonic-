import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Eraser,
  Menu,
  Moon,
  PanelLeftOpen,
  Plus,
  Settings,
  Sun,
} from 'lucide-react';
import { ChatInput } from './components/ChatInput';
import { MessageList } from './components/MessageList';
import { SettingsModal } from './components/SettingsModal';
import { Sidebar } from './components/Sidebar';
import { WelcomeScreen } from './components/WelcomeScreen';
import type {
  AiMode,
  AssistantSettings,
  ChatMessage,
  Conversation,
  GroundingSource,
  ImageAttachment,
  ThemeMode,
} from './types';
import {
  loadActiveConversationId,
  loadConversations,
  loadSettings,
  loadTheme,
  saveActiveConversationId,
  saveConversations,
  saveSettings,
  saveTheme,
} from './utils/storage';

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function buildConversationTitle(text: string, hasImage: boolean): string {
  const singleLine = text.replace(/\s+/g, ' ').trim();
  if (!singleLine) return hasImage ? 'Image analysis' : 'New conversation';
  return singleLine.length > 44
    ? `${singleLine.slice(0, 44).trimEnd()}…`
    : singleLine;
}

export function App() {
  const [conversations, setConversations] = useState<Conversation[]>(() =>
    loadConversations()
  );
  const [activeId, setActiveId] = useState<string | null>(() => {
    const savedId = loadActiveConversationId();
    const list = loadConversations();
    if (savedId && list.some((c) => c.id === savedId)) {
      return savedId;
    }
    return list[0]?.id ?? null;
  });
  const [settings, setSettings] = useState<AssistantSettings>(() =>
    loadSettings()
  );
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [input, setInput] = useState('');
  const [aiMode, setAiMode] = useState<AiMode>('general');
  const [useWebSearch, setUseWebSearch] = useState(false);
  const [pendingImage, setPendingImage] = useState<ImageAttachment | null>(
    null
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [sidebarOpenDesktop, setSidebarOpenDesktop] = useState(true);
  const [sidebarOpenMobile, setSidebarOpenMobile] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeId) ?? null,
    [conversations, activeId]
  );

  // Sync theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveTheme(theme);
  }, [theme]);

  // Persist conversations
  useEffect(() => {
    saveConversations(conversations);
  }, [conversations]);

  // Persist active conversation ID
  useEffect(() => {
    saveActiveConversationId(activeId);
  }, [activeId]);

  // Persist settings
  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  // Cleanup active request on unmount
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const stopGenerating = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsGenerating(false);
  }, []);

  const updateConversationMessages = useCallback(
    (
      conversationId: string,
      updater: (prev: ChatMessage[]) => ChatMessage[],
      newTitle?: string
    ) => {
      setConversations((prev) =>
        prev.map((conv) => {
          if (conv.id !== conversationId) return conv;
          return {
            ...conv,
            title: newTitle ?? conv.title,
            messages: updater(conv.messages),
            updatedAt: Date.now(),
          };
        })
      );
    },
    []
  );

  const streamAssistantReply = useCallback(
    async (
      conversationId: string,
      contextMessages: ChatMessage[],
      modeOverride?: AiMode
    ) => {
      const assistantMessageId = createId();
      const placeholder: ChatMessage = {
        id: assistantMessageId,
        role: 'assistant',
        content: '',
        createdAt: Date.now(),
      };

      updateConversationMessages(conversationId, (msgs) => [
        ...msgs,
        placeholder,
      ]);

      const controller = new AbortController();
      abortControllerRef.current = controller;
      setIsGenerating(true);

      let accumulatedText = '';
      let receivedSources: GroundingSource[] | undefined;

      try {
        const payloadMessages = contextMessages
          .filter((m) => !m.isError && (m.content.trim().length > 0 || m.image))
          .map((m) => ({
            role: m.role,
            content: m.content,
            ...(m.image
              ? {
                  image: {
                    mimeType: m.image.mimeType,
                    data: m.image.data,
                  },
                }
              : {}),
          }));

        const response = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: payloadMessages,
            systemInstruction: settings.systemInstruction,
            assistantName: settings.assistantName,
            mode: modeOverride ?? aiMode,
            useWebSearch,
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          let errorMessage =
            'Unable to connect to the AI assistant right now. Please try again.';
          try {
            const errJson = (await response.json()) as { error?: string };
            if (errJson.error) errorMessage = errJson.error;
          } catch {
            // Keep default friendly message
          }
          throw new Error(errorMessage);
        }

        if (!response.body) {
          throw new Error(
            'The AI service returned an empty response. Please try again.'
          );
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        const processLine = (line: string) => {
          if (!line.startsWith('data:')) return;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr) return;

          let parsed: {
            text?: string;
            error?: string;
            sources?: GroundingSource[];
            done?: boolean;
          };
          try {
            parsed = JSON.parse(jsonStr) as {
              text?: string;
              error?: string;
              sources?: GroundingSource[];
              done?: boolean;
            };
          } catch {
            return;
          }

          if (parsed.error) {
            throw new Error(parsed.error);
          }

          if (Array.isArray(parsed.sources) && parsed.sources.length > 0) {
            receivedSources = parsed.sources;
            const sourcesSnapshot = receivedSources;
            updateConversationMessages(conversationId, (msgs) =>
              msgs.map((m) =>
                m.id === assistantMessageId
                  ? { ...m, sources: sourcesSnapshot }
                  : m
              )
            );
          }

          if (typeof parsed.text === 'string' && parsed.text.length > 0) {
            accumulatedText += parsed.text;
            const snapshot = accumulatedText;
            updateConversationMessages(conversationId, (msgs) =>
              msgs.map((m) =>
                m.id === assistantMessageId ? { ...m, content: snapshot } : m
              )
            );
          }
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() ?? '';

          for (const frame of frames) {
            for (const line of frame.split('\n')) {
              processLine(line);
            }
          }
        }

        if (buffer.trim()) {
          for (const line of buffer.split('\n')) {
            processLine(line);
          }
        }

        if (!accumulatedText.trim()) {
          throw new Error(
            'No response was generated. Please try rephrasing your question.'
          );
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          if (!accumulatedText.trim()) {
            updateConversationMessages(conversationId, (msgs) =>
              msgs.filter((m) => m.id !== assistantMessageId)
            );
          }
          return;
        }

        const friendlyMessage =
          err instanceof Error && err.message
            ? err.message
            : 'Sorry, something went wrong while talking to the assistant. Please try again.';

        updateConversationMessages(conversationId, (msgs) =>
          msgs.map((m) =>
            m.id === assistantMessageId
              ? {
                  ...m,
                  content: accumulatedText
                    ? `${accumulatedText}\n\n_${friendlyMessage}_`
                    : friendlyMessage,
                  isError: !accumulatedText,
                }
              : m
          )
        );
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
        setIsGenerating(false);
      }
    },
    [
      aiMode,
      settings.assistantName,
      settings.systemInstruction,
      updateConversationMessages,
      useWebSearch,
    ]
  );

  const sendMessage = useCallback(
    async (textOverride?: string, modeOverride?: AiMode) => {
      const trimmed = (textOverride ?? input).trim();
      const imageToSend = textOverride ? null : pendingImage;

      if ((!trimmed && !imageToSend) || isGenerating) return;

      if (modeOverride) {
        setAiMode(modeOverride);
      }
      if (!textOverride) {
        setInput('');
        setPendingImage(null);
      }

      const userMessage: ChatMessage = {
        id: createId(),
        role: 'user',
        content: trimmed || 'Please analyze this image.',
        createdAt: Date.now(),
        ...(imageToSend ? { image: imageToSend } : {}),
      };

      let targetConversationId = activeId;
      let contextMessages: ChatMessage[] = [];

      if (!targetConversationId || !activeConversation) {
        const newId = createId();
        const now = Date.now();
        const newConversation: Conversation = {
          id: newId,
          title: buildConversationTitle(trimmed, Boolean(imageToSend)),
          messages: [userMessage],
          createdAt: now,
          updatedAt: now,
        };
        setConversations((prev) => [newConversation, ...prev]);
        setActiveId(newId);
        targetConversationId = newId;
        contextMessages = [userMessage];
      } else {
        const shouldSetTitle = activeConversation.messages.length === 0;
        const nextTitle = shouldSetTitle
          ? buildConversationTitle(trimmed, Boolean(imageToSend))
          : activeConversation.title;
        contextMessages = [...activeConversation.messages, userMessage];

        setConversations((prev) => {
          const updated = prev.map((c) =>
            c.id === targetConversationId
              ? {
                  ...c,
                  title: nextTitle,
                  messages: [...c.messages, userMessage],
                  updatedAt: Date.now(),
                }
              : c
          );
          return updated.sort((a, b) => b.updatedAt - a.updatedAt);
        });
      }

      await streamAssistantReply(
        targetConversationId,
        contextMessages,
        modeOverride
      );
    },
    [
      activeConversation,
      activeId,
      input,
      isGenerating,
      pendingImage,
      streamAssistantReply,
    ]
  );

  const handleRetry = useCallback(() => {
    if (!activeConversation || isGenerating) return;
    const msgs = activeConversation.messages;
    const last = msgs[msgs.length - 1];
    if (!last || !last.isError) return;

    const cleanHistory = msgs.slice(0, -1);
    updateConversationMessages(activeConversation.id, () => cleanHistory);
    void streamAssistantReply(activeConversation.id, cleanHistory);
  }, [
    activeConversation,
    isGenerating,
    streamAssistantReply,
    updateConversationMessages,
  ]);

  const handleRegenerate = useCallback(() => {
    if (!activeConversation || isGenerating) return;
    const msgs = activeConversation.messages;
    const last = msgs[msgs.length - 1];
    if (!last || last.role !== 'assistant') return;

    const cleanHistory = msgs.slice(0, -1);
    if (cleanHistory.length === 0) return;

    updateConversationMessages(activeConversation.id, () => cleanHistory);
    void streamAssistantReply(activeConversation.id, cleanHistory);
  }, [
    activeConversation,
    isGenerating,
    streamAssistantReply,
    updateConversationMessages,
  ]);

  const handleNewChat = useCallback(() => {
    stopGenerating();
    setActiveId(null);
    setPendingImage(null);
    setSidebarOpenMobile(false);
  }, [stopGenerating]);

  const handleSelectConversation = useCallback(
    (id: string) => {
      if (id !== activeId) {
        stopGenerating();
        setActiveId(id);
        setPendingImage(null);
      }
      setSidebarOpenMobile(false);
    },
    [activeId, stopGenerating]
  );

  const handleDeleteConversation = useCallback(
    (id: string) => {
      if (id === activeId) {
        stopGenerating();
      }
      setConversations((prev) => {
        const remaining = prev.filter((c) => c.id !== id);
        if (id === activeId) {
          setActiveId(remaining[0]?.id ?? null);
        }
        return remaining;
      });
    },
    [activeId, stopGenerating]
  );

  const handleClearConversation = useCallback(() => {
    if (!activeConversation || isGenerating) return;
    updateConversationMessages(
      activeConversation.id,
      () => [],
      'New conversation'
    );
  }, [activeConversation, isGenerating, updateConversationMessages]);

  const handleClearAllConversations = useCallback(() => {
    stopGenerating();
    setConversations([]);
    setActiveId(null);
  }, [stopGenerating]);

  const activeMessages = activeConversation?.messages ?? [];
  const hasActiveMessages = activeMessages.length > 0;

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-white text-neutral-900 dark:bg-[#0f1115] dark:text-neutral-100">
      <Sidebar
        conversations={conversations}
        activeId={activeId}
        assistantName={settings.assistantName}
        theme={theme}
        isOpenDesktop={sidebarOpenDesktop}
        isOpenMobile={sidebarOpenMobile}
        hasActiveMessages={hasActiveMessages}
        isGenerating={isGenerating}
        onSelectConversation={handleSelectConversation}
        onNewChat={handleNewChat}
        onDeleteConversation={handleDeleteConversation}
        onClearConversation={handleClearConversation}
        onToggleTheme={() =>
          setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
        }
        onOpenSettings={() => {
          setSidebarOpenMobile(false);
          setSettingsOpen(true);
        }}
        onCloseMobile={() => setSidebarOpenMobile(false)}
        onToggleDesktop={() => setSidebarOpenDesktop(false)}
      />

      {/* Main Chat Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean Minimal Top Bar */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-neutral-200/80 px-3 sm:px-5 dark:border-neutral-800/80">
          <div className="flex min-w-0 items-center gap-2">
            {/* Mobile drawer button */}
            <button
              type="button"
              onClick={() => setSidebarOpenMobile(true)}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-teal-600 lg:hidden dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white"
              aria-label="Open sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Desktop expand sidebar button when collapsed */}
            {!sidebarOpenDesktop && (
              <button
                type="button"
                onClick={() => setSidebarOpenDesktop(true)}
                className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-teal-600 lg:inline-flex dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white"
                aria-label="Expand sidebar"
                title="Expand sidebar"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
            )}

            <span className="truncate text-sm font-semibold text-neutral-900 dark:text-white">
              {hasActiveMessages && activeConversation
                ? activeConversation.title
                : settings.assistantName}
            </span>
          </div>

          {/* Quick Header Actions */}
          <div className="flex shrink-0 items-center gap-1.5">
            {(!sidebarOpenDesktop || hasActiveMessages) && (
              <button
                type="button"
                onClick={handleNewChat}
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-teal-600 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white ${
                  sidebarOpenDesktop ? 'lg:hidden' : ''
                }`}
                aria-label="New chat"
                title="New chat"
              >
                <Plus className="h-4 w-4" />
                <span className="hidden sm:inline whitespace-nowrap">New chat</span>
              </button>
            )}

            {hasActiveMessages && (
              <button
                type="button"
                onClick={handleClearConversation}
                disabled={isGenerating}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-900 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-teal-600 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white"
                aria-label="Clear conversation"
                title="Clear conversation"
              >
                <Eraser className="h-4 w-4" />
                <span className="hidden sm:inline whitespace-nowrap">Clear</span>
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
              }
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-teal-600 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white"
              aria-label={
                theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
              }
              title={
                theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
              }
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-teal-600 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white"
              aria-label="Open assistant settings"
              title="Assistant settings"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Central Chat Area */}
        <main className="flex min-h-0 flex-1 flex-col">
          {hasActiveMessages ? (
            <MessageList
              messages={activeMessages}
              assistantName={settings.assistantName}
              isGenerating={isGenerating}
              onRetry={handleRetry}
              onRegenerate={handleRegenerate}
              onRefine={(prompt) => void sendMessage(prompt)}
            />
          ) : (
            <div className="flex flex-1 flex-col overflow-y-auto">
              <WelcomeScreen
                assistantName={settings.assistantName}
                onSelectPrompt={(prompt, mode) => void sendMessage(prompt, mode)}
              />
            </div>
          )}

          {/* Bottom Message Input */}
          <ChatInput
            value={input}
            isGenerating={isGenerating}
            assistantName={settings.assistantName}
            aiMode={aiMode}
            useWebSearch={useWebSearch}
            pendingImage={pendingImage}
            onChange={setInput}
            onChangeMode={setAiMode}
            onToggleWebSearch={() => setUseWebSearch((prev) => !prev)}
            onAttachImage={setPendingImage}
            onSend={() => void sendMessage()}
            onStop={stopGenerating}
          />
        </main>
      </div>

      <SettingsModal
        isOpen={settingsOpen}
        settings={settings}
        theme={theme}
        conversationCount={conversations.length}
        onClose={() => setSettingsOpen(false)}
        onSaveSettings={setSettings}
        onChangeTheme={setTheme}
        onClearAllConversations={handleClearAllConversations}
      />
    </div>
  );
}

export default App;
