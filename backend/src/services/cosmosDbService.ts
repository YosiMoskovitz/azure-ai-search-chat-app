import { CosmosClient, Database, Container, PartitionKey } from '@azure/cosmos';
import { config } from '@/config';
import { Conversation, ConversationTurn, ChatMessage, Citation } from '@/types';
import { v4 as uuidv4 } from 'uuid';

export class CosmosDbService {
  private client: CosmosClient;
  private database: Database | null = null;
  private container: Container | null = null;
  private initialized = false;

  constructor() {
    this.client = new CosmosClient({
      endpoint: config.cosmosDb.endpoint,
      key: config.cosmosDb.key,
      consistencyLevel: 'Session', // Ensures read-your-writes consistency
      connectionPolicy: {
        enableEndpointDiscovery: false // Disable for better consistency
      }
    });
  }

  /**
   * Initializes the database and container
   */
  async initialize(): Promise<void> {
    if (this.initialized) return;

    try {
      // Create database if it doesn't exist
      const { database } = await this.client.databases.createIfNotExists({
        id: config.cosmosDb.databaseName,
      });
      this.database = database;

      // Create container if it doesn't exist
      const { container } = await database.containers.createIfNotExists({
        id: config.cosmosDb.containerName,
        partitionKey: { paths: ['/id'] },
        defaultTtl: 60 * 60 * 24 * 30, // 30 days TTL
      });
      this.container = container;

      this.initialized = true;
      console.log('Cosmos DB initialized successfully');
    } catch (error) {
      console.error('Error initializing Cosmos DB:', error);
      throw new Error('Failed to initialize Cosmos DB');
    }
  }

  /**
   * Creates a new conversation
   * @param userId Optional user identifier
   * @returns New conversation object
   */
  async createConversation(userId?: string): Promise<Conversation> {
    await this.initialize();

    const conversation: Conversation = {
      id: uuidv4(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      turns: [],
      metadata: userId ? { userId } : {},
    };

    try {
      console.log('🚀 Creating conversation:', conversation.id);
      console.log('📝 Conversation object:', JSON.stringify(conversation, null, 2));
      
      const createResponse = await this.container!.items.create(conversation);
      console.log('✅ Conversation created successfully');
      console.log('📊 Create response status:', createResponse.statusCode);
      console.log('🆔 Created conversation ID:', createResponse.resource?.id);
      
      // Immediately verify with detailed logging
      console.log('🔍 Verifying conversation exists...');
      const verification = await this.getConversation(conversation.id);
      console.log('📋 Verification result:', verification ? '✅ Found' : '❌ Not found');
      
      if (!verification) {
        console.error('⚠️ Conversation not found immediately after creation - consistency issue detected');
        
        // Try with a slight delay
        console.log('⏳ Waiting 1 second and retrying verification...');
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        const retryVerification = await this.getConversation(conversation.id);
        console.log('🔄 Retry verification result:', retryVerification ? '✅ Found' : '❌ Still not found');
        
        if (retryVerification) {
          console.log('✅ Conversation found after delay - using eventual consistency');
          return retryVerification;
        }
      }
      
      return createResponse.resource || conversation;
    } catch (error) {
      console.error('❌ Error creating conversation:', error);
      throw new Error('Failed to create conversation');
    }
  }

  /**
   * Retrieves a conversation by ID
   * @param conversationId Conversation identifier
   * @returns Conversation object or null if not found
   */
  async getConversation(conversationId: string): Promise<Conversation | null> {
    await this.initialize();

    try {
      console.log(`🔍 Retrieving conversation: ${conversationId}`);
      
      const readResponse = await this.container!
        .item(conversationId, conversationId)
        .read<Conversation>();
        
      console.log(`📊 Read response status: ${readResponse.statusCode}`);
      console.log(`🖺 Resource found: ${readResponse.resource ? '✅ Yes' : '❌ No'}`);
      
      if (readResponse.resource) {
        console.log(`📋 Conversation data: ID=${readResponse.resource.id}, turns=${readResponse.resource.turns.length}`);
      }

      return readResponse.resource || null;
    } catch (error) {
      if ((error as any).code === 404) {
        console.log(`🗚 404 - Conversation not found: ${conversationId}`);
        return null;
      }
      console.error(`❌ Error retrieving conversation ${conversationId}:`, error);
      throw new Error('Failed to retrieve conversation');
    }
  }

  /**
   * Adds a new turn to an existing conversation
   * @param conversationId Conversation identifier
   * @param userMessage User message
   * @param assistantMessage Assistant response
   * @param citations Search result citations
   * @returns Updated conversation
   */
  async addTurn(
    conversationId: string,
    userMessage: ChatMessage,
    assistantMessage?: ChatMessage,
    citations?: Citation[]
  ): Promise<Conversation> {
    await this.initialize();

    try {
      const conversation = await this.getConversation(conversationId);
      if (!conversation) {
        throw new Error('Conversation not found');
      }

      const newTurn: ConversationTurn = {
        user: userMessage,
        assistant: assistantMessage,
        citations,
      };

      conversation.turns.push(newTurn);
      conversation.updatedAt = new Date().toISOString();

      // Limit conversation history to prevent infinite growth
      const maxTurns = config.app.maxConversationHistory;
      if (conversation.turns.length > maxTurns) {
        conversation.turns = conversation.turns.slice(-maxTurns);
      }

      const { resource: updatedConversation } = await this.container!
        .item(conversationId, conversationId)
        .replace(conversation);

      return updatedConversation!;
    } catch (error) {
      console.error('Error adding turn to conversation:', error);
      throw new Error('Failed to add turn to conversation');
    }
  }

  /**
   * Updates the assistant message in the most recent turn
   * @param conversationId Conversation identifier
   * @param assistantMessage Assistant response
   * @param citations Search result citations
   * @returns Updated conversation
   */
  async updateLastTurn(
    conversationId: string,
    assistantMessage: ChatMessage,
    citations?: Citation[]
  ): Promise<Conversation> {
    await this.initialize();

    try {
      const conversation = await this.getConversation(conversationId);
      if (!conversation || conversation.turns.length === 0) {
        throw new Error('Conversation or turn not found');
      }

      const lastTurnIndex = conversation.turns.length - 1;
      conversation.turns[lastTurnIndex].assistant = assistantMessage;
      if (citations) {
        conversation.turns[lastTurnIndex].citations = citations;
      }
      conversation.updatedAt = new Date().toISOString();

      const { resource: updatedConversation } = await this.container!
        .item(conversationId, conversationId)
        .replace(conversation);

      return updatedConversation!;
    } catch (error) {
      console.error('Error updating last turn:', error);
      throw new Error('Failed to update conversation turn');
    }
  }

  /**
   * Retrieves all conversations for a user (if userId is provided in metadata)
   * @param userId User identifier
   * @param limit Maximum number of conversations to return
   * @returns Array of conversations
   */
  async getUserConversations(userId: string, limit: number = 10): Promise<Conversation[]> {
    await this.initialize();

    try {
      const querySpec = {
        query: 'SELECT * FROM c WHERE c.metadata.userId = @userId ORDER BY c.updatedAt DESC',
        parameters: [{ name: '@userId', value: userId }],
      };

      const { resources: conversations } = await this.container!.items
        .query<Conversation>(querySpec)
        .fetchNext();

      return conversations.slice(0, limit);
    } catch (error) {
      console.error('Error retrieving user conversations:', error);
      throw new Error('Failed to retrieve user conversations');
    }
  }

  /**
   * Deletes a conversation
   * @param conversationId Conversation identifier
   * @returns Success boolean
   */
  async deleteConversation(conversationId: string): Promise<boolean> {
    await this.initialize();

    try {
      await this.container!.item(conversationId, conversationId).delete();
      return true;
    } catch (error) {
      if ((error as any).code === 404) {
        return true; // Already deleted
      }
      console.error('Error deleting conversation:', error);
      throw new Error('Failed to delete conversation');
    }
  }

  /**
   * Cleans up old conversations based on TTL and activity
   * @returns Number of conversations cleaned up
   */
  async cleanupOldConversations(): Promise<number> {
    await this.initialize();

    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - 30); // 30 days ago
      const cutoffIso = cutoffDate.toISOString();

      const querySpec = {
        query: 'SELECT c.id FROM c WHERE c.updatedAt < @cutoffDate',
        parameters: [{ name: '@cutoffDate', value: cutoffIso }],
      };

      const { resources: oldConversations } = await this.container!.items
        .query<{ id: string }>(querySpec)
        .fetchAll();

      let cleanedCount = 0;
      for (const conv of oldConversations) {
        try {
          await this.container!.item(conv.id, conv.id).delete();
          cleanedCount++;
        } catch (error) {
          console.warn(`Failed to delete conversation ${conv.id}:`, error);
        }
      }

      console.log(`Cleaned up ${cleanedCount} old conversations`);
      return cleanedCount;
    } catch (error) {
      console.error('Error cleaning up old conversations:', error);
      return 0;
    }
  }

  /**
   * Extracts conversation history as ChatMessage array for OpenAI
   * @param conversation Conversation object
   * @param includeSystem Whether to include system messages
   * @returns Array of chat messages
   */
  extractChatHistory(conversation: Conversation, includeSystem: boolean = false): ChatMessage[] {
    const messages: ChatMessage[] = [];

    for (const turn of conversation.turns) {
      messages.push(turn.user);
      if (turn.assistant) {
        messages.push(turn.assistant);
      }
    }

    return messages;
  }

  /**
   * Gets conversation statistics
   * @param conversationId Conversation identifier
   * @returns Statistics object
   */
  async getConversationStats(conversationId: string): Promise<{
    totalTurns: number;
    totalMessages: number;
    createdAt: string;
    lastActivity: string;
  } | null> {
    const conversation = await this.getConversation(conversationId);
    if (!conversation) return null;

    const totalTurns = conversation.turns.length;
    const totalMessages = conversation.turns.reduce((count, turn) => {
      return count + (turn.assistant ? 2 : 1);
    }, 0);

    return {
      totalTurns,
      totalMessages,
      createdAt: conversation.createdAt,
      lastActivity: conversation.updatedAt,
    };
  }

  /**
   * Updates a conversation directly using the conversation object
   * This method avoids read-after-write consistency issues
   * @param conversation The conversation object to update
   * @returns Updated conversation
   */
  async updateConversationDirectly(conversation: Conversation): Promise<Conversation> {
    await this.initialize();

    try {
      console.log(`🔄 Upserting conversation to handle consistency: ${conversation.id}`);
      
      // Use upsert instead of replace to handle consistency issues
      // Upsert will create the document if it doesn't exist, or update if it does
      const upsertResponse = await this.container!
        .items
        .upsert(conversation);
        
      console.log(`✅ Upsert successful, status: ${upsertResponse.statusCode}`);
      
      return (upsertResponse.resource as unknown as Conversation) || conversation;
    } catch (error) {
      console.error(`❌ Error upserting conversation ${conversation.id}:`, error);
      throw new Error('Failed to update conversation');
    }
  }

  /**
   * Validates the Cosmos DB connection
   * @returns Promise<boolean> indicating if the connection is valid
   */
  async validateConnection(): Promise<boolean> {
    try {
      await this.initialize();
      // Test by trying to read database info
      await this.database!.read();
      return true;
    } catch (error) {
      console.error('Cosmos DB connection validation failed:', error);
      return false;
    }
  }
}

export const cosmosDbService = new CosmosDbService();
