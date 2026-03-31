# VSNAP.AI — Project Architecture & Flow Walkthrough

A **visual, no-code chatbot builder** that lets users design conversation flows via a drag-and-drop editor, execute them with AI integration, and deploy them as embeddable widgets.

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | Angular 19, TypeScript, TailwindCSS |
| **Backend** | FastAPI (Python), SQLAlchemy (async), Pydantic v2 |
| **Database** | SQLite (dev) / PostgreSQL (prod) |
| **AI** | OpenAI GPT-4o-mini (with mock fallback) |
| **RAG** | Keyword-based search on `KnowledgeItem` table (ChromaDB planned) |
| **State** | Redis / in-memory for chat sessions |

---

## High-Level Architecture

```mermaid
graph TB
    subgraph Frontend["Angular 19 SPA"]
        Login --> AppShell
        AppShell --> Sidebar
        AppShell --> Dashboard
        AppShell --> Editor["Drag-Drop Editor"]
        AppShell --> Analytics
        AppShell --> KB["Knowledge Base"]
        AppShell --> Sandbox["Chat Sandbox"]
        AppShell --> Embed
        AppShell --> Settings
    end

    subgraph Backend["FastAPI Backend"]
        AuthRouter["/api/auth"]
        FlowRouter["/api/flows"]
        ExecRouter["/api/execute"]
        AnalRouter["/api/analytics"]
        KBRouter["/api/knowledge"]
        OAuthRouter["/api/oauth"]
    end

    subgraph Services
        FlowEngine["Flow Engine"]
        AIService["AI Service"]
        RAGService["RAG Service"]
        AnalService["Analytics Service"]
    end

    subgraph Storage
        SQLite[(SQLite / PostgreSQL)]
        Redis[(Redis / Memory)]
    end

    Frontend -->|HTTP/JSON| Backend
    ExecRouter --> FlowEngine
    FlowEngine --> AIService
    FlowEngine --> RAGService
    ExecRouter --> AnalService
    FlowEngine --> Redis
    Backend --> SQLite
```

---

## Application Flow (End-to-End)

### 1. Authentication
- User visits the app → [LoginComponent](file:///c:/Users/Homes247/Desktop/vsanp.ai/frontend/src/app/components/login/login.component.ts) is shown
- Credentials sent to `POST /api/auth/login` → [auth.py router](file:///c:/Users/Homes247/Desktop/vsanp.ai/backend/app/routers/auth.py)
- Backend verifies password (bcrypt), returns JWT token → stored in `localStorage`
- [AuthService](file:///c:/Users/Homes247/Desktop/vsanp.ai/frontend/src/app/services/auth.service.ts) sets `isAuthenticated` signal → app shell renders

### 2. Dashboard & Flow Management
- [DashboardComponent](file:///c:/Users/Homes247/Desktop/vsanp.ai/frontend/src/app/components/dashboard) lists user's flows
- CRUD operations via `GET/POST/PUT/DELETE /api/flows` → [flows.py router](file:///c:/Users/Homes247/Desktop/vsanp.ai/backend/app/routers/flows.py)
- Flows stored in [flows](file:///c:/Users/Homes247/Desktop/vsanp.ai/backend/app/routers/flows.py#15-19) table with `flow_data` JSON column (nodes + edges)
- Supports **duplicate**, **publish**, and **templates**

### 3. Flow Editor (Core Feature)
- [EditorComponent](file:///c:/Users/Homes247/Desktop/vsanp.ai/frontend/src/app/components/editor) — custom drag-and-drop canvas
- [FlowService](file:///c:/Users/Homes247/Desktop/vsanp.ai/frontend/src/app/services/flow.service.ts) manages all editor state via Angular signals:
  - [nodes](file:///c:/Users/Homes247/Desktop/vsanp.ai/backend/app/services/flow_engine.py#130-139) / `edges` — the graph data
  - Undo/Redo stack (50 levels)
  - Clipboard (copy/paste with ID remapping)
  - Multi-select (Shift+click, box selection)
  - Version history (localStorage snapshots)
  - Flow validation (checks for start/end nodes, disconnected nodes, empty prompts)
  - Import/export as JSON

**13 Node Types** available for building flows:

| Node Type | Purpose |
|---|---|
| `startNode` | Entry point |
| `messageNode` | Send a bot message (with `{{variable}}` interpolation) |
| `quickRepliesNode` | Buttons for user to choose from |
| `userInputNode` | Free-text input prompt |
| `conditionNode` | Branch (true/false) based on variable comparison |
| `aiAgentNode` | GPT-4o-mini conversation with custom system prompt |
| `aiTriageNode` | Classify urgency/category using AI + RAG context |
| `sentimentNode` | Keyword-based sentiment analysis → route by positive/negative/neutral |
| `smartRouterNode` | AI-powered department routing |
| `bookingNode` | Show appointment slots (mock) |
| `databaseRecordNode` | Look up mock database record |
| `apiWebhookNode` | Make external HTTP calls (`GET`/`POST`) |
| `endNode` | Terminate flow with closing message |

### 4. Flow Execution Engine
The core runtime — [flow_engine.py](file:///c:/Users/Homes247/Desktop/vsanp.ai/backend/app/services/flow_engine.py):

```mermaid
graph LR
    A[User sends message] --> B[POST /api/execute/:flow_id]
    B --> C[Load session state from Redis]
    C --> D{Waiting for input?}
    D -->|Yes| E[Capture input into variable]
    D -->|No| F[Find current node]
    E --> F
    F --> G[Execute node handler]
    G --> H{Node result}
    H -->|wait_for_input| I[Pause & return messages]
    H -->|is_complete| J[End flow]
    H -->|next_handle| K[Follow edge to next node]
    K --> F
    I --> L[Save state to Redis]
    J --> L
    L --> M[Track analytics]
    M --> N[Return response]
```

**Key mechanics:**
- Session state stored in Redis with 2-hour TTL
- Graph traversal via adjacency list built from edges
- Variable interpolation in messages: `{{user_name}}` → actual value
- Max 20 steps per execution call to prevent infinite loops
- Public execution via publish tokens (no auth needed)

### 5. AI Integration
[ai_service.py](file:///c:/Users/Homes247/Desktop/vsanp.ai/backend/app/services/ai_service.py):
- If `OPENAI_API_KEY` is set → calls GPT-4o-mini with conversation history
- If no key → returns **context-aware mock responses** (triage, routing, products, etc.)
- Graceful error handling for rate limits, invalid keys

### 6. RAG Knowledge Base
- Users upload documents via [knowledge.py router](file:///c:/Users/Homes247/Desktop/vsanp.ai/backend/app/routers/knowledge.py)
- Stored as `KnowledgeItem` records in DB
- [RAGService](file:///c:/Users/Homes247/Desktop/vsanp.ai/backend/app/services/rag_service.py) does keyword-based search (simple scoring)
- Used by `aiTriageNode` to provide context to AI classifications

### 7. Analytics
- Every flow execution is tracked: session ID, message count, completion status, transcript
- [Analytics router](file:///c:/Users/Homes247/Desktop/vsanp.ai/backend/app/routers/analytics.py) serves aggregated data
- Frontend [AnalyticsComponent](file:///c:/Users/Homes247/Desktop/vsanp.ai/frontend/src/app/components/analytics) displays dashboards

### 8. Embedding & Publishing
- Flows can be **published** with a unique token (`POST /api/flows/:id/publish`)
- Public execution via `POST /api/execute/public/:publish_token` — no auth required
- [EmbedComponent](file:///c:/Users/Homes247/Desktop/vsanp.ai/frontend/src/app/components/embed) generates embed code for websites

---

## Frontend Navigation

[UiService](file:///c:/Users/Homes247/Desktop/vsanp.ai/frontend/src/app/services/ui.service.ts) manages view state with signals (no Angular Router):

```
Login → App Shell
           ├── Dashboard (flow list + templates)
           ├── Editor (drag-drop canvas)
           ├── Analytics (usage charts)
           ├── Variables
           ├── Logs
           ├── Knowledge Base
           ├── Embed (code generator)
           └── Settings
```

Theme (light/dark) and view state persist to `localStorage`.

---

## Data Model

```mermaid
erDiagram
    User ||--o{ Flow : owns
    User ||--o{ KnowledgeItem : uploads
    Flow ||--o{ Conversation : tracks
    
    User {
        uuid id PK
        string email
        string hashed_password
        string full_name
        boolean is_active
        boolean is_superuser
    }
    Flow {
        uuid id PK
        uuid user_id FK
        string name
        json flow_data
        boolean is_published
        string publish_token
        string template_category
        boolean is_template
    }
    KnowledgeItem {
        uuid id PK
        uuid user_id FK
        string filename
        text content
    }
    Conversation {
        uuid id PK
        uuid flow_id FK
        string session_id
        int messages_count
        boolean is_complete
        json transcript
    }
```

---

## Key Files Map

| File | Role |
|---|---|
| [main.py](file:///c:/Users/Homes247/Desktop/vsanp.ai/backend/app/main.py) | FastAPI app, middleware, router registration, DB init |
| [flow_engine.py](file:///c:/Users/Homes247/Desktop/vsanp.ai/backend/app/services/flow_engine.py) | Core runtime — executes node graphs |
| [ai_service.py](file:///c:/Users/Homes247/Desktop/vsanp.ai/backend/app/services/ai_service.py) | OpenAI integration + mock fallback |
| [rag_service.py](file:///c:/Users/Homes247/Desktop/vsanp.ai/backend/app/services/rag_service.py) | Knowledge base search |
| [flow.service.ts](file:///c:/Users/Homes247/Desktop/vsanp.ai/frontend/src/app/services/flow.service.ts) | Frontend flow state (undo/redo, clipboard, validation) |
| [app.component.ts](file:///c:/Users/Homes247/Desktop/vsanp.ai/frontend/src/app/app.component.ts) | Root component — auth gate + view switcher |
| [ui.service.ts](file:///c:/Users/Homes247/Desktop/vsanp.ai/frontend/src/app/services/ui.service.ts) | Navigation, theme, fullscreen |
| [types.ts](file:///c:/Users/Homes247/Desktop/vsanp.ai/frontend/src/app/models/types.ts) | All TypeScript interfaces |
