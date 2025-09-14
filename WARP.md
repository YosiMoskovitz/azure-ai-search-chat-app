# WARP.md

This file provides guidance to WARP (warp.dev) when working with code in this repository.

## Overview

This is a TypeScript-based full-stack chat application that integrates Azure AI Search with OpenAI to provide intelligent, grounded responses from a knowledge base. The application features hybrid search (vector + semantic), conversation persistence via Cosmos DB, and a professional React frontend.

## Architecture

**Backend**: Node.js/Express API with TypeScript
- Azure AI Search integration for hybrid search (vector + semantic)
- OpenAI GPT-4 for response generation with strict grounding
- Azure Cosmos DB for conversation persistence
- Rate limiting, CORS, security middleware

**Frontend**: React + TypeScript with Vite
- TanStack Query for state management
- Real-time health monitoring
- Professional chat interface with citation display

## Key Development Commands

### Backend Commands
```bash
# Development
cd backend
npm run dev                    # Start development server with hot reload (port 3000)

# Building and Production
npm run build                  # TypeScript compilation to dist/
npm start                      # Run production build

# Code Quality
npm run lint                   # ESLint checks
npm run lint:fix              # Auto-fix linting issues
npm test                       # Run Jest tests
```

### Frontend Commands
```bash
# Development  
cd frontend
npm run dev                    # Start Vite dev server (port 5173)

# Building and Production
npm run build                  # Build for production (outputs to dist/)
npm run preview               # Preview production build

# Code Quality
npm run lint                  # ESLint checks
```

### Running a Single Test (Backend)
```bash
cd backend
# By test name pattern
npm test -- -t "should handle empty results"

# By file path
npx jest src/services/openAIService.test.ts
```

### Development Workflow
```bash
# Start both services for development
# Terminal 1 - Backend:
cd backend && npm run dev

# Terminal 2 - Frontend:  
cd frontend && npm run dev
```

## Environment Setup

### Required Azure Services
- **Azure AI Search**: Semantic search enabled, hybrid search index
- **Azure OpenAI**: GPT-4 deployment  
- **Azure Cosmos DB**: Database and container for conversations

### Environment Files
Create `.env` files from `.env.example` in both `backend/` and `frontend/` directories.

**Critical Backend Variables:**
- `AZURE_AI_SEARCH_ENDPOINT`, `AZURE_AI_SEARCH_API_KEY`, `AZURE_AI_SEARCH_INDEX_NAME`
- `OPENAI_API_KEY`, `OPENAI_MODEL` (default: gpt-4)
- `COSMOS_DB_ENDPOINT`, `COSMOS_DB_KEY`

## Code Architecture

### Backend Structure
- `src/server.ts`: Main Express server with security, CORS, rate limiting
- `src/api/routes.ts`: All REST API endpoints with validation
- `src/services/`: Core business logic
  - `azureAISearchService.ts`: Hybrid search implementation
  - `openAIService.ts`: Response generation with strict grounding
  - `conversationService.ts`: Orchestrates chat flow
  - `cosmosDbService.ts`: Database operations
- `src/config/index.ts`: Environment configuration with validation
- `src/types/index.ts`: Shared TypeScript interfaces

Notes:
- Path aliases are configured in `backend/tsconfig.json` (e.g., `@/services/...`, `@/config/...`). Use these imports consistently across backend files.
- Dev entrypoint: `src/server.ts` (via `npm run dev`). Prod entrypoint: `dist/index.js` (built from TypeScript).

### Frontend Structure  
- `src/App.tsx`: Main app with health monitoring
- `src/components/ChatInterface.tsx`: Core chat functionality
- `src/services/api.ts`: API client with type-safe methods
- Components are modular: `MessageList`, `CitationPanel`

## Key Concepts

### Response Grounding
The application enforces strict grounding - responses MUST only use information from Azure AI Search results. OpenAI system prompts explicitly prevent hallucination.

### Hybrid Search Strategy
1. Vector search for semantic similarity
2. Semantic search for contextual understanding
3. Combined scoring for optimal relevance
4. Extractive chunks with relevance scoring

### Conversation Flow
1. User message → Azure AI Search → OpenAI → Response
2. All conversations persisted in Cosmos DB
3. Citation tracking for transparency
4. Professional response formatting

## API Endpoints

### Core Chat
- `POST /api/chat` - Send message, get grounded response
- `GET /api/conversations/:id` - Retrieve conversation
- `POST /api/search` - Direct knowledge base search

### Health & Admin
- `GET /api/health` - Service status monitoring  
- `POST /api/admin/cleanup` - Cleanup old conversations

## Development Notes

### Testing Strategy
- Use `/api/health` endpoint to verify all services are connected
- Test with real Azure Search index data for meaningful responses
- Monitor console logs for service connection issues

### Debugging
- Backend logs service status on startup
- Frontend shows health status indicators
- Use `NODE_ENV=development` for detailed error messages

### Performance Considerations
- Rate limiting: 100 requests/minute by default
- Conversation history limited to prevent token overflow
- Vector search with exhaustive=true for accuracy

### Security Features
- Helmet.js for security headers
- CORS configuration for allowed origins  
- Request validation with Joi schemas
- Environment variable validation on startup

## Common Development Tasks

### Adding New Search Features
1. Extend `azureAISearchService.ts` with new search methods
2. Update `Citation` interface in `types/index.ts` if needed
3. Modify frontend API client and UI components

### Modifying Response Generation
1. Update system prompts in `openAIService.ts`
2. Adjust grounding validation logic
3. Test with various query types

### Database Schema Changes
1. Update interfaces in `types/index.ts`
2. Modify Cosmos DB service methods
3. Handle migration if needed

## Deployment

### Azure App Service (Backend)
- Set environment variables in App Service configuration
- Use `npm run build && npm start` for production

### Azure Static Web Apps (Frontend)  
- Build command: `npm run build`
- Output directory: `dist`
- Set `VITE_API_BASE_URL` to production backend URL

The application is designed for Azure cloud deployment but can run locally with proper service credentials.
