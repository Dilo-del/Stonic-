import type { AiMode, AssistantSettings, PromptStarter } from './types';

export const STORAGE_KEYS = {
  CONVERSATIONS: 'my_ai_assistant_conversations_v1',
  ACTIVE_ID: 'my_ai_assistant_active_id_v1',
  SETTINGS: 'my_ai_assistant_settings_v1',
  THEME: 'my_ai_assistant_theme',
} as const;

export const DEFAULT_SETTINGS: AssistantSettings = {
  assistantName: 'Stonic',
  systemInstruction:
    'Be clear, helpful, and friendly. Give structured answers with practical examples when useful.',
};

export const AI_MODES: Array<{
  id: AiMode;
  label: string;
  description: string;
}> = [
  {
    id: 'general',
    label: 'General',
    description: 'Balanced assistant for everyday questions and tasks',
  },
  {
    id: 'writer',
    label: 'Writer',
    description: 'Stories, articles, emails, and polished scripts',
  },
  {
    id: 'tutor',
    label: 'Tutor',
    description: 'Clear, beginner-friendly step-by-step explanations',
  },
  {
    id: 'translator',
    label: 'Translator',
    description: 'Accurate translations with tone and pronunciation notes',
  },
  {
    id: 'coder',
    label: 'Coder',
    description: 'Clean code examples, debugging, and walkthroughs',
  },
];

export const QUICK_REFINE_ACTIONS: Array<{
  label: string;
  prompt: string;
}> = [
  {
    label: 'Make shorter',
    prompt: 'Please rewrite your previous answer to be much shorter and more concise.',
  },
  {
    label: 'Explain simpler',
    prompt: 'Please explain your previous answer in simpler everyday language for a complete beginner.',
  },
  {
    label: 'More detail',
    prompt: 'Please expand on your previous answer with more detail and practical examples.',
  },
];

export const EXAMPLE_PROMPTS: PromptStarter[] = [
  {
    id: 'story-email',
    category: 'Writing & Emails',
    title: 'Draft a welcoming onboarding email',
    prompt:
      'Write a warm, professional welcome email for a new remote team member joining our design team on Monday.',
    mode: 'writer',
  },
  {
    id: 'education',
    category: 'Learn a Topic',
    title: 'Explain how photosynthesis works',
    prompt:
      'Explain how photosynthesis works in simple terms using an everyday analogy, suitable for a beginner.',
    mode: 'tutor',
  },
  {
    id: 'translate',
    category: 'Translation',
    title: 'Translate a phrase into three languages',
    prompt:
      'Translate "Good morning, how can I help you today?" into Spanish, French, and Japanese, including pronunciation tips.',
    mode: 'translator',
  },
  {
    id: 'coding',
    category: 'Programming',
    title: 'Write a clean Python palindrome checker',
    prompt:
      'Write a clean Python function to check if a word or phrase is a palindrome, ignoring spaces and punctuation, and explain how it works.',
    mode: 'coder',
  },
];

export const INSTRUCTION_PRESETS: Array<{ label: string; instruction: string }> = [
  {
    label: 'Balanced & Helpful',
    instruction:
      'Be clear, helpful, and friendly. Give structured answers with practical examples when useful.',
  },
  {
    label: 'Patient Tutor',
    instruction:
      'Explain concepts step by step using simple language, real-world analogies, and short check-in questions.',
  },
  {
    label: 'Concise Editor',
    instruction:
      'Keep responses direct, crisp, and easy to scan. Focus on clarity and remove unnecessary filler.',
  },
  {
    label: 'Creative Writer',
    instruction:
      'Use vivid imagery, strong pacing, and engaging storytelling when writing stories, scripts, and articles.',
  },
];
