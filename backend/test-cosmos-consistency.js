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

async function testCosmosConsistency() {
  colorLog('🧪 Testing Cosmos DB Read-After-Write Consistency', 'cyan');
  colorLog('==================================================', 'cyan');
  
  try {
    // Create Cosmos client with same config as app
    const cosmosClient = new CosmosClient({
      endpoint: config.cosmosDb.endpoint,
      key: config.cosmosDb.key,
      consistencyLevel: 'Session',
      connectionPolicy: {
        enableEndpointDiscovery: false
      }
    });

    colorLog('\n📋 Configuration:', 'blue');
    colorLog(`  Endpoint: ${config.cosmosDb.endpoint}`, 'blue');
    colorLog(`  Database: ${config.cosmosDb.databaseName}`, 'blue');
    colorLog(`  Container: ${config.cosmosDb.containerName}`, 'blue');
    colorLog(`  Consistency Level: Session`, 'blue');

    // Get database and container
    const { database } = await cosmosClient.databases.createIfNotExists({
      id: config.cosmosDb.databaseName
    });

    const { container } = await database.containers.createIfNotExists({
      id: config.cosmosDb.containerName,
      partitionKey: { paths: ['/id'] }
    });

    // Test 1: Basic Create and Read
    colorLog('\n🧪 Test 1: Basic Create and Read', 'cyan');
    const testDoc = {
      id: `test-${Date.now()}`,
      createdAt: new Date().toISOString(),
      testData: 'Basic consistency test'
    };

    colorLog(`  Creating document: ${testDoc.id}`, 'blue');
    const createStart = Date.now();
    const createResponse = await container.items.create(testDoc);
    const createTime = Date.now() - createStart;
    colorLog(`  ✅ Document created in ${createTime}ms`, 'green');
    colorLog(`  📊 Status: ${createResponse.statusCode}`, 'blue');

    // Immediate read
    colorLog(`  Reading document immediately...`, 'blue');
    const readStart = Date.now();
    try {
      const { resource: readDoc } = await container.item(testDoc.id, testDoc.id).read();
      const readTime = Date.now() - readStart;
      
      if (readDoc) {
        colorLog(`  ✅ Document read successfully in ${readTime}ms`, 'green');
        colorLog(`  📋 Data matches: ${readDoc.testData === testDoc.testData ? '✅ Yes' : '❌ No'}`, readDoc.testData === testDoc.testData ? 'green' : 'red');
      } else {
        colorLog(`  ❌ Document not found in immediate read`, 'red');
      }
    } catch (error) {
      if (error.code === 404) {
        colorLog(`  ❌ Document not found (404) in immediate read`, 'red');
      } else {
        colorLog(`  ❌ Read error: ${error.message}`, 'red');
      }
    }

    // Test 2: Multiple rapid operations
    colorLog('\n🧪 Test 2: Rapid Create-Read-Update-Read Cycle', 'cyan');
    const testDoc2 = {
      id: `rapid-test-${Date.now()}`,
      createdAt: new Date().toISOString(),
      counter: 1,
      testData: 'Rapid operations test'
    };

    // Create
    colorLog(`  Step 1: Creating document ${testDoc2.id}`, 'blue');
    await container.items.create(testDoc2);

    // Immediate read
    colorLog(`  Step 2: Immediate read`, 'blue');
    let readResult1;
    try {
      const response = await container.item(testDoc2.id, testDoc2.id).read();
      readResult1 = response.resource;
      colorLog(`  ✅ First read successful`, 'green');
    } catch (error) {
      colorLog(`  ❌ First read failed: ${error.code}`, 'red');
    }

    if (readResult1) {
      // Update
      colorLog(`  Step 3: Updating document`, 'blue');
      readResult1.counter = 2;
      readResult1.updatedAt = new Date().toISOString();
      await container.item(testDoc2.id, testDoc2.id).replace(readResult1);

      // Immediate read after update
      colorLog(`  Step 4: Immediate read after update`, 'blue');
      try {
        const { resource: readResult2 } = await container.item(testDoc2.id, testDoc2.id).read();
        if (readResult2) {
          colorLog(`  ✅ Second read successful`, 'green');
          colorLog(`  📊 Counter value: ${readResult2.counter} (expected: 2)`, readResult2.counter === 2 ? 'green' : 'red');
        } else {
          colorLog(`  ❌ Second read returned null`, 'red');
        }
      } catch (error) {
        colorLog(`  ❌ Second read failed: ${error.code}`, 'red');
      }
    }

    // Test 3: Conversation-like pattern
    colorLog('\n🧪 Test 3: Conversation Pattern Simulation', 'cyan');
    const conversationDoc = {
      id: `conversation-${Date.now()}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      turns: [],
      metadata: { userId: 'test-user' }
    };

    colorLog(`  Creating conversation: ${conversationDoc.id}`, 'blue');
    const convCreateResponse = await container.items.create(conversationDoc);
    colorLog(`  ✅ Conversation created`, 'green');

    // Immediate verification (simulating our app behavior)
    colorLog(`  Verifying conversation exists...`, 'blue');
    let verificationResult;
    let attempts = 0;
    const maxAttempts = 5;

    while (attempts < maxAttempts) {
      attempts++;
      try {
        const { resource: verifyDoc } = await container.item(conversationDoc.id, conversationDoc.id).read();
        if (verifyDoc) {
          verificationResult = verifyDoc;
          colorLog(`  ✅ Verification successful on attempt ${attempts}`, 'green');
          break;
        } else {
          colorLog(`  ⚠️ Verification attempt ${attempts}: No resource returned`, 'yellow');
        }
      } catch (error) {
        if (error.code === 404) {
          colorLog(`  ⚠️ Verification attempt ${attempts}: 404 Not Found`, 'yellow');
        } else {
          colorLog(`  ❌ Verification attempt ${attempts}: Error - ${error.message}`, 'red');
        }
      }

      if (attempts < maxAttempts) {
        colorLog(`  ⏳ Waiting 500ms before retry...`, 'blue');
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    }

    if (!verificationResult) {
      colorLog(`  ❌ Conversation verification failed after ${maxAttempts} attempts`, 'red');
      colorLog(`  🔍 This indicates a consistency issue`, 'red');
    } else {
      colorLog(`  ✅ Conversation pattern test successful`, 'green');
    }

    // Clean up test documents
    colorLog('\n🧹 Cleaning up test documents...', 'blue');
    try {
      await container.item(testDoc.id, testDoc.id).delete();
      await container.item(testDoc2.id, testDoc2.id).delete();
      await container.item(conversationDoc.id, conversationDoc.id).delete();
      colorLog('  ✅ Cleanup completed', 'green');
    } catch (error) {
      colorLog('  ⚠️ Cleanup partially failed (this is normal)', 'yellow');
    }

  } catch (error) {
    colorLog(`\n💥 Test execution failed: ${error.message}`, 'red');
    console.error(error);
  }
}

// Run the consistency test
testCosmosConsistency().then(() => {
  colorLog('\n🎉 Cosmos DB Consistency Test Complete!', 'cyan');
}).catch(error => {
  console.error('💥 Test execution failed:', error);
  process.exit(1);
});
