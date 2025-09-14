# Azure AI Search Chat Application

A complete chat application that integrates with Azure AI Search to provide intelligent responses based on your knowledge base. The application uses OpenAI for natural language processing and Cosmos DB for conversation persistence.

## 🤖 Built with Warp AI

This project was developed entirely using **Warp Terminal's AI Agent Mode**. From initial project setup to Azure service integrations, bug fixes, and deployment - every line of code, configuration, and documentation was created through AI-powered development in the terminal.

**What Warp AI Agent Mode helped accomplish:**
- 🏗️ **Full-stack architecture design** - Backend API with Express.js and React frontend
- ⚙️ **Azure services integration** - AI Search, OpenAI, and Cosmos DB connectivity
- 🐛 **Debugging and troubleshooting** - TypeScript compilation errors, API issues, and service connectivity
- 📁 **Project structure and organization** - Clean, maintainable codebase with proper separation of concerns
- 🔧 **Development tooling setup** - Vite configuration, ESLint, TypeScript, and build processes
- 📚 **Comprehensive documentation** - API documentation, setup guides, and troubleshooting
- 🧪 **Testing utilities** - Backend service tests, frontend integration tests, and automation scripts
- 🚀 **Version control and deployment** - Git setup, GitHub integration, and deployment preparation

Experience the future of AI-assisted development with [Warp Terminal](https://www.warp.dev/).

## 🚀 Features

- **Hybrid Search**: Combines vector search and semantic search using Azure AI Search
- **Professional Responses**: AI responses are rephrased in a professional, human-like manner
- **Grounded Answers**: Responses are based **only** on information found in the Azure AI Search index
- **Conversation Management**: Persistent conversation history with Cosmos DB
- **Citation Tracking**: Full transparency with source citations for all responses
- **Modern UI**: Clean, responsive React interface with TypeScript
- **Real-time Health Monitoring**: Service status indicators and health checks
- **Rate Limiting**: Built-in protection against API abuse
- **Error Handling**: Comprehensive error handling and validation

## 🏗️ Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│                 │    │                 │    │                 │
│   React + TS    │────│  Express API    │────│  Azure Services │
│   Frontend      │    │   Backend       │    │                 │
│                 │    │                 │    │                 │
└─────────────────┘    └─────────────────┘    └─────────────────┘
                              │
                              ├── Azure AI Search (Vector + Semantic)
                              ├── OpenAI GPT-4
                              └── Azure Cosmos DB
```

## 📋 Prerequisites

- **Node.js** 18+ and npm
- **Azure Subscription** with the following services:
  - Azure AI Search (with semantic search enabled)
  - Azure OpenAI Service
  - Azure Cosmos DB
- **Git** for version control

## 🛠️ Installation

### 1. Clone the Repository

```bash
git clone <repository-url>
cd azure-ai-search-chat-app
```

### 2. Backend Setup

```bash
cd backend
npm install
```

#### Environment Configuration

Create a `.env` file in the `backend` directory:

```bash
cp .env.example .env
```

Update the `.env` file with your Azure service credentials:

```env
# Server Configuration
PORT=3000
NODE_ENV=development

# Azure AI Search Configuration
AZURE_AI_SEARCH_ENDPOINT=https://your-search-service.search.windows.net
AZURE_AI_SEARCH_API_KEY=your-search-api-key
AZURE_AI_SEARCH_INDEX_NAME=your-search-index

# OpenAI Configuration
OPENAI_API_KEY=your-openai-api-key
OPENAI_MODEL=gpt-4
OPENAI_MAX_TOKENS=1000
OPENAI_TEMPERATURE=0.7

# Azure Cosmos DB Configuration
COSMOS_DB_ENDPOINT=https://your-cosmos-account.documents.azure.com:443/
COSMOS_DB_KEY=your-cosmos-primary-key
COSMOS_DB_DATABASE_NAME=chatapp
COSMOS_DB_CONTAINER_NAME=conversations

# Application Configuration
MAX_CONVERSATION_HISTORY=10
CONVERSATION_TIMEOUT_MINUTES=30
ENABLE_LOGGING=true

# Rate Limiting
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX_REQUESTS=100

# CORS Configuration
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:5173
```

### 3. Frontend Setup

```bash
cd ../frontend
npm install
```

Create a `.env` file in the `frontend` directory:

```bash
cp .env.example .env
```

Update the frontend environment variables:

```env
# Frontend Environment Variables
VITE_API_BASE_URL=http://localhost:3000/api
VITE_APP_NAME=Azure AI Search Chat
VITE_APP_VERSION=1.0.0
```

## 🚀 Running the Application

### Development Mode

#### Start the Backend

```bash
cd backend
npm run dev
```

The backend will be available at: `http://localhost:3000`

#### Start the Frontend

```bash
cd frontend
npm run dev
```

The frontend will be available at: `http://localhost:5173`

### Production Mode

#### Backend

```bash
cd backend
npm run build
npm start
```

#### Frontend

```bash
cd frontend
npm run build
npm run preview
```

## 📚 API Documentation

### Base URL
```
http://localhost:3000/api
```

### Endpoints

#### Chat
- **POST** `/chat` - Send a chat message
- **GET** `/conversations/:id` - Get conversation by ID
- **GET** `/conversations?userId={userId}` - Get user conversations
- **POST** `/conversations` - Create new conversation
- **DELETE** `/conversations/:id` - Delete conversation
- **GET** `/conversations/:id/summary` - Get conversation summary

#### Search
- **POST** `/search` - Search knowledge base directly

#### System
- **GET** `/health` - Health check with service status
- **GET** `/info` - API information
- **POST** `/admin/cleanup` - Cleanup old conversations

### Request/Response Examples

#### Send Chat Message

```bash
curl -X POST http://localhost:3000/api/chat \
  -H "Content-Type: application/json" \
  -d '{
    "message": "What are the main features of this product?",
    "conversationId": "optional-conversation-id",
    "userId": "user-123"
  }'
```

**Response:**
```json
{
  "success": true,
  "data": {
    "answer": "Based on the available documentation, the main features include...",
    "citations": [
      {
        "id": "doc-1",
        "title": "Product Features",
        "source": "documentation.pdf",
        "chunk": "Relevant text chunk...",
        "score": 0.85,
        "url": "https://example.com/doc.pdf"
      }
    ],
    "conversationId": "conversation-uuid"
  }
}
```

#### Health Check

```bash
curl http://localhost:3000/api/health
```

**Response:**
```json
{
  "success": true,
  "status": "healthy",
  "timestamp": "2024-01-20T10:30:00.000Z",
  "services": {
    "azureAISearch": true,
    "openAI": true,
    "cosmosDB": true,
    "allServicesReady": true
  }
}
```

## ⚙️ Configuration

### Azure AI Search Setup

1. **Create Search Service**: Set up Azure AI Search with semantic search enabled
2. **Create Index**: Design your search index with vector fields for hybrid search
3. **Configure Semantic**: Set up semantic search configuration
4. **Upload Data**: Index your documents and content

**Example Index Schema:**
```json
{
  "name": "knowledge-base",
  "fields": [
    {
      "name": "id",
      "type": "Edm.String",
      "key": true
    },
    {
      "name": "content",
      "type": "Edm.String",
      "searchable": true,
      "analyzer": "standard.lucene"
    },
    {
      "name": "content_vector",
      "type": "Collection(Edm.Single)",
      "searchable": true,
      "vectorSearchDimensions": 1536,
      "vectorSearchConfiguration": "default"
    },
    {
      "name": "title",
      "type": "Edm.String",
      "searchable": true
    },
    {
      "name": "source",
      "type": "Edm.String",
      "filterable": true
    }
  ]
}
```

### OpenAI Configuration

1. **Create Resource**: Set up Azure OpenAI Service
2. **Deploy Model**: Deploy GPT-4 model
3. **Get API Key**: Copy the API key and endpoint

### Cosmos DB Configuration

1. **Create Account**: Set up Azure Cosmos DB account
2. **Create Database**: Create database named `chatapp`
3. **Create Container**: Create container named `conversations` with partition key `/id`

## 🔧 Development

### Project Structure

```
├── backend/                 # Node.js/Express API
│   ├── src/
│   │   ├── api/            # API routes and validation
│   │   ├── config/         # Configuration management
│   │   ├── services/       # Business logic services
│   │   ├── types/          # TypeScript type definitions
│   │   ├── utils/          # Utility functions
│   │   └── server.ts       # Main server file
│   ├── package.json
│   └── tsconfig.json
├── frontend/               # React/TypeScript UI
│   ├── src/
│   │   ├── components/     # React components
│   │   ├── services/       # API client services
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── package.json
│   └── vite.config.ts
└── README.md
```

### Available Scripts

#### Backend
- `npm run dev` - Start development server with hot reload
- `npm run build` - Build for production
- `npm start` - Start production server
- `npm run lint` - Run ESLint
- `npm test` - Run tests

#### Frontend
- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run preview` - Preview production build
- `npm run lint` - Run ESLint

### Environment Variables Reference

#### Backend Environment Variables

| Variable | Description | Required | Default |
|----------|-------------|----------|---------|
| `PORT` | Server port | No | `3000` |
| `NODE_ENV` | Environment | No | `development` |
| `AZURE_AI_SEARCH_ENDPOINT` | Azure AI Search endpoint | Yes | - |
| `AZURE_AI_SEARCH_API_KEY` | Azure AI Search API key | Yes | - |
| `AZURE_AI_SEARCH_INDEX_NAME` | Search index name | Yes | - |
| `OPENAI_API_KEY` | OpenAI API key | Yes | - |
| `OPENAI_MODEL` | OpenAI model name | No | `gpt-4` |
| `COSMOS_DB_ENDPOINT` | Cosmos DB endpoint | Yes | - |
| `COSMOS_DB_KEY` | Cosmos DB key | Yes | - |

## 🚢 Deployment

### Azure Deployment

#### Backend (Azure App Service)

1. **Create App Service**: Create Node.js App Service
2. **Configure Environment**: Set environment variables in App Service
3. **Deploy Code**: Use GitHub Actions or Azure CLI

```bash
# Using Azure CLI
az webapp up --sku B1 --name your-app-name
```

#### Frontend (Azure Static Web Apps)

1. **Create Static Web App**: Connect to your GitHub repository
2. **Configure Build**: Set build folder to `dist`
3. **Set Environment Variables**: Configure Vite environment variables

### Docker Deployment

#### Backend Dockerfile

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY dist/ ./dist/
EXPOSE 3000
CMD ["node", "dist/server.js"]
```

#### Frontend Dockerfile

```dockerfile
FROM node:18-alpine as builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/nginx.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

## 🔍 Troubleshooting

### Common Issues

#### Backend Won't Start
- Verify all environment variables are set
- Check Azure service connectivity
- Ensure ports are available

#### Frontend Can't Connect to Backend
- Verify `VITE_API_BASE_URL` is correct
- Check CORS configuration
- Ensure backend is running

#### Search Not Working
- Verify Azure AI Search index exists and has data
- Check search service tier supports semantic search
- Validate API key permissions

#### OpenAI Errors
- Verify API key is valid and active
- Check model deployment status
- Ensure sufficient quota

#### Cosmos DB Connection Issues
- Verify connection string format
- Check firewall settings
- Validate permissions

### Health Check

Use the health endpoint to diagnose issues:

```bash
curl http://localhost:3000/api/health
```

This will show the status of all connected services.

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📞 Support

For support and questions:
- Create an issue in this repository
- Check the troubleshooting section above
- Review Azure service documentation

## 🎯 Next Steps

- Add user authentication and authorization
- Implement conversation templates
- Add support for file uploads
- Create admin dashboard
- Add conversation analytics
- Implement caching layer
- Add multi-language support

---

**Note**: Remember to replace placeholder values in environment files with your actual Azure service credentials before running the application.
