import dotenv from 'dotenv';

dotenv.config();

export const config = {
  server: {
    port: parseInt(process.env.PORT || '3000', 10),
    nodeEnv: process.env.NODE_ENV || 'development',
  },
  azureAISearch: {
    endpoint: process.env.AZURE_AI_SEARCH_ENDPOINT || '',
    apiKey: process.env.AZURE_AI_SEARCH_API_KEY || '',
    indexName: process.env.AZURE_AI_SEARCH_INDEX_NAME || '',
  },
  openai: {
    // Azure OpenAI Configuration (preferred)
    azureEndpoint: process.env.AZURE_OPENAI_ENDPOINT || '',
    azureApiKey: process.env.AZURE_OPENAI_API_KEY || '',
    azureApiVersion: process.env.AZURE_OPENAI_API_VERSION || '2024-10-01-preview',
    azureDeployment: process.env.AZURE_OPENAI_DEPLOYMENT || 'gpt-4.1',
    
    // Fallback to regular OpenAI
    apiKey: process.env.OPENAI_API_KEY || '',
    model: process.env.OPENAI_MODEL || 'gpt-4.1',
    maxTokens: parseInt(process.env.OPENAI_MAX_TOKENS || '1000', 10),
    temperature: parseFloat(process.env.OPENAI_TEMPERATURE || '0.7'),
  },
  cosmosDb: {
    endpoint: process.env.COSMOS_DB_ENDPOINT || '',
    key: process.env.COSMOS_DB_KEY || '',
    databaseName: process.env.COSMOS_DB_DATABASE_NAME || 'chatapp',
    containerName: process.env.COSMOS_DB_CONTAINER_NAME || 'conversations',
  },
  app: {
    maxConversationHistory: parseInt(process.env.MAX_CONVERSATION_HISTORY || '10', 10),
    conversationTimeoutMinutes: parseInt(process.env.CONVERSATION_TIMEOUT_MINUTES || '30', 10),
    enableLogging: process.env.ENABLE_LOGGING === 'true',
  },
  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '60000', 10),
    maxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100', 10),
  },
  cors: {
    allowedOrigins: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000'],
  },
};

// Validate required environment variables
export const validateConfig = (): void => {
  // Check for Azure OpenAI first, then fallback to regular OpenAI
  const hasAzureOpenAI = process.env.AZURE_OPENAI_ENDPOINT && process.env.AZURE_OPENAI_API_KEY;
  const hasRegularOpenAI = process.env.OPENAI_API_KEY;
  
  if (!hasAzureOpenAI && !hasRegularOpenAI) {
    throw new Error('Missing OpenAI configuration: Either set AZURE_OPENAI_ENDPOINT + AZURE_OPENAI_API_KEY or OPENAI_API_KEY');
  }
  
  const requiredVars = [
    'AZURE_AI_SEARCH_ENDPOINT',
    'AZURE_AI_SEARCH_API_KEY',
    'AZURE_AI_SEARCH_INDEX_NAME',
    'COSMOS_DB_ENDPOINT',
    'COSMOS_DB_KEY',
  ];

  const missingVars = requiredVars.filter((varName) => !process.env[varName]);

  if (missingVars.length > 0) {
    throw new Error(`Missing required environment variables: ${missingVars.join(', ')}`);
  }
};
