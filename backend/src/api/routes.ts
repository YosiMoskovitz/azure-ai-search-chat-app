import express from 'express';
import { conversationService } from '@/services/conversationService';
import { 
  validateRequest, 
  validateParams, 
  validateQuery,
  chatRequestSchema,
  conversationQuerySchema,
  searchRequestSchema,
  uuidParamSchema 
} from './validation';

const router = express.Router();

// Chat endpoint - Main endpoint for chat interactions
router.post('/chat', validateRequest(chatRequestSchema), async (req, res) => {
  try {
    const { message, conversationId, userId } = req.body;

    const response = await conversationService.processMessage({
      message,
      conversationId,
      userId,
    });

    res.json({
      success: true,
      data: response,
    });
  } catch (error) {
    console.error('Chat endpoint error:', error);
    res.status(500).json({
      success: false,
      error: 'Unable to process your message',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// Get conversation by ID
router.get('/conversations/:id', validateParams(uuidParamSchema), async (req, res) => {
  try {
    const { id } = req.params;

    const conversation = await conversationService.getConversation(id);

    if (!conversation) {
      return res.status(404).json({
        success: false,
        error: 'Conversation not found',
      });
    }

    res.json({
      success: true,
      data: conversation,
    });
  } catch (error) {
    console.error('Get conversation error:', error);
    res.status(500).json({
      success: false,
      error: 'Unable to retrieve conversation',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// Get conversations for a user
router.get('/conversations', validateQuery(conversationQuerySchema), async (req, res) => {
  try {
    const { userId, limit } = req.query;

    if (!userId) {
      return res.status(400).json({
        success: false,
        error: 'User ID is required',
      });
    }

    const conversations = await conversationService.getUserConversations(
      userId as string,
      parseInt(limit as string) || 10
    );

    res.json({
      success: true,
      data: conversations,
    });
  } catch (error) {
    console.error('Get user conversations error:', error);
    res.status(500).json({
      success: false,
      error: 'Unable to retrieve conversations',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// Create new conversation
router.post('/conversations', async (req, res) => {
  try {
    const { userId } = req.body;

    const conversation = await conversationService.createConversation(userId);

    res.status(201).json({
      success: true,
      data: conversation,
    });
  } catch (error) {
    console.error('Create conversation error:', error);
    res.status(500).json({
      success: false,
      error: 'Unable to create conversation',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// Delete conversation
router.delete('/conversations/:id', validateParams(uuidParamSchema), async (req, res) => {
  try {
    const { id } = req.params;

    const deleted = await conversationService.deleteConversation(id);

    if (!deleted) {
      return res.status(404).json({
        success: false,
        error: 'Conversation not found or already deleted',
      });
    }

    res.json({
      success: true,
      message: 'Conversation deleted successfully',
    });
  } catch (error) {
    console.error('Delete conversation error:', error);
    res.status(500).json({
      success: false,
      error: 'Unable to delete conversation',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// Get conversation summary
router.get('/conversations/:id/summary', validateParams(uuidParamSchema), async (req, res) => {
  try {
    const { id } = req.params;

    const summary = await conversationService.generateConversationSummary(id);

    if (!summary) {
      return res.status(404).json({
        success: false,
        error: 'Conversation not found or has no content to summarize',
      });
    }

    res.json({
      success: true,
      data: { summary },
    });
  } catch (error) {
    console.error('Get conversation summary error:', error);
    res.status(500).json({
      success: false,
      error: 'Unable to generate conversation summary',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// Search knowledge base directly
router.post('/search', validateRequest(searchRequestSchema), async (req, res) => {
  try {
    const { query, limit } = req.body;

    const results = await conversationService.searchKnowledgeBase(query, limit || 5);

    res.json({
      success: true,
      data: {
        query,
        results,
        count: results.length,
      },
    });
  } catch (error) {
    console.error('Search endpoint error:', error);
    res.status(500).json({
      success: false,
      error: 'Unable to search knowledge base',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// Health check endpoint
router.get('/health', async (req, res) => {
  try {
    const serviceStatus = await conversationService.validateServices();

    const overallHealth = serviceStatus.allServicesReady ? 'healthy' : 'unhealthy';
    const statusCode = serviceStatus.allServicesReady ? 200 : 503;

    res.status(statusCode).json({
      success: true,
      status: overallHealth,
      timestamp: new Date().toISOString(),
      services: serviceStatus,
    });
  } catch (error) {
    console.error('Health check error:', error);
    res.status(503).json({
      success: false,
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: 'Unable to check service health',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// System info endpoint (basic info, no sensitive data)
router.get('/info', (req, res) => {
  res.json({
    success: true,
    data: {
      name: 'Azure AI Search Chat API',
      version: '1.0.0',
      description: 'Chat API powered by Azure AI Search and OpenAI',
      timestamp: new Date().toISOString(),
      features: [
        'Hybrid search (vector + semantic)',
        'Conversation persistence',
        'Professional response formatting',
        'Citation tracking',
      ],
    },
  });
});

// Cleanup endpoint (for maintenance)
router.post('/admin/cleanup', async (req, res) => {
  try {
    const cleanedCount = await conversationService.cleanupOldConversations();

    res.json({
      success: true,
      message: `Successfully cleaned up ${cleanedCount} old conversations`,
      data: { cleanedCount },
    });
  } catch (error) {
    console.error('Cleanup endpoint error:', error);
    res.status(500).json({
      success: false,
      error: 'Unable to perform cleanup',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// Error handling middleware for unmatched routes
router.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    error: 'Endpoint not found',
    availableEndpoints: [
      'POST /api/chat',
      'GET /api/conversations/:id',
      'GET /api/conversations?userId=<userId>',
      'POST /api/conversations',
      'DELETE /api/conversations/:id',
      'GET /api/conversations/:id/summary',
      'POST /api/search',
      'GET /api/health',
      'GET /api/info',
      'POST /api/admin/cleanup',
    ],
  });
});

export { router as apiRoutes };
