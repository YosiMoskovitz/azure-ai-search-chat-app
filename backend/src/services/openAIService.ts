import OpenAI, { AzureOpenAI } from 'openai';
import { config } from '@/config';
import { ChatMessage, Citation } from '@/types';

export class OpenAIService {
  private openai: OpenAI | AzureOpenAI;
  private isAzure: boolean;
  private model: string;

  constructor() {
    // Use Azure OpenAI if configured, otherwise fallback to regular OpenAI
    this.isAzure = !!(config.openai.azureEndpoint && config.openai.azureApiKey);
    
    if (this.isAzure) {
      this.openai = new AzureOpenAI({
        apiKey: config.openai.azureApiKey,
        apiVersion: config.openai.azureApiVersion,
        endpoint: config.openai.azureEndpoint,
      });
      this.model = config.openai.azureDeployment;
    } else {
      this.openai = new OpenAI({
        apiKey: config.openai.apiKey,
      });
      this.model = config.openai.model;
    }
  }

  /**
   * Generates a professional response based on search results and conversation history
   * @param userQuery The user's question
   * @param searchResults Citations from Azure AI Search
   * @param conversationHistory Previous messages in the conversation
   * @returns Professional, human-like response based only on search data
   */
  async generateResponse(
    userQuery: string,
    searchResults: Citation[],
    conversationHistory: ChatMessage[] = []
  ): Promise<string> {
    try {
      // Format search results for context
      const contextSections = searchResults
        .map((result, index) => {
          return `[Source ${index + 1}]\nTitle: ${result.title || 'N/A'}\nSource: ${result.source || 'N/A'}\nContent: ${result.chunk || ''}\nRelevance Score: ${result.score?.toFixed(2) || 'N/A'}\n`;
        })
        .join('\n---\n');

      // Create system prompt that enforces only using search data
      const systemPrompt = `You are a professional AI assistant that provides helpful, accurate responses based ONLY on the provided search results from the knowledge base.

CRITICAL INSTRUCTIONS:
1. You MUST base your answer ONLY on the information provided in the search results below
2. If the search results don't contain enough information to answer the question, you MUST say "I don't have enough information in the knowledge base to answer that question"
3. NEVER use your general knowledge or training data to supplement the answer
4. Always write in a professional, human-like manner
5. When referencing information, mention the source (e.g., "According to Source 1..." or "Based on the documentation...")
6. If multiple sources provide similar information, synthesize them naturally
7. Keep responses concise but comprehensive
8. Use proper grammar and professional tone

SEARCH RESULTS:
${contextSections}

If the search results are empty or don't contain relevant information for the user's question, respond with: "I don't have information about that topic in the current knowledge base. Please try rephrasing your question or contact support for assistance."`;

      // Format conversation history for context
      const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
        { role: 'system', content: systemPrompt },
      ];

      // Add conversation history (limit to recent messages to stay within token limits)
      const recentHistory = conversationHistory.slice(-6); // Keep last 6 messages
      recentHistory.forEach((msg) => {
        if (msg.role !== 'system') {
          messages.push({
            role: msg.role as 'user' | 'assistant',
            content: msg.content,
          });
        }
      });

      // Add current user query
      messages.push({ role: 'user', content: userQuery });

      const completion = await this.openai.chat.completions.create({
        model: this.model,
        messages,
        max_tokens: config.openai.maxTokens,
        temperature: config.openai.temperature,
        top_p: 0.95,
        frequency_penalty: 0.0,
        presence_penalty: 0.0,
      });

      const response = completion.choices[0]?.message?.content;
      if (!response) {
        throw new Error('No response generated from OpenAI');
      }

      return response.trim();
    } catch (error) {
      console.error('Error generating OpenAI response:', error);
      throw new Error('Failed to generate response');
    }
  }

  /**
   * Generates a summary of the conversation for context
   * @param conversationHistory Array of chat messages
   * @returns Summary string
   */
  async generateConversationSummary(conversationHistory: ChatMessage[]): Promise<string> {
    try {
      if (conversationHistory.length === 0) {
        return '';
      }

      const conversationText = conversationHistory
        .map((msg) => `${msg.role === 'user' ? 'User' : 'Assistant'}: ${msg.content}`)
        .join('\n');

      const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
        {
          role: 'system',
          content: `Summarize the following conversation in 2-3 sentences, focusing on the main topics discussed and key information provided:`,
        },
        {
          role: 'user',
          content: conversationText,
        },
      ];

      const completion = await this.openai.chat.completions.create({
        model: this.model,
        messages,
        max_tokens: 200,
        temperature: 0.3,
      });

      return completion.choices[0]?.message?.content?.trim() || '';
    } catch (error) {
      console.error('Error generating conversation summary:', error);
      return '';
    }
  }

  /**
   * Rephrases search results into a more natural format for context
   * @param searchResults Array of citations
   * @returns Formatted context string
   */
  private formatSearchContext(searchResults: Citation[]): string {
    if (searchResults.length === 0) {
      return 'No relevant information found in the knowledge base.';
    }

    return searchResults
      .map((result, index) => {
        let context = `Source ${index + 1}`;
        if (result.title) context += ` (${result.title})`;
        if (result.source) context += ` from ${result.source}`;
        context += `:\n${result.chunk || 'No content available'}`;
        
        return context;
      })
      .join('\n\n');
  }

  /**
   * Validates that the response only uses information from search results
   * @param response Generated response
   * @param searchResults Original search results
   * @returns Boolean indicating if response appears to be grounded
   */
  async validateResponseGrounding(response: string, searchResults: Citation[]): Promise<boolean> {
    try {
      if (searchResults.length === 0) {
        // Check if response appropriately indicates no information available
        const noInfoPhrases = [
          "don't have enough information",
          "don't have information",
          "not available in",
          "cannot find",
          "no information",
        ];
        return noInfoPhrases.some(phrase => response.toLowerCase().includes(phrase));
      }

      // Basic validation - check if response contains content from search results
      const searchContent = searchResults.map(r => r.chunk || '').join(' ').toLowerCase();
      const responseWords = response.toLowerCase().split(/\s+/);
      
      // Count how many response words appear in search content
      const matchingWords = responseWords.filter(word => 
        word.length > 3 && searchContent.includes(word)
      );

      // If less than 30% of meaningful words match search content, flag as potentially ungrounded
      const matchRatio = matchingWords.length / responseWords.filter(w => w.length > 3).length;
      return matchRatio > 0.3;
    } catch (error) {
      console.error('Error validating response grounding:', error);
      return true; // Default to allowing response if validation fails
    }
  }

  /**
   * Tests the OpenAI service connection
   * @returns Promise<boolean> indicating if the service is accessible
   */
  async validateConnection(): Promise<boolean> {
    try {
      const completion = await this.openai.chat.completions.create({
        model: this.model,
        messages: [{ role: 'user', content: 'Hello' }],
        max_tokens: 5,
      });

      return !!completion.choices[0]?.message?.content;
    } catch (error) {
      console.error('OpenAI connection validation failed:', error);
      return false;
    }
  }
}

export const openAIService = new OpenAIService();
