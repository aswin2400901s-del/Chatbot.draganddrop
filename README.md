# VSNAP.AI — Visual No-Code Chatbot Builder

A visual, drag-and-drop chatbot builder with AI-powered nodes, RAG knowledge base, analytics, and flow execution engine.

## Tech Stack

| Layer    | Stack                                             |
|----------|---------------------------------------------------|
| Frontend | React + TypeScript, Vite, ReactFlow, TailwindCSS  |
| Backend  | FastAPI, SQLAlchemy (async), Pydantic v2           |
| Database | SQLite (local dev) / PostgreSQL (production)       |
| AI       | OpenAI GPT-4o-mini (optional — mock fallback)      |
| RAG      | ChromaDB with embedding functions                  |

## Quick Start

### Prerequisites

- Python 3.11+
- Node.js 18+ / npm 9+

### 1. Backend

```bash
# Create virtual environment
python -m venv .venv
.venv\Scripts\activate      # Windows
# source .venv/bin/activate  # macOS/Linux

# Install dependencies
pip install -r backend/requirements.txt

# Start the server
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --app-dir ./backend
```

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

### 3. Open the App

Navigate to **http://localhost:5173**

**Demo Login:** `admin@vsnap.ai` / `password123`

## Project Structure

```
vsanp.ai/
├── .env                    # Environment variables
├── backend/
│   ├── app/
│   │   ├── main.py         # FastAPI app & lifespan
│   │   ├── config.py       # Settings (Pydantic)
│   │   ├── database.py     # SQLAlchemy engine & session
│   │   ├── auth.py         # JWT & password hashing
│   │   ├── models/         # SQLAlchemy ORM models
│   │   ├── schemas/        # Pydantic request/response schemas
│   │   ├── routers/        # API endpoints
│   │   ├── services/       # Business logic (flow engine, AI, RAG)
│   │   └── seeds/          # Demo data & knowledge base
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── App.tsx          # Root component & routing
    │   ├── main.tsx         # React entry point
    │   ├── components/      # UI components
    │   ├── hooks/           # React Query hooks
    │   ├── lib/             # API client & utilities
    │   ├── stores/          # Zustand state stores
    │   └── types/           # TypeScript interfaces
    └── package.json
```

## Environment Variables

| Variable        | Default                                      | Description                    |
|-----------------|----------------------------------------------|--------------------------------|
| `DATABASE_URL`  | `sqlite+aiosqlite:///./vsnap.db`             | Database connection string     |
| `REDIS_URL`     | `memory://`                                  | Redis URL (or `memory://`)     |
| `SECRET_KEY`    | *(set in .env)*                              | JWT signing key                |
| `OPENAI_API_KEY`| *(empty = mock responses)*                   | OpenAI API key                 |
| `VITE_API_URL`  | `http://localhost:8000`                      | Backend URL for frontend       |
