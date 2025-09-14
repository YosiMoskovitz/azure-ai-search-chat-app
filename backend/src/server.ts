import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { config, validateConfig } from '@/config';
import { apiRoutes } from '@/api/routes';

// Validate environment configuration on startup
try {
  validateConfig();
  console.log('✅ Environment configuration validated successfully');
} catch (error) {
  console.error('❌ Environment configuration validation failed:', error);
  process.exit(1);
}

const app = express();

// Trust proxy for proper rate limiting and IP detection
app.set('trust proxy', 1);

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
}));

// CORS configuration
app.use(cors({
  origin: config.cors.allowedOrigins,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.maxRequests,
  message: {
    success: false,
    error: 'Too many requests, please try again later',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

app.use('/api/', limiter);

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request logging middleware (only in development)
if (config.server.nodeEnv === 'development') {
  app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
    next();
  });
}

// Health check endpoint (before rate limiting)
app.get('/health', async (req, res) => {
  res.json({
    success: true,
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
  });
});

// API routes
app.use('/api', apiRoutes);

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Azure AI Search Chat API',
    version: '1.0.0',
    documentation: {
      endpoints: [
        'GET /health - Health check',
        'GET /api/info - API information',
        'GET /api/health - Detailed health check',
        'POST /api/chat - Send chat message',
        'GET /api/conversations/:id - Get conversation',
        'GET /api/conversations?userId=:userId - Get user conversations',
        'POST /api/conversations - Create conversation',
        'DELETE /api/conversations/:id - Delete conversation',
        'POST /api/search - Search knowledge base',
      ],
    },
  });
});

// Global error handler
app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Unhandled error:', err);
  
  res.status(500).json({
    success: false,
    error: 'Internal server error',
    details: config.server.nodeEnv === 'development' ? err.message : undefined,
  });
});

// 404 handler for unmatched routes
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    error: 'Route not found',
    path: req.originalUrl,
    method: req.method,
  });
});

// Graceful shutdown handler
const gracefulShutdown = (signal: string) => {
  console.log(`\n${signal} received. Starting graceful shutdown...`);
  
  // Close HTTP server
  server.close(() => {
    console.log('✅ HTTP server closed');
    
    // Perform cleanup tasks here (close DB connections, etc.)
    setTimeout(() => {
      console.log('✅ Cleanup completed. Exiting process.');
      process.exit(0);
    }, 1000);
  });
  
  // Force shutdown after 30 seconds
  setTimeout(() => {
    console.log('❌ Forced shutdown due to timeout');
    process.exit(1);
  }, 30000);
};

// Start server
const server = app.listen(config.server.port, () => {
  console.log('\n🚀 Azure AI Search Chat API Server Started');
  console.log('=========================================');
  console.log(`📍 Port: ${config.server.port}`);
  console.log(`🌍 Environment: ${config.server.nodeEnv}`);
  console.log(`🔗 Local URL: http://localhost:${config.server.port}`);
  console.log(`📚 API Base: http://localhost:${config.server.port}/api`);
  console.log(`❤️  Health Check: http://localhost:${config.server.port}/health`);
  console.log('=========================================\n');
  
  if (config.app.enableLogging) {
    console.log('📝 Logging enabled');
  }
  
  // Register shutdown handlers
  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  // Optionally exit the process
  // process.exit(1);
});

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  process.exit(1);
});

export default app;
