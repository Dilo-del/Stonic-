export type MessageRole = 'user' | 'assistant';

export type AiMode = 'general' | 'writer' | 'tutor' | 'translator' | 'coder';

export interface ImageAttachment {
  mimeType: string;
  data: string; // base64 without data: prefix
  previewUrl: string; // data URL for rendering
  name?: string;
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  createdAt: number;
  isError?: boolean;
  image?: ImageAttachment;
  sources?: GroundingSource[];
  mode?: AiMode;
}

export interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
}

export type ThemeMode = 'light' | 'dark';

export interface AssistantSettings {
  assistantName: string;
  systemInstruction: string;
}

export interface PromptStarter {
  id: string;
  category: string;
  title: string;
  prompt: string;
  mode?: AiMode;
}
