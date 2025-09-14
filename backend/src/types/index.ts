export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string; // ISO
}

export interface Citation {
  id: string;
  score?: number;
  source?: string;
  title?: string;
  url?: string;
  chunk?: string;
}

export interface ChatResponse {
  answer: string;
  citations: Citation[];
  conversationId: string;
}

export interface ConversationTurn {
  user: ChatMessage;
  assistant?: ChatMessage;
  citations?: Citation[];
}

export interface Conversation {
  id: string;
  createdAt: string;
  updatedAt: string;
  turns: ConversationTurn[];
  metadata?: Record<string, unknown>;
}

