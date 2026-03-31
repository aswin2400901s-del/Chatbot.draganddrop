# VSNAP.AI — Visual No-Code Chatbot Builder

A visual, drag-and-drop chatbot builder with AI-powered nodes, RAG knowledge base, analytics, and flow execution engine.

## Tech Stack

| Layer    | Stack                                             |
|----------|---------------------------------------------------|
| Frontend | Angular 19 + TypeScript, TailwindCSS              |
| Backend  | FastAPI, SQLAlchemy (async), Pydantic v2           |
| Database | SQLite (local dev) / PostgreSQL (production)       |
| AI       | OpenAI GPT-4o-mini (optional — mock fallback)      |
| RAG      | ChromaDB with embedding functions                  |

## Quick Start

### Prerequisites

- Python 3.11+
- Node.js 18+ / npm 9+
- Angular CLI (`npm install -g @angular/cli`)

### 1. Backend Setup

```bash
# Create virtual environment
python -m venv .venv

# Activate virtual environment
# Windows:
.venv\Scripts\activate
# macOS/Linux:
source .venv/bin/activate

# Install dependencies
pip install -r backend/requirements.txt

# Start the server (from the root directory)
python backend/app.py
```

### 2. Frontend Setup

```bash
cd frontend
npm install

# Start the development server
npm run dev
```

### 3. Open the App

Navigate to **http://localhost:4200** (Default Angular port, or as specified in terminal)

**Demo Login:** `admin@vsnap.ai` / `password123`

## Project Structure

```
vsanp.ai/
├── .env                    # Root environment variables
├── backend/
│   ├── app.py              # Main entry point for local execution
│   ├── app/
│   │   ├── main.py         # FastAPI app definition & lifespan
│   │   ├── config.py       # Pydantic settings management
│   │   ├── database.py     # Database engine & Base class
│   │   ├── models/         # SQLAlchemy models
│   │   ├── routers/        # API route handlers
│   │   ├── services/       # Core logic (AI, RAG, Flow Engine)
│   │   └── seeds/          # Initial data seeding
│   ├── requirements.txt    # Python dependencies
│   └── vsnap.db            # Local SQLite database
└── frontend/
    ├── src/
    │   ├── main.ts          # Angular entry point
    │   ├── app/             # Application components & services
    │   │   ├── components/  # Feature components (Dashboard, Editor, etc.)
    │   │   ├── services/    # Data & UI services
    │   │   └── app.routes.ts # Frontend routing
    │   └── assets/          # Static assets
    ├── angular.json        # Angular CLI configuration
    └── package.json        # Frontend dependencies & scripts
```

## Environment Variables

| Variable        | Default                                      | Description                    |
|-----------------|----------------------------------------------|--------------------------------|
| `DATABASE_URL`  | `sqlite+aiosqlite:///./vsnap.db`             | Database connection string     |
| `REDIS_URL`     | `memory://`                                  | Redis URL (or `memory://`)     |
| `SECRET_KEY`    | *(set in .env)*                              | JWT signing key                |
| `OPENAI_API_KEY`| *(empty = mock responses)*                   | OpenAI API key                 |
| `VITE_API_URL`  | `http://localhost:8000`                      | Backend URL for frontend       |
