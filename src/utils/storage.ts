import { DEFAULT_SETTINGS, STORAGE_KEYS } from '../constants';
import type { AssistantSettings, Conversation, ThemeMode } from '../types';

export function loadConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CONVERSATIONS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is Conversation =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.title === 'string' &&
        Array.isArray(item.messages)
    );
  } catch {
    return [];
  }
}

export function saveConversations(conversations: Conversation[]): void {
  try {
    localStorage.setItem(
      STORAGE_KEYS.CONVERSATIONS,
      JSON.stringify(conversations)
    );
  } catch {
    // If localStorage quota is exceeded due to attached images, save text-only fallback
    try {
      const textOnly = conversations.map((conv) => ({
        ...conv,
        messages: conv.messages.map((m) =>
          m.image ? { ...m, image: undefined } : m
        ),
      }));
      localStorage.setItem(
        STORAGE_KEYS.CONVERSATIONS,
        JSON.stringify(textOnly)
      );
    } catch {
      // Ignore if storage is completely unavailable
    }
  }
}

export function loadActiveConversationId(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEYS.ACTIVE_ID);
  } catch {
    return null;
  }
}

export function saveActiveConversationId(id: string | null): void {
  try {
    if (id) {
      localStorage.setItem(STORAGE_KEYS.ACTIVE_ID, id);
    } else {
      localStorage.removeItem(STORAGE_KEYS.ACTIVE_ID);
    }
  } catch {
    // Ignore storage errors
  }
}

export function loadSettings(): AssistantSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AssistantSettings>;
    return {
      assistantName:
        typeof parsed.assistantName === 'string' &&
        parsed.assistantName.trim().length > 0 &&
        parsed.assistantName.trim() !== 'My AI Assistant'
          ? parsed.assistantName
          : DEFAULT_SETTINGS.assistantName,
      systemInstruction:
        typeof parsed.systemInstruction === 'string'
          ? parsed.systemInstruction
          : DEFAULT_SETTINGS.systemInstruction,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AssistantSettings): void {
  try {
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

export function loadTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.THEME);
    if (saved === 'light' || saved === 'dark') return saved;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-color-scheme: dark)').matches
    ) {
      return 'dark';
    }
  } catch {
    // Ignore
  }
  return 'light';
}

export function saveTheme(theme: ThemeMode): void {
  try {
    localStorage.setItem(STORAGE_KEYS.THEME, theme);
  } catch {
    // Ignore
  }
}
