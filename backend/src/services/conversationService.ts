import { v4 as uuidv4 } from 'uuid';
import { azureAISearchService } from './azureAISearchService';
import { openAIService } from './openAIService';
import { cosmosDbService } from './cosmosDbService';
import { ChatMessage, ChatResponse, Citation, Conversation } from '@/types';
import { config } from '@/config';

export interface ChatRequest {
  message: string;
  conversationId?: string;
  userId?: string;
}

export class ConversationService {
  /**
   * Processes a chat message through the complete pipeline:
   * 1. Search Azure AI Search for relevant information
   * 2. Generate response using OpenAI with search context
   * 3. Store conversation in Cosmos DB
   * 
   * @param request Chat request containing message and optional conversation context
   * @returns Chat response with answer, citations, and conversation ID
   */
  async processMessage(request: ChatRequest): Promise<ChatResponse> {
    try {
      // Step 1: Get or create conversation
      let conversation: Conversation;
      let conversationHistory: ChatMessage[] = [];

      if (request.conversationId) {
        const existingConversation = await cosmosDbService.getConversation(request.conversationId);
        if (existingConversation) {
          conversation = existingConversation;
          conversationHistory = cosmosDbService.extractChatHistory(conversation);
        } else {
          // Conversation ID provided but doesn't exist - create new one
          conversation = await cosmosDbService.createConversation(request.userId);
        }
      } else {
        // No conversation ID - start new conversation
        conversation = await cosmosDbService.createConversation(request.userId);
      }

      console.log(`Using conversation ID: ${conversation.id}`);
      console.log(`Conversation has ${conversation.turns.length} existing turns`);

      // Step 2: Create user message
      const userMessage: ChatMessage = {
        id: uuidv4(),
        role: 'user',
        content: request.message.trim(),
        timestamp: new Date().toISOString(),
      };

      // Step 3: Search Azure AI Search for relevant information
      console.log('Searching Azure AI Search for:', request.message);
      const searchResults = await azureAISearchService.hybridSearch(request.message, 5);

      // Step 4: Generate response using OpenAI
      console.log(`Found ${searchResults.length} search results, generating response...`);
      const assistantResponse = await openAIService.generateResponse(
        request.message,
        searchResults,
        conversationHistory
      );

      // Step 5: Validate response is grounded in search results
      const isGrounded = await openAIService.validateResponseGrounding(assistantResponse, searchResults);
      if (!isGrounded) {
        console.warn('Generated response may not be properly grounded in search results');
      }

      // Step 6: Create assistant message
      const assistantMessage: ChatMessage = {
        id: uuidv4(),
        role: 'assistant',
        content: assistantResponse,
        timestamp: new Date().toISOString(),
      };

      // Step 7: Save conversation turn to Cosmos DB
      // Use the conversation object directly instead of retrieving it again
      // This avoids the consistency issue since we already have the conversation data
      console.log('Adding turn to existing conversation object:', conversation.id);
      
      // Add the turn to our in-memory conversation object
      const newTurn = {
        user: userMessage,
        assistant: assistantMessage,
        citations: searchResults,
      };
      
      conversation.turns.push(newTurn);
      conversation.updatedAt = new Date().toISOString();
      
      // Limit conversation history to prevent infinite growth
      const maxTurns = config.app.maxConversationHistory;
      if (conversation.turns.length > maxTurns) {
        conversation.turns = conversation.turns.slice(-maxTurns);
      }
      
      // Save the updated conversation directly
      const updatedConversation = await cosmosDbService.updateConversationDirectly(conversation);
      console.log('Successfully updated conversation with new turn');
      
      conversation = updatedConversation;

      // Step 8: Return response
      return {
        answer: assistantResponse,
        citations: searchResults,
        conversationId: conversation.id,
      };

    } catch (error) {
      console.error('Error processing message:', error);
      
      // If we have search results but OpenAI failed, provide fallback response
      if (error instanceof Error && error.message.includes('Failed to generate response')) {
        try {
          const fallbackSearchResults = await azureAISearchService.hybridSearch(request.message, 3);
          if (fallbackSearchResults.length > 0) {
            const fallbackResponse = this.createFallbackResponse(fallbackSearchResults);
            return {
              answer: fallbackResponse,
              citations: fallbackSearchResults,
              conversationId: request.conversationId || uuidv4(),
            };
          }
        } catch (searchError) {
          console.error('Fallback search also failed:', searchError);
        }
      }

      throw new Error('Unable to process your message at this time. Please try again.');
    }
  }

  /**
   * Retrieves conversation history
   * @param conversationId Conversation identifier
   * @returns Conversation object or null if not found
   */
  async getConversation(conversationId: string): Promise<Conversation | null> {
    try {
      return await cosmosDbService.getConversation(conversationId);
    } catch (error) {
      console.error('Error retrieving conversation:', error);
      return null;
    }
  }

  /**
   * Retrieves conversations for a specific user
   * @param userId User identifier
   * @param limit Maximum number of conversations to return
   * @returns Array of user conversations
   */
  async getUserConversations(userId: string, limit: number = 10): Promise<Conversation[]> {
    try {
      return await cosmosDbService.getUserConversations(userId, limit);
    } catch (error) {
      console.error('Error retrieving user conversations:', error);
      return [];
    }
  }

  /**
   * Deletes a conversation
   * @param conversationId Conversation identifier
   * @returns Success boolean
   */
  async deleteConversation(conversationId: string): Promise<boolean> {
    try {
      return await cosmosDbService.deleteConversation(conversationId);
    } catch (error) {
      console.error('Error deleting conversation:', error);
      return false;
    }
  }

  /**
   * Creates a new conversation
   * @param userId Optional user identifier
   * @returns New conversation object
   */
  async createConversation(userId?: string): Promise<Conversation> {
    try {
      return await cosmosDbService.createConversation(userId);
    } catch (error) {
      console.error('Error creating conversation:', error);
      throw new Error('Unable to create new conversation');
    }
  }

  /**
   * Generates conversation summary
   * @param conversationId Conversation identifier
   * @returns Summary string
   */
  async generateConversationSummary(conversationId: string): Promise<string> {
    try {
      const conversation = await cosmosDbService.getConversation(conversationId);
      if (!conversation) {
        return '';
      }

      const chatHistory = cosmosDbService.extractChatHistory(conversation);
      return await openAIService.generateConversationSummary(chatHistory);
    } catch (error) {
      console.error('Error generating conversation summary:', error);
      return '';
    }
  }

  /**
   * Validates that all required services are available
   * @returns Object with service availability status
   */
  async validateServices(): Promise<{
    azureAISearch: boolean;
    openAI: boolean;
    cosmosDB: boolean;
    allServicesReady: boolean;
  }> {
    try {
      const [searchReady, openAIReady, cosmosReady] = await Promise.all([
        azureAISearchService.validateConnection(),
        openAIService.validateConnection(),
        cosmosDbService.validateConnection(),
      ]);

      return {
        azureAISearch: searchReady,
        openAI: openAIReady,
        cosmosDB: cosmosReady,
        allServicesReady: searchReady && openAIReady && cosmosReady,
      };
    } catch (error) {
      console.error('Error validating services:', error);
      return {
        azureAISearch: false,
        openAI: false,
        cosmosDB: false,
        allServicesReady: false,
      };
    }
  }

  /**
   * Performs a direct search without conversation context
   * @param query Search query
   * @param limit Maximum number of results
   * @returns Search results as citations
   */
  async searchKnowledgeBase(query: string, limit: number = 5): Promise<Citation[]> {
    try {
      return await azureAISearchService.hybridSearch(query, limit);
    } catch (error) {
      console.error('Error searching knowledge base:', error);
      return [];
    }
  }

  /**
   * Creates a fallback response when OpenAI is unavailable
   * @param searchResults Search results from Azure AI Search
   * @returns Formatted fallback response
   */
  private createFallbackResponse(searchResults: Citation[]): string {
    if (searchResults.length === 0) {
      return 'I don\'t have information about that topic in the current knowledge base. Please try rephrasing your question or contact support for assistance.';
    }

    let response = 'Based on the available information, here\'s what I found:\n\n';
    
    searchResults.slice(0, 3).forEach((result, index) => {
      response += `**Source ${index + 1}**`;
      if (result.title) {
        response += ` (${result.title})`;
      }
      response += ':\n';
      response += result.chunk || 'Content not available';
      response += '\n\n';
    });

    response += 'Please note: This is a direct excerpt from the knowledge base. For a more tailored response, please try again later.';
    
    return response;
  }

  /**
   * Cleans up old conversations
   * @returns Number of conversations cleaned up
   */
  async cleanupOldConversations(): Promise<number> {
    try {
      return await cosmosDbService.cleanupOldConversations();
    } catch (error) {
      console.error('Error cleaning up old conversations:', error);
      return 0;
    }
  }
}

export const conversationService = new ConversationService();
