import { useState, useRef, useEffect } from 'react';
import { Send, Loader, Plus } from 'lucide-react';
import MessageList from './MessageList';
import CitationPanel from './CitationPanel';
import { apiClient } from '../services/api';
import type { ChatMessage, Citation } from '../services/api';

const ChatInterface: React.FC = () => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [citations, setCitations] = useState<Citation[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const userId = 'demo-user'; // In a real app, this would come from authentication

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [inputValue]);

  // Scroll to bottom when messages update
  useEffect(() => {
    const messageContainer = document.querySelector('.message-list-container');
    if (messageContainer) {
      messageContainer.scrollTop = messageContainer.scrollHeight;
    }
  }, [messages]);

  const handleSendMessage = async () => {
    if (!inputValue.trim() || isLoading) return;

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: inputValue.trim(),
      timestamp: new Date().toISOString(),
    };

    // Add user message immediately
    setMessages(prev => [...prev, userMessage]);
    setInputValue('');
    setIsLoading(true);
    setError(null);

    try {
      const response = await apiClient.sendMessage({
        message: userMessage.content,
        conversationId: conversationId || undefined,
        userId,
      });

      if (response.success && response.data) {
        const assistantMessage: ChatMessage = {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: response.data.answer,
          timestamp: new Date().toISOString(),
        };

        setMessages(prev => [...prev, assistantMessage]);
        setCitations(response.data.citations);
        
        // Update conversation ID if this is a new conversation
        if (!conversationId) {
          setConversationId(response.data.conversationId);
        }
      } else {
        throw new Error(response.error || 'Failed to send message');
      }
    } catch (error) {
      console.error('Error sending message:', error);
      setError(error instanceof Error ? error.message : 'Failed to send message');
      
      // Add error message to chat
      const errorMessage: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: 'I apologize, but I encountered an error processing your message. Please try again.',
        timestamp: new Date().toISOString(),
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const startNewConversation = () => {
    setMessages([]);
    setCitations([]);
    setConversationId(null);
    setError(null);
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  };

  return (
    <div className="chat-interface">
      {/* Welcome message for empty chat */}
      {messages.length === 0 && (
        <div className="welcome-message">
          <div className="welcome-content">
            <h2>Welcome to Azure AI Search Chat</h2>
            <p>Ask me anything about the information in the knowledge base. I'll search through the data and provide you with accurate, professional responses based only on the available information.</p>
            
            <div className="example-questions">
              <h3>Example questions:</h3>
              <div className="question-buttons">
                <button 
                  className="question-button"
                  onClick={() => setInputValue('What products or services are available?')}
                >
                  What products or services are available?
                </button>
                <button 
                  className="question-button"
                  onClick={() => setInputValue('How do I get started?')}
                >
                  How do I get started?
                </button>
                <button 
                  className="question-button"
                  onClick={() => setInputValue('What are the main features?')}
                >
                  What are the main features?
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Chat messages */}
      {messages.length > 0 && (
        <div className="chat-content">
          <div className="messages-section">
            <div className="messages-header">
              <h3>Conversation</h3>
              <button 
                className="new-chat-button"
                onClick={startNewConversation}
                title="Start new conversation"
              >
                <Plus size={16} />
                New Chat
              </button>
            </div>
            
            <MessageList messages={messages} isLoading={isLoading} />
          </div>

          {/* Citations panel */}
          {citations.length > 0 && (
            <div className="citations-section">
              <CitationPanel citations={citations} />
            </div>
          )}
        </div>
      )}

      {/* Error display */}
      {error && (
        <div className="error-message">
          <p>Error: {error}</p>
          <button onClick={() => setError(null)}>Dismiss</button>
        </div>
      )}

      {/* Input area */}
      <div className="input-area">
        <div className="input-container">
          <textarea
            ref={textareaRef}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Ask a question about the knowledge base..."
            className="message-input"
            disabled={isLoading}
            rows={1}
          />
          
          <button
            onClick={handleSendMessage}
            disabled={!inputValue.trim() || isLoading}
            className="send-button"
            title="Send message"
          >
            {isLoading ? (
              <Loader className="spin" size={20} />
            ) : (
              <Send size={20} />
            )}
          </button>
        </div>
        
        {inputValue.length > 0 && (
          <div className="input-hint">
            Press Enter to send • Shift+Enter for new line
          </div>
        )}
      </div>
    </div>
  );
};

export default ChatInterface;
