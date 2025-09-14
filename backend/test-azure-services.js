const { SearchClient, AzureKeyCredential } = require('@azure/search-documents');
const { CosmosClient } = require('@azure/cosmos');
const { OpenAI } = require('openai');
const { config } = require('./dist/config');

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m'
};

function colorLog(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

class AzureServicesTest {
  constructor() {
    this.results = {
      azureSearch: { status: 'pending', details: '', error: null },
      openAI: { status: 'pending', details: '', error: null },
      cosmosDB: { status: 'pending', details: '', error: null }
    };
  }

  async testAzureAISearch() {
    colorLog('\n🔍 Testing Azure AI Search Connection...', 'cyan');
    
    try {
      // Check if configuration is available
      if (!config.azureAISearch.endpoint || !config.azureAISearch.apiKey || !config.azureAISearch.indexName) {
        throw new Error('Azure AI Search configuration is incomplete. Check AZURE_AI_SEARCH_ENDPOINT, AZURE_AI_SEARCH_API_KEY, and AZURE_AI_SEARCH_INDEX_NAME');
      }

      const searchClient = new SearchClient(
        config.azureAISearch.endpoint,
        config.azureAISearch.indexName,
        new AzureKeyCredential(config.azureAISearch.apiKey)
      );

      // Test 1: Get service statistics
      colorLog('  • Testing service connection...', 'blue');
      const serviceStats = await searchClient.getDocumentsCount();
      colorLog(`  ✅ Connected to Azure AI Search`, 'green');
      colorLog(`  📊 Index "${config.azureAISearch.indexName}" contains ${serviceStats} documents`, 'blue');

      // Test 2: Try a simple search
      colorLog('  • Testing search functionality...', 'blue');
      const searchResults = await searchClient.search('*', { 
        top: 1,
        select: ['*'],
        includeTotalCount: true 
      });
      
      let totalCount = 0;
      const firstResult = await searchResults.results.next();
      if (searchResults.count !== undefined) {
        totalCount = searchResults.count;
      }

      colorLog(`  ✅ Search functionality working`, 'green');
      if (firstResult.value) {
        const doc = firstResult.value.document;
        const fields = Object.keys(doc).join(', ');
        colorLog(`  📋 Available fields: ${fields}`, 'blue');
      }

      this.results.azureSearch = {
        status: 'success',
        details: `Connected to index "${config.azureAISearch.indexName}" with ${serviceStats} documents`,
        documentCount: serviceStats,
        searchable: true
      };

    } catch (error) {
      colorLog(`  ❌ Azure AI Search connection failed: ${error.message}`, 'red');
      this.results.azureSearch = {
        status: 'failed',
        details: error.message,
        error: error
      };
    }
  }

  async testAzureOpenAI() {
    colorLog('\n🤖 Testing Azure OpenAI Connection...', 'cyan');
    
    try {
      let openai;
      let usingAzure = false;

      // Check if Azure OpenAI is configured
      if (config.openai.azureEndpoint && config.openai.azureApiKey) {
        colorLog('  • Using Azure OpenAI configuration...', 'blue');
        openai = new OpenAI({
          apiKey: config.openai.azureApiKey,
          baseURL: `${config.openai.azureEndpoint}/openai/deployments/${config.openai.azureDeployment}`,
          defaultQuery: { 'api-version': config.openai.azureApiVersion },
          defaultHeaders: {
            'api-key': config.openai.azureApiKey,
          }
        });
        usingAzure = true;
      } else if (config.openai.apiKey) {
        colorLog('  • Using regular OpenAI configuration...', 'blue');
        openai = new OpenAI({
          apiKey: config.openai.apiKey
        });
      } else {
        throw new Error('No OpenAI configuration found. Set either Azure OpenAI or regular OpenAI credentials');
      }

      // Test with a simple completion
      colorLog('  • Testing model response...', 'blue');
      
      const testPrompt = 'Hello, this is a test. Please respond with "Test successful".';
      
      let completion;
      if (usingAzure) {
        completion = await openai.chat.completions.create({
          model: config.openai.azureDeployment,
          messages: [{ role: 'user', content: testPrompt }],
          max_tokens: 10,
          temperature: 0.1
        });
      } else {
        completion = await openai.chat.completions.create({
          model: config.openai.model,
          messages: [{ role: 'user', content: testPrompt }],
          max_tokens: 10,
          temperature: 0.1
        });
      }

      const response = completion.choices[0].message.content.trim();
      colorLog(`  ✅ ${usingAzure ? 'Azure OpenAI' : 'OpenAI'} connection successful`, 'green');
      colorLog(`  🎯 Model: ${usingAzure ? config.openai.azureDeployment : config.openai.model}`, 'blue');
      colorLog(`  💬 Test response: "${response}"`, 'blue');

      this.results.openAI = {
        status: 'success',
        details: `Successfully connected to ${usingAzure ? 'Azure OpenAI' : 'OpenAI'}`,
        model: usingAzure ? config.openai.azureDeployment : config.openai.model,
        provider: usingAzure ? 'Azure OpenAI' : 'OpenAI',
        testResponse: response
      };

    } catch (error) {
      colorLog(`  ❌ OpenAI connection failed: ${error.message}`, 'red');
      this.results.openAI = {
        status: 'failed',
        details: error.message,
        error: error
      };
    }
  }

  async testCosmosDB() {
    colorLog('\n🌌 Testing Cosmos DB Connection...', 'cyan');
    
    try {
      // Check if configuration is available
      if (!config.cosmosDb.endpoint || !config.cosmosDb.key) {
        throw new Error('Cosmos DB configuration is incomplete. Check COSMOS_DB_ENDPOINT and COSMOS_DB_KEY');
      }

      const cosmosClient = new CosmosClient({
        endpoint: config.cosmosDb.endpoint,
        key: config.cosmosDb.key
      });

      // Test 1: Check if we can connect to the account
      colorLog('  • Testing Cosmos DB connection...', 'blue');
      const response = await cosmosClient.databases.readAll().fetchAll();
      const databases = response.resources || [];
      colorLog(`  ✅ Connected to Cosmos DB`, 'green');
      colorLog(`  📚 Found ${databases.length} databases`, 'blue');

      // Test 2: Check specific database
      colorLog(`  • Checking database "${config.cosmosDb.databaseName}"...`, 'blue');
      const { database } = await cosmosClient.databases.createIfNotExists({
        id: config.cosmosDb.databaseName
      });
      
      // Test 3: Check specific container
      colorLog(`  • Checking container "${config.cosmosDb.containerName}"...`, 'blue');
      const { container } = await database.containers.createIfNotExists({
        id: config.cosmosDb.containerName,
        partitionKey: '/id'
      });

      // Test 4: Test read/write capability
      colorLog('  • Testing read/write operations...', 'blue');
      const testItem = {
        id: 'connection-test-' + Date.now(),
        type: 'connection-test',
        timestamp: new Date().toISOString(),
        message: 'Connection test successful'
      };

      // Create test item
      await container.items.create(testItem);
      
      // Read test item
      const { resource: retrievedItem } = await container.item(testItem.id, testItem.id).read();
      
      // Delete test item (ignore errors if item doesn't exist)
      try {
        await container.item(testItem.id, testItem.id).delete();
      } catch (deleteError) {
        // Item might already be deleted or not exist, which is fine for this test
        if (!deleteError.message.includes('does not exist')) {
          throw deleteError;
        }
      }

      colorLog(`  ✅ Cosmos DB fully operational`, 'green');
      colorLog(`  📁 Database: ${config.cosmosDb.databaseName}`, 'blue');
      colorLog(`  📦 Container: ${config.cosmosDb.containerName}`, 'blue');

      this.results.cosmosDB = {
        status: 'success',
        details: `Connected to database "${config.cosmosDb.databaseName}", container "${config.cosmosDb.containerName}"`,
        databaseCount: databases.length,
        readWriteTest: 'passed'
      };

    } catch (error) {
      colorLog(`  ❌ Cosmos DB connection failed: ${error.message}`, 'red');
      this.results.cosmosDB = {
        status: 'failed',
        details: error.message,
        error: error
      };
    }
  }

  async runAllTests() {
    colorLog('🧪 Azure Services Connection Tests', 'cyan');
    colorLog('====================================', 'cyan');
    
    const startTime = Date.now();

    // Run all tests
    await this.testAzureAISearch();
    await this.testAzureOpenAI();
    await this.testCosmosDB();

    // Summary
    const endTime = Date.now();
    const duration = (endTime - startTime) / 1000;

    colorLog('\n📊 Test Results Summary', 'cyan');
    colorLog('========================', 'cyan');

    const services = [
      { name: 'Azure AI Search', result: this.results.azureSearch },
      { name: 'Azure OpenAI', result: this.results.openAI },
      { name: 'Cosmos DB', result: this.results.cosmosDB }
    ];

    let passedCount = 0;
    services.forEach(service => {
      const status = service.result.status === 'success' ? '✅ PASS' : '❌ FAIL';
      const color = service.result.status === 'success' ? 'green' : 'red';
      colorLog(`${service.name}: ${status}`, color);
      
      if (service.result.status === 'success') {
        colorLog(`  → ${service.result.details}`, 'blue');
        passedCount++;
      } else {
        colorLog(`  → ${service.result.details}`, 'red');
      }
    });

    colorLog(`\n🎯 Results: ${passedCount}/${services.length} services connected successfully`, passedCount === services.length ? 'green' : 'yellow');
    colorLog(`⏱️ Completed in ${duration.toFixed(2)}s`, 'blue');

    if (passedCount === services.length) {
      colorLog('\n🎉 All Azure services are properly connected!', 'green');
      colorLog('Your backend is ready for production use.', 'green');
    } else {
      colorLog('\n⚠️ Some services failed connection tests.', 'yellow');
      colorLog('Please check your environment configuration and service credentials.', 'yellow');
    }

    return {
      passed: passedCount,
      total: services.length,
      results: this.results,
      duration: duration
    };
  }
}

// Run the tests
async function main() {
  try {
    const tester = new AzureServicesTest();
    const results = await tester.runAllTests();
    process.exit(results.passed === results.total ? 0 : 1);
  } catch (error) {
    colorLog(`\n💥 Test execution failed: ${error.message}`, 'red');
    process.exit(1);
  }
}

// Handle process interruption
process.on('SIGINT', () => {
  colorLog('\n\n⚠️ Tests interrupted by user', 'yellow');
  process.exit(130);
});

if (require.main === module) {
  main();
}

module.exports = { AzureServicesTest };
