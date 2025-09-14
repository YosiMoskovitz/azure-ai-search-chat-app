// Test script to demonstrate the chat API functionality
const API_BASE = 'http://localhost:3000/api';

async function testChatAPI() {
  console.log('🧪 Testing Azure AI Search Chat UI');
  console.log('==================================\n');

  try {
    // Test 1: Health Check
    console.log('1. Health Check...');
    const healthResponse = await fetch(`${API_BASE}/health`);
    const health = await healthResponse.json();
    
    if (health.success && health.services.allServicesReady) {
      console.log('✅ All services are healthy');
      console.log('   - Azure AI Search:', health.services.azureAISearch ? '✅' : '❌');
      console.log('   - Azure OpenAI:', health.services.openAI ? '✅' : '❌');
      console.log('   - Cosmos DB:', health.services.cosmosDB ? '✅' : '❌');
    } else {
      console.log('❌ Some services are unhealthy');
      return;
    }

    // Test 2: Send a test message
    console.log('\n2. Testing Chat Functionality...');
    const testMessage = {
      message: "What products or services are available?",
      userId: "test-user-ui-demo"
    };

    console.log(`   Sending: "${testMessage.message}"`);
    
    const chatResponse = await fetch(`${API_BASE}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(testMessage)
    });

    if (!chatResponse.ok) {
      throw new Error(`HTTP ${chatResponse.status}: ${chatResponse.statusText}`);
    }

    const chatResult = await chatResponse.json();
    
    if (chatResult.success && chatResult.data) {
      console.log('✅ Chat response received');
      console.log(`   Conversation ID: ${chatResult.data.conversationId}`);
      console.log(`   Answer: ${chatResult.data.answer.substring(0, 100)}...`);
      console.log(`   Citations: ${chatResult.data.citations.length} sources found`);
      
      if (chatResult.data.citations.length > 0) {
        console.log('\n   Top citations:');
        chatResult.data.citations.slice(0, 2).forEach((citation, i) => {
          console.log(`     ${i + 1}. ${citation.source || 'Unknown source'} (score: ${citation.score?.toFixed(2) || 'N/A'})`);
        });
      }

      // Test 3: Continue conversation
      console.log('\n3. Testing Conversation Continuation...');
      const followUpMessage = {
        message: "Can you tell me more about the main features?",
        conversationId: chatResult.data.conversationId,
        userId: "test-user-ui-demo"
      };

      console.log(`   Sending follow-up: "${followUpMessage.message}"`);
      
      const followUpResponse = await fetch(`${API_BASE}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(followUpMessage)
      });

      const followUpResult = await followUpResponse.json();
      
      if (followUpResult.success) {
        console.log('✅ Follow-up response received');
        console.log(`   Same conversation ID: ${followUpResult.data.conversationId}`);
        console.log(`   Answer: ${followUpResult.data.answer.substring(0, 100)}...`);
      }

    } else {
      console.log('❌ Chat request failed:', chatResult.error);
    }

  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

// Run the test
testChatAPI().then(() => {
  console.log('\n🎉 UI Backend Test Complete!');
  console.log('\n📱 Frontend is available at: http://localhost:5173');
  console.log('🔧 Backend API is available at: http://localhost:3000/api');
  console.log('\n💡 Open your browser to http://localhost:5173 to test the UI!');
}).catch(error => {
  console.error('💥 Test execution failed:', error);
});
