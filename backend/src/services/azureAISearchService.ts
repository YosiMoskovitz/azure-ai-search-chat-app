import { SearchClient, AzureKeyCredential } from '@azure/search-documents';
import { config } from '@/config';
import { Citation } from '@/types';

export interface SearchResult {
  content: string;
  title?: string;
  source?: string;
  url?: string;
  score: number;
}

export class AzureAISearchService {
  private searchClient: SearchClient<any>;

  constructor() {
    this.searchClient = new SearchClient(
      config.azureAISearch.endpoint,
      config.azureAISearch.indexName,
      new AzureKeyCredential(config.azureAISearch.apiKey)
    );
  }

  /**
   * Performs hybrid search combining vector search and semantic search
   * @param query User query
   * @param top Number of results to return (default: 5)
   * @returns Array of search results with citations
   */
  async hybridSearch(query: string, top: number = 5): Promise<Citation[]> {
    try {
      const searchOptions = {
        top,
        // Enable semantic search for better relevance
        queryType: 'semantic' as const,
        semanticSearchOptions: {
          configurationName: 'sem-default', // Updated to match working configuration
          query: query,
          answers: {
            answerType: 'extractive' as const,
            count: 3,
            threshold: 0.7,
          },
          captions: {
            captionType: 'extractive' as const,
            maxTokens: 200,
            highlight: true,
          },
        },
        // Include vector search if your index has vector fields
        vectors: [
          {
            fields: ['content_vector'], // Replace with your vector field name
            k: top,
            exhaustive: true,
            oversampling: 10,
          },
        ],
        // Select which fields to return (updated to match working configuration)
        select: ['text', 'sectionPath', 'pageNumber', 'docId', 'sourceUri'],
        // Enable highlighting for better user experience
        highlightFields: 'text',
        // Include search score
        includeTotalCount: true,
      };

      const searchResults = await this.searchClient.search(query, searchOptions);
      const citations: Citation[] = [];

      for await (const result of searchResults.results) {
        const citation: Citation = {
          id: result.document.docId || `result-${citations.length}`,
          score: result.score,
          source: result.document.sectionPath || result.document.docId,
          title: result.document.docId, // Use docId as title for now
          url: result.document.sourceUri,
          chunk: this.extractRelevantChunk(result.document.text, query),
        };

        citations.push(citation);
      }

      return citations;
    } catch (error) {
      console.error('Error performing hybrid search:', error);
      throw new Error('Failed to search knowledge base');
    }
  }

  /**
   * Performs vector search only
   * @param query User query
   * @param top Number of results to return
   * @returns Array of search results
   */
  async vectorSearch(query: string, top: number = 5): Promise<Citation[]> {
    try {
      const searchOptions = {
        top,
        vectors: [
          {
            fields: ['content_vector'], // Replace with your vector field name
            k: top,
            exhaustive: true,
          },
        ],
        select: ['text', 'sectionPath', 'pageNumber', 'docId', 'sourceUri'],
      };

      const searchResults = await this.searchClient.search('', searchOptions);
      const citations: Citation[] = [];

      for await (const result of searchResults.results) {
        const citation: Citation = {
          id: result.document.docId || `result-${citations.length}`,
          score: result.score,
          source: result.document.sectionPath || result.document.docId,
          title: result.document.docId,
          url: result.document.sourceUri,
          chunk: this.extractRelevantChunk(result.document.text, query),
        };

        citations.push(citation);
      }

      return citations;
    } catch (error) {
      console.error('Error performing vector search:', error);
      throw new Error('Failed to perform vector search');
    }
  }

  /**
   * Performs semantic search only
   * @param query User query
   * @param top Number of results to return
   * @returns Array of search results
   */
  async semanticSearch(query: string, top: number = 5): Promise<Citation[]> {
    try {
      const searchOptions = {
        top,
        queryType: 'semantic' as const,
        semanticSearchOptions: {
          configurationName: 'sem-default', // Updated to match working configuration
          query: query,
        },
        select: ['text', 'sectionPath', 'pageNumber', 'docId', 'sourceUri'],
        highlightFields: 'text',
      };

      const searchResults = await this.searchClient.search(query, searchOptions);
      const citations: Citation[] = [];

      for await (const result of searchResults.results) {
        const citation: Citation = {
          id: result.document.docId || `result-${citations.length}`,
          score: result.score,
          source: result.document.sectionPath || result.document.docId,
          title: result.document.docId,
          url: result.document.sourceUri,
          chunk: this.extractRelevantChunk(result.document.text, query),
        };

        citations.push(citation);
      }

      return citations;
    } catch (error) {
      console.error('Error performing semantic search:', error);
      throw new Error('Failed to perform semantic search');
    }
  }

  /**
   * Extracts a relevant chunk of text from the full content based on the query
   * @param content Full content text
   * @param query User query
   * @returns Relevant text chunk
   */
  private extractRelevantChunk(content: string, query: string): string {
    if (!content) return '';

    // Simple chunk extraction - can be enhanced with more sophisticated algorithms
    const maxChunkLength = 300;
    const queryWords = query.toLowerCase().split(' ');
    
    // Find the best position in content that contains query terms
    let bestPosition = 0;
    let bestScore = 0;
    const contentLower = content.toLowerCase();
    
    for (let i = 0; i < content.length - maxChunkLength; i += 50) {
      const chunk = contentLower.slice(i, i + maxChunkLength);
      const score = queryWords.reduce((acc, word) => {
        return acc + (chunk.includes(word) ? 1 : 0);
      }, 0);
      
      if (score > bestScore) {
        bestScore = score;
        bestPosition = i;
      }
    }
    
    // Extract chunk and clean it up
    let chunk = content.slice(bestPosition, bestPosition + maxChunkLength);
    
    // Try to end on a complete sentence
    const lastSentenceEnd = chunk.lastIndexOf('.');
    if (lastSentenceEnd > maxChunkLength * 0.7) {
      chunk = chunk.slice(0, lastSentenceEnd + 1);
    }
    
    return chunk.trim();
  }

  /**
   * Validates the search service connection
   * @returns Promise<boolean> indicating if the connection is valid
   */
  async validateConnection(): Promise<boolean> {
    try {
      await this.searchClient.getDocumentsCount();
      return true;
    } catch (error) {
      console.error('Azure AI Search connection validation failed:', error);
      return false;
    }
  }
}

export const azureAISearchService = new AzureAISearchService();
