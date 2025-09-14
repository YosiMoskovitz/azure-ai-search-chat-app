// API Types matching backend
export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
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

export interface ChatRequest {
  message: string;
  conversationId?: string;
  userId?: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  details?: string;
}

export interface HealthStatus {
  status: string;
  timestamp: string;
  services: {
    azureAISearch: boolean;
    openAI: boolean;
    cosmosDB: boolean;
    allServicesReady: boolean;
  };
}

class ApiClient {
  private baseUrl: string;

  constructor() {
    this.baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api';
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    const url = `${this.baseUrl}${endpoint}`;
    
    const defaultHeaders = {
      'Content-Type': 'application/json',
    };

    try {
      const response = await fetch(url, {
        ...options,
        headers: {
          ...defaultHeaders,
          ...options.headers,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || `HTTP ${response.status}: ${response.statusText}`);
      }

      return data;
    } catch (error) {
      console.error(`API request failed: ${endpoint}`, error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  }

  // Chat Methods
  async sendMessage(request: ChatRequest): Promise<ApiResponse<ChatResponse>> {
    return this.request<ChatResponse>('/chat', {
      method: 'POST',
      body: JSON.stringify(request),
    });
  }

  // Conversation Methods
  async getConversation(conversationId: string): Promise<ApiResponse<Conversation>> {
    return this.request<Conversation>(`/conversations/${conversationId}`);
  }

  async getUserConversations(
    userId: string,
    limit: number = 10
  ): Promise<ApiResponse<Conversation[]>> {
    const params = new URLSearchParams({ userId, limit: limit.toString() });
    return this.request<Conversation[]>(`/conversations?${params.toString()}`);
  }

  async createConversation(userId?: string): Promise<ApiResponse<Conversation>> {
    return this.request<Conversation>('/conversations', {
      method: 'POST',
      body: JSON.stringify({ userId }),
    });
  }

  async deleteConversation(conversationId: string): Promise<ApiResponse<void>> {
    return this.request<void>(`/conversations/${conversationId}`, {
      method: 'DELETE',
    });
  }

  async getConversationSummary(conversationId: string): Promise<ApiResponse<{ summary: string }>> {
    return this.request<{ summary: string }>(`/conversations/${conversationId}/summary`);
  }

  // Search Methods
  async searchKnowledgeBase(
    query: string,
    limit: number = 5
  ): Promise<ApiResponse<{ query: string; results: Citation[]; count: number }>> {
    return this.request('/search', {
      method: 'POST',
      body: JSON.stringify({ query, limit }),
    });
  }

  // Health & Info Methods
  async getHealth(): Promise<ApiResponse<HealthStatus>> {
    return this.request<HealthStatus>('/health');
  }

  async getInfo(): Promise<ApiResponse<{
    name: string;
    version: string;
    description: string;
    timestamp: string;
    features: string[];
  }>> {
    return this.request('/info');
  }

  // Admin Methods
  async cleanupConversations(): Promise<ApiResponse<{ cleanedCount: number }>> {
    return this.request<{ cleanedCount: number }>('/admin/cleanup', {
      method: 'POST',
    });
  }
}

export const apiClient = new ApiClient();

// Hook for React Query integration
export const useApiClient = () => {
  return apiClient;
};
