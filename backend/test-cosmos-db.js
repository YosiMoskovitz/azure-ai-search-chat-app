const { CosmosClient } = require('@azure/cosmos');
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

async function diagnoseCosmosDB() {
  colorLog('🌌 Cosmos DB Connection Diagnostics', 'cyan');
  colorLog('===================================', 'cyan');

  // Check configuration
  colorLog('\n📋 Configuration Check:', 'blue');
  colorLog(`  Endpoint: ${config.cosmosDb.endpoint ? '✅ Set' : '❌ Missing'}`, config.cosmosDb.endpoint ? 'green' : 'red');
  colorLog(`  Key: ${config.cosmosDb.key ? '✅ Set (' + config.cosmosDb.key.substring(0, 10) + '...)' : '❌ Missing'}`, config.cosmosDb.key ? 'green' : 'red');
  colorLog(`  Database: ${config.cosmosDb.databaseName}`, 'blue');
  colorLog(`  Container: ${config.cosmosDb.containerName}`, 'blue');

  if (!config.cosmosDb.endpoint || !config.cosmosDb.key) {
    colorLog('\n❌ Configuration incomplete. Please check your .env file:', 'red');
    colorLog('  - COSMOS_DB_ENDPOINT should be set to your Cosmos DB account endpoint', 'red');
    colorLog('  - COSMOS_DB_KEY should be set to your primary or secondary key', 'red');
    return;
  }

  try {
    colorLog('\n🔧 Creating Cosmos Client...', 'blue');
    const cosmosClient = new CosmosClient({
      endpoint: config.cosmosDb.endpoint,
      key: config.cosmosDb.key,
      userAgentSuffix: 'azure-ai-chat-app-test'
    });

    colorLog('✅ Cosmos Client created successfully', 'green');

    // Test 1: Simple connection test
    colorLog('\n🧪 Test 1: Basic Connection Test', 'cyan');
    try {
      const response = await cosmosClient.getDatabaseAccount();
      colorLog('✅ Successfully connected to Cosmos DB account', 'green');
      colorLog(`  Account ID: ${response.id}`, 'blue');
      if (response.consistencyPolicy) {
        colorLog(`  Consistency Level: ${response.consistencyPolicy.defaultConsistencyLevel}`, 'blue');
      }
    } catch (error) {
      colorLog(`❌ Basic connection failed: ${error.message}`, 'red');
      
      // Provide specific guidance based on error
      if (error.message.includes('authorization token')) {
        colorLog('\n💡 Possible Solutions:', 'yellow');
        colorLog('  1. Verify your Cosmos DB key is correct (primary or secondary)', 'yellow');
        colorLog('  2. Check if the key has expired or been regenerated', 'yellow');
        colorLog('  3. Ensure you\'re using the correct endpoint URL', 'yellow');
      }
      return;
    }

    // Test 2: List databases
    colorLog('\n🧪 Test 2: List Databases', 'cyan');
    try {
      const response = await cosmosClient.databases.readAll().fetchAll();
      const databases = response.resources || [];
      colorLog(`✅ Successfully listed databases (${databases.length} found)`, 'green');
      
      if (databases.length > 0) {
        colorLog('  Databases:', 'blue');
        databases.forEach(db => {
          colorLog(`    - ${db.id}`, 'blue');
        });
      } else {
        colorLog('  No databases found', 'yellow');
      }
    } catch (error) {
      colorLog(`❌ Failed to list databases: ${error.message}`, 'red');
      return;
    }

    // Test 3: Check/Create target database
    colorLog(`\n🧪 Test 3: Database "${config.cosmosDb.databaseName}"`, 'cyan');
    try {
      const { database } = await cosmosClient.databases.createIfNotExists({
        id: config.cosmosDb.databaseName,
        throughput: 400 // Minimum throughput for shared throughput database
      });
      colorLog(`✅ Database "${config.cosmosDb.databaseName}" is available`, 'green');

      // Test 4: Check/Create target container
      colorLog(`\n🧪 Test 4: Container "${config.cosmosDb.containerName}"`, 'cyan');
      try {
        const { container } = await database.containers.createIfNotExists({
          id: config.cosmosDb.containerName,
          partitionKey: '/id'
        });
        colorLog(`✅ Container "${config.cosmosDb.containerName}" is available`, 'green');

        // Test 5: Perform read/write operations
        colorLog(`\n🧪 Test 5: Read/Write Operations`, 'cyan');
        try {
          const testItem = {
            id: 'test-connection-' + Date.now(),
            type: 'connection-test',
            timestamp: new Date().toISOString(),
            message: 'Connection test successful'
          };

          // Create item
          await container.items.create(testItem);
          colorLog('✅ Successfully created test item', 'green');

          // Read item
          const { resource: readItem } = await container.item(testItem.id, testItem.id).read();
          colorLog('✅ Successfully read test item', 'green');

          // Delete item
          await container.item(testItem.id, testItem.id).delete();
          colorLog('✅ Successfully deleted test item', 'green');

          colorLog('\n🎉 All Cosmos DB tests passed!', 'green');
          colorLog('Your Cosmos DB is fully operational and ready to use.', 'green');

        } catch (error) {
          colorLog(`❌ Read/Write operations failed: ${error.message}`, 'red');
          
          if (error.message.includes('Request rate is large')) {
            colorLog('\n💡 Rate limiting detected. Consider:', 'yellow');
            colorLog('  - Increasing RU/s for your database/container', 'yellow');
            colorLog('  - Adding retry logic in your application', 'yellow');
          }
        }

      } catch (error) {
        colorLog(`❌ Container operations failed: ${error.message}`, 'red');
        
        if (error.message.includes('Insufficient permissions')) {
          colorLog('\n💡 Permission issue. Check if your key has:', 'yellow');
          colorLog('  - Read/Write permissions (not read-only)', 'yellow');
          colorLog('  - Container creation permissions', 'yellow');
        }
      }

    } catch (error) {
      colorLog(`❌ Database operations failed: ${error.message}`, 'red');
      
      if (error.message.includes('Insufficient permissions')) {
        colorLog('\n💡 Permission issue. Check if your key has:', 'yellow');
        colorLog('  - Database creation permissions', 'yellow');
        colorLog('  - Use primary key instead of secondary key', 'yellow');
      }
    }

  } catch (error) {
    colorLog(`❌ Failed to create Cosmos client: ${error.message}`, 'red');
    
    if (error.message.includes('Invalid hostname')) {
      colorLog('\n💡 Check your endpoint URL format:', 'yellow');
      colorLog('  Should be: https://your-account.documents.azure.com:443/', 'yellow');
    }
  }
}

// Run diagnostics
diagnoseCosmosDB().catch(error => {
  colorLog(`\n💥 Diagnostic failed: ${error.message}`, 'red');
  process.exit(1);
});
