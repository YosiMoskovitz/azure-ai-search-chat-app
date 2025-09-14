import { useState, useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MessageSquare, Settings, AlertCircle } from 'lucide-react';
import ChatInterface from './components/ChatInterface';
import { apiClient } from './services/api';
import type { HealthStatus } from './services/api';
import './App.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
    },
  },
});

function App() {
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [healthLoading, setHealthLoading] = useState(true);

  useEffect(() => {
    const checkHealth = async () => {
      try {
        const response = await apiClient.getHealth();
        console.log('Full health response object:', response);
        if (response.success) {
          console.log('Setting health state:', response);
          setHealth(response as unknown as HealthStatus);
          setTimeout(() => {
            console.log('Health state after setHealth:', health);
          }, 100);
        }
      } catch (error) {
        console.error('Health check failed:', error);
      } finally {
        setHealthLoading(false);
      }
    };

    checkHealth();

    // Check health every 5 minutes
    const interval = setInterval(checkHealth, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  const isHealthy = health?.services?.allServicesReady ?? false;

  console.log('isHealthy:', isHealthy, 'health:', health);
  return (
    <QueryClientProvider client={queryClient}>
      <div className="app">
        {/* Header */}
        <header className="app-header">
          <div className="header-content">
            <div className="logo">
              <MessageSquare className="logo-icon" />
              <h1>Azure AI Search Chat</h1>
            </div>
            
            <div className="header-status">
              {healthLoading ? (
                <div className="status-indicator loading">
                  <div className="spinner" />
                  <span>Checking services...</span>
                </div>
              ) : (
                <div className={`status-indicator ${isHealthy ? 'healthy' : 'unhealthy'}`}>
                  {isHealthy ? (
                    <>
                      <div className="status-dot healthy" />
                      <span>All services ready</span>
                    </>
                  ) : (
                    <>
                      <AlertCircle className="status-icon" />
                      <span>Service issues detected</span>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="main-content">
          {healthLoading ? (
            <div className="status-indicator loading">
              <div className="spinner" />
              <span>Checking services...</span>
            </div>
          ) : isHealthy ? (
            <ChatInterface />
          ) : (
            <div className="error-state">
              <AlertCircle className="error-icon" />
              <h2>Service Unavailable</h2>
              <p>Some backend services are currently unavailable. Please try again later.</p>
              <div className="service-status">
                <h3>Service Status:</h3>
                <ul>
                  <li className={health?.services.azureAISearch ? 'healthy' : 'unhealthy'}>
                    Azure AI Search: {health?.services.azureAISearch ? '✓' : '✗'}
                  </li>
                  <li className={health?.services.openAI ? 'healthy' : 'unhealthy'}>
                    OpenAI: {health?.services.openAI ? '✓' : '✗'}
                  </li>
                  <li className={health?.services.cosmosDB ? 'healthy' : 'unhealthy'}>
                    Cosmos DB: {health?.services.cosmosDB ? '✓' : '✗'}
                  </li>
                </ul>
              </div>
            </div>
          )}
        </main>
      </div>
    </QueryClientProvider>
  );
}

export default App;
