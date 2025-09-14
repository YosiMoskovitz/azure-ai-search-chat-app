const { spawn } = require('child_process');
const axios = require('axios').default;

// Test configuration
const SERVER_PORT = 3000;
const BASE_URL = `http://localhost:${SERVER_PORT}`;
const STARTUP_TIMEOUT = 10000; // 10 seconds

async function testEndpoint(url, method = 'GET', data = null) {
  try {
    const config = {
      method,
      url,
      timeout: 5000,
    };
    
    if (data) {
      config.data = data;
      config.headers = { 'Content-Type': 'application/json' };
    }
    
    const response = await axios(config);
    return {
      success: true,
      status: response.status,
      data: response.data,
    };
  } catch (error) {
    return {
      success: false,
      status: error.response?.status || 'connection_error',
      error: error.message,
    };
  }
}

async function waitForServer(maxWaitTime = STARTUP_TIMEOUT) {
  const startTime = Date.now();
  
  while (Date.now() - startTime < maxWaitTime) {
    try {
      const result = await testEndpoint(`${BASE_URL}/health`);
      if (result.success) {
        return true;
      }
    } catch (error) {
      // Server not ready yet
    }
    
    // Wait 1 second before trying again
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  
  return false;
}

async function runBackendTests() {
  console.log('🧪 Starting Backend Tests');
  console.log('========================\\n');
  
  // Start the server
  console.log('🚀 Starting backend server...');
  const serverProcess = spawn('npm', ['run', 'dev'], {
    cwd: process.cwd(),
    stdio: ['ignore', 'pipe', 'pipe']
  });
  
  let serverOutput = '';
  serverProcess.stdout.on('data', (data) => {
    serverOutput += data.toString();
    process.stdout.write(data);
  });
  
  serverProcess.stderr.on('data', (data) => {
    serverOutput += data.toString();
    process.stderr.write(data);
  });
  
  // Wait for server to start
  console.log('⏳ Waiting for server to start...');
  const serverReady = await waitForServer();
  
  if (!serverReady) {
    console.log('❌ Server failed to start within timeout period');
    serverProcess.kill();
    process.exit(1);
  }
  
  console.log('✅ Server is running!\\n');
  
  // Test endpoints
  const tests = [
    {
      name: 'Health Check',
      url: `${BASE_URL}/health`,
      method: 'GET'
    },
    {
      name: 'Root Endpoint',
      url: `${BASE_URL}/`,
      method: 'GET'
    },
    {
      name: 'API Info',
      url: `${BASE_URL}/api/info`,
      method: 'GET'
    },
    {
      name: 'API Health',
      url: `${BASE_URL}/api/health`,
      method: 'GET'
    }
  ];
  
  console.log('🔍 Testing endpoints...');
  console.log('----------------------');
  
  const results = [];
  for (const test of tests) {
    console.log(`Testing ${test.name}...`);
    const result = await testEndpoint(test.url, test.method, test.data);
    
    if (result.success) {
      console.log(`✅ ${test.name}: ${result.status}`);
      if (result.data) {
        console.log(`   Response: ${JSON.stringify(result.data, null, 2)}`);
      }
    } else {
      console.log(`❌ ${test.name}: ${result.status} - ${result.error}`);
    }
    
    results.push({ ...test, result });
    console.log();
  }
  
  // Summary
  const passed = results.filter(r => r.result.success).length;
  const total = results.length;
  
  console.log('📊 Test Summary');
  console.log('===============');
  console.log(`Passed: ${passed}/${total}`);
  console.log(`Failed: ${total - passed}/${total}`);
  
  if (passed === total) {
    console.log('🎉 All tests passed! Backend is working correctly.');
  } else {
    console.log('⚠️  Some tests failed. Check the output above for details.');
  }
  
  // Clean up
  console.log('\\n🛑 Stopping server...');
  serverProcess.kill();
  
  // Wait a moment for cleanup
  setTimeout(() => {
    process.exit(passed === total ? 0 : 1);
  }, 1000);
}

// Handle process termination
process.on('SIGINT', () => {
  console.log('\\nTest interrupted by user');
  process.exit(1);
});

process.on('SIGTERM', () => {
  console.log('\\nTest terminated');
  process.exit(1);
});

// Run the tests
runBackendTests().catch(error => {
  console.error('❌ Test execution failed:', error);
  process.exit(1);
});
