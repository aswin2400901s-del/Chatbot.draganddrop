import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';

/* ─── DATA ─── */
interface DbField {
  name: string;
  type: string;
  desc: string;
  pk?: boolean;
  fk?: string;
  unique?: boolean;
  nullable?: boolean;
  defaultVal?: string;
  indexed?: boolean;
}

interface DbTable {
  name: string;
  color: string;
  icon: string;
  desc: string;
  fields: DbField[];
  relations: string[];
}

const DB_TABLES: DbTable[] = [
  {
    name: 'users', color: '#22d3ee', icon: '👤', desc: 'Stores registered accounts and credentials',
    fields: [
      { name: 'id', type: 'UUID', pk: true, desc: 'Unique user identifier' },
      { name: 'email', type: 'VARCHAR', unique: true, desc: 'Login email address' },
      { name: 'hashed_password', type: 'VARCHAR', desc: 'bcrypt hashed password' },
      { name: 'full_name', type: 'VARCHAR', nullable: true, desc: 'Display name' },
      { name: 'is_active', type: 'BOOLEAN', defaultVal: 'true', desc: 'Account enabled flag' },
      { name: 'is_superuser', type: 'BOOLEAN', defaultVal: 'false', desc: 'Admin privileges' },
      { name: 'created_at', type: 'TIMESTAMP', desc: 'Registration timestamp' },
      { name: 'updated_at', type: 'TIMESTAMP', desc: 'Last profile update' },
    ],
    relations: ['flows (1→many)', 'rag_documents (1→many)'],
  },
  {
    name: 'flows', color: '#818cf8', icon: '🔀', desc: 'Visual chatbot flow definitions (nodes + edges JSON)',
    fields: [
      { name: 'id', type: 'UUID', pk: true, desc: 'Flow identifier' },
      { name: 'user_id', type: 'UUID', fk: 'users.id', desc: 'Owner reference' },
      { name: 'name', type: 'VARCHAR', desc: 'Display name of the flow' },
      { name: 'description', type: 'TEXT', nullable: true, desc: 'Optional description' },
      { name: 'flow_data', type: 'JSON', desc: '{nodes:[], edges:[]} canvas data' },
      { name: 'is_published', type: 'BOOLEAN', defaultVal: 'false', desc: 'Publicly accessible?' },
      { name: 'is_template', type: 'BOOLEAN', defaultVal: 'false', desc: 'Seeded template flag' },
      { name: 'thumbnail_color', type: 'VARCHAR', desc: 'Card accent color hex' },
      { name: 'created_at', type: 'TIMESTAMP', desc: 'Creation timestamp' },
      { name: 'updated_at', type: 'TIMESTAMP', desc: 'Last save timestamp' },
    ],
    relations: ['conversations (1→many)'],
  },
  {
    name: 'conversations', color: '#34d399', icon: '💬', desc: 'Analytics: each chat session for a published flow',
    fields: [
      { name: 'id', type: 'UUID', pk: true, desc: 'Session record ID' },
      { name: 'flow_id', type: 'UUID', fk: 'flows.id', desc: 'Which flow ran' },
      { name: 'session_id', type: 'VARCHAR', indexed: true, desc: 'Browser/client session token' },
      { name: 'started_at', type: 'TIMESTAMP', desc: 'When chat began' },
      { name: 'ended_at', type: 'TIMESTAMP', nullable: true, desc: 'When chat finished' },
      { name: 'messages_count', type: 'INTEGER', defaultVal: '0', desc: 'Total message exchanges' },
      { name: 'completed', type: 'BOOLEAN', defaultVal: 'false', desc: 'Reached End node?' },
    ],
    relations: [],
  },
  {
    name: 'rag_documents', color: '#fb923c', icon: '📄', desc: 'Tracks uploaded knowledge base files (vectors in ChromaDB)',
    fields: [
      { name: 'id', type: 'UUID', pk: true, desc: 'Document record ID' },
      { name: 'user_id', type: 'UUID', fk: 'users.id', desc: 'Uploader reference' },
      { name: 'filename', type: 'VARCHAR', desc: 'Original file name' },
      { name: 'chunk_count', type: 'INTEGER', defaultVal: '0', desc: 'Number of text chunks' },
      { name: 'collection_name', type: 'VARCHAR', desc: 'ChromaDB collection' },
      { name: 'created_at', type: 'TIMESTAMP', desc: 'Upload timestamp' },
    ],
    relations: [],
  },
];

const ENDPOINTS: Record<string, { color: string; desc: string; routes: any[] }> = {
  '🔐 Authentication': {
    color: '#22d3ee', desc: 'Register, login, and retrieve current user.',
    routes: [
      { method: 'POST', path: '/api/auth/register', summary: 'Register new account', auth: false },
      { method: 'POST', path: '/api/auth/login', summary: 'Login with email + password', auth: false },
      { method: 'GET', path: '/api/auth/me', summary: 'Get current logged-in user', auth: true },
    ],
  },
  '🔀 Flows': {
    color: '#818cf8', desc: 'Create, edit, publish and manage chatbot flows.',
    routes: [
      { method: 'GET', path: '/api/flows', summary: 'List all my flows', auth: true },
      { method: 'POST', path: '/api/flows', summary: 'Create a new flow', auth: true },
      { method: 'GET', path: '/api/flows/templates', summary: 'Browse public templates', auth: false },
      { method: 'PUT', path: '/api/flows/{id}', summary: 'Save / update a flow', auth: true },
      { method: 'POST', path: '/api/flows/{id}/publish', summary: 'Publish flow publicly', auth: true },
      { method: 'POST', path: '/api/flows/{id}/duplicate', summary: 'Clone a flow', auth: true },
      { method: 'DELETE', path: '/api/flows/{id}', summary: 'Delete a flow', auth: true },
    ],
  },
  '▶ Execute': {
    color: '#34d399', desc: 'Run flows — powers the live chat preview and embedded widgets.',
    routes: [
      { method: 'POST', path: '/api/execute/{flow_id}', summary: 'Run a flow (authenticated)', auth: true },
      { method: 'POST', path: '/api/execute/public/{token}', summary: 'Run a published flow (no auth)', auth: false },
    ],
  },
  '📚 Knowledge Base': {
    color: '#fb923c', desc: 'Upload documents, chunk them, embed with OpenAI, query via ChromaDB.',
    routes: [
      { method: 'POST', path: '/api/rag/upload', summary: 'Upload a document', auth: true },
      { method: 'GET', path: '/api/rag/documents', summary: 'List my uploaded documents', auth: true },
      { method: 'POST', path: '/api/rag/query', summary: 'Query knowledge base', auth: true },
      { method: 'DELETE', path: '/api/rag/documents/{id}', summary: 'Remove a document', auth: true },
    ],
  },
  '📊 Analytics': {
    color: '#f472b6', desc: 'Conversation metrics and flow performance data.',
    routes: [
      { method: 'GET', path: '/api/analytics/summary', summary: 'Dashboard analytics summary', auth: true },
    ],
  },
};

const METHOD_COLORS: Record<string, { bg: string; text: string }> = {
  GET: { bg: '#064e3b', text: '#6ee7b7' },
  POST: { bg: '#1e1b4b', text: '#a5b4fc' },
  PUT: { bg: '#422006', text: '#fcd34d' },
  DELETE: { bg: '#450a0a', text: '#fca5a5' },
};

@Component({
  selector: 'app-docs',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="docs-page">
      <!-- Header -->
      <header class="docs-header">
        <div class="header-left">
          <span class="logo-mark">◈</span>
          <div>
            <div class="logo-name">VSNAP.AI</div>
            <div class="logo-sub">Backend Reference</div>
          </div>
          <span class="divider"></span>
          <span class="chip" style="color:#22d3ee">v1.0.0</span>
          <span class="chip" style="color:#818cf8">OAS 3.1</span>
        </div>
      </header>

      <!-- Tabs -->
      <nav class="tab-bar">
        @for (tab of tabs; track tab.id) {
          <button
            class="tab-btn"
            [class.active]="activeTab() === tab.id"
            (click)="activeTab.set(tab.id)">
            <span class="tab-icon">{{ tab.icon }}</span>{{ tab.label }}
          </button>
        }
      </nav>

      <!-- Content -->
      <main class="docs-main">

        <!-- OVERVIEW -->
        @if (activeTab() === 'overview') {
          <div class="animate-fade-in">
            <div class="section-header">
              <span class="section-icon">◈</span>
              <h2>System Architecture</h2>
            </div>
            <div class="arch-grid">
              @for (col of archColumns; track col.layer) {
                <div class="arch-col">
                  <div class="arch-col-header" [style.border-color]="col.color + '44'" [style.background]="col.color + '0d'">
                    <span style="font-size:22px">{{ col.icon }}</span>
                    <span [style.color]="col.color" class="arch-title">{{ col.layer }}</span>
                  </div>
                  @for (item of col.items; track item) {
                    <div class="arch-item" [style.border-left-color]="col.color + '55'">{{ item }}</div>
                  }
                </div>
              }
            </div>

            <div class="section-header">
              <span class="section-icon">⟡</span>
              <h2>API Groups</h2>
            </div>
            <div class="api-summary-grid">
              @for (g of apiSummary; track g.group) {
                <div class="api-sum-card" [style.border-color]="g.color + '33'" (click)="activeTab.set('api')">
                  <div class="api-sum-header">
                    <span class="api-sum-icon" [style.background]="g.color + '18'" [style.color]="g.color">{{ g.icon }}</span>
                    <span [style.color]="g.color" class="api-sum-name">{{ g.group }}</span>
                    <span class="api-sum-count" [style.background]="g.color + '18'" [style.color]="g.color">{{ g.count }}</span>
                  </div>
                  <div class="api-sum-desc">{{ g.desc }}</div>
                </div>
              }
            </div>
          </div>
        }

        <!-- DATABASE -->
        @if (activeTab() === 'database') {
          <div class="animate-fade-in">
            <div class="section-header">
              <span class="section-icon">⬡</span>
              <h2>Database Schema</h2>
            </div>
            <div class="table-tabs">
              @for (t of dbTables; track t.name) {
                <button
                  class="table-tab"
                  [class.active]="activeTable() === t.name"
                  [style.--tab-color]="t.color"
                  (click)="activeTable.set(t.name)">
                  {{ t.icon }} {{ t.name }}
                </button>
              }
            </div>
            @for (table of dbTables; track table.name) {
              @if (activeTable() === table.name) {
                <div class="table-card" [style.border-color]="table.color + '33'">
                  <div class="table-header" [style.background]="table.color + '0d'">
                    <span style="font-size:24px">{{ table.icon }}</span>
                    <div>
                      <div class="table-name" [style.color]="table.color">TABLE {{ table.name }}</div>
                      <div class="table-desc">{{ table.desc }}</div>
                    </div>
                  </div>
                  <div class="field-header">
                    <span class="fh-col">Column</span>
                    <span class="fh-type">Type</span>
                    <span class="fh-desc">Description</span>
                  </div>
                  @for (f of table.fields; track f.name) {
                    <div class="field-row" [class.pk-row]="f.pk">
                      <span class="f-name" [style.color]="f.pk ? table.color : f.fk ? '#818cf8' : '#e2e8f0'">
                        {{ f.name }}
                        @if (f.pk) { <span class="badge-sm pk">PK</span> }
                        @if (f.fk) { <span class="badge-sm fk">FK</span> }
                      </span>
                      <span class="f-type"><span class="type-chip">{{ f.type }}</span></span>
                      <span class="f-desc">{{ f.desc }}</span>
                    </div>
                  }
                </div>
              }
            }
          </div>
        }

        <!-- API EXPLORER -->
        @if (activeTab() === 'api') {
          <div class="animate-fade-in">
            <div class="section-header">
              <span class="section-icon">⟡</span>
              <h2>API Explorer</h2>
            </div>
            <div class="auth-notice">
              🔑 Endpoints marked <strong style="color:#fcd34d">AUTH</strong> require a Bearer token header.
            </div>
            @for (groupEntry of endpointEntries; track groupEntry.key) {
              <div class="api-group">
                <div class="group-header">
                  <span class="group-dot" [style.background]="groupEntry.data.color"></span>
                  <span class="group-name" [style.color]="groupEntry.data.color">{{ groupEntry.key }}</span>
                  <span class="group-desc">{{ groupEntry.data.desc }}</span>
                </div>
                @for (route of groupEntry.data.routes; track route.path + route.method; let ri = $index) {
                  <div class="endpoint-card" [class.expanded]="expandedEndpoint() === groupEntry.key + '-' + ri">
                    <div class="endpoint-row" (click)="toggleEndpoint(groupEntry.key + '-' + ri)">
                      <span class="method-badge"
                        [style.background]="getMethodColor(route.method).bg"
                        [style.color]="getMethodColor(route.method).text">
                        {{ route.method }}
                      </span>
                      <code class="route-path">{{ route.path }}</code>
                      <span class="route-summary">{{ route.summary }}</span>
                      @if (route.auth) { <span class="auth-tag">AUTH</span> }
                      <span class="expand-icon">{{ expandedEndpoint() === groupEntry.key + '-' + ri ? '▲' : '▼' }}</span>
                    </div>
                  </div>
                }
              </div>
            }
          </div>
        }
      </main>
    </div>
  `,
  styles: [`
    .docs-page { height: 100%; overflow-y: auto; background: #020617; font-family: 'Outfit', sans-serif; color: #cbd5e1; }

    .docs-header {
      display: flex; align-items: center; justify-content: space-between;
      padding: 14px 28px; background: #0a0f1e; border-bottom: 1px solid #1e293b;
      position: sticky; top: 0; z-index: 100;
    }
    .header-left { display: flex; align-items: center; gap: 16px; }
    .logo-mark { font-size: 28px; color: #818cf8; }
    .logo-name { font-weight: 800; font-size: 17px; color: #f1f5f9; letter-spacing: -0.5px; }
    .logo-sub { font-size: 10px; color: #475569; font-family: 'JetBrains Mono', monospace; letter-spacing: 0.5px; }
    .divider { width: 1px; height: 32px; background: #1e293b; }
    .chip {
      font-size: 11px; padding: 3px 8px; border-radius: 4px;
      border: 1px solid currentColor; opacity: 0.6;
      font-family: 'JetBrains Mono', monospace; font-weight: 600;
    }

    .tab-bar {
      display: flex; gap: 2px; padding: 0 28px;
      background: #060d1a; border-bottom: 1px solid #0f172a; overflow-x: auto;
    }
    .tab-btn {
      background: none; border: none; border-bottom: 2px solid transparent;
      color: #475569; font-size: 13px; font-weight: 500; padding: 12px 16px;
      cursor: pointer; white-space: nowrap; transition: all 0.15s; font-family: 'Outfit';
    }
    .tab-btn.active { color: #818cf8; border-bottom-color: #818cf8; }
    .tab-btn:hover { color: #94a3b8; }
    .tab-icon { margin-right: 6px; opacity: 0.8; }

    .docs-main { max-width: 1100px; margin: 0 auto; padding: 32px 28px 60px; }

    .section-header { display: flex; align-items: center; gap: 10px; margin-bottom: 20px; }
    .section-icon { color: #818cf8; font-size: 18px; }
    .section-header h2 { font-size: 20px; font-weight: 700; color: #f1f5f9; letter-spacing: -0.3px; }

    .arch-grid {
      display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; margin-bottom: 32px;
    }
    .arch-col { border-radius: 12px; overflow: hidden; border: 1px solid #1e293b; }
    .arch-col-header { display: flex; align-items: center; gap: 10px; padding: 12px 14px; }
    .arch-title { font-size: 13px; font-weight: 700; letter-spacing: 0.5px; }
    .arch-item {
      padding: 7px 14px; font-size: 12px; color: #64748b;
      border-left: 2px solid; background: #060d1a; border-bottom: 1px solid #0f172a;
    }

    .api-summary-grid {
      display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; margin-bottom: 32px;
    }
    .api-sum-card {
      background: #060d1a; border: 1px solid; border-radius: 10px; padding: 14px; cursor: pointer;
      transition: all 0.15s;
    }
    .api-sum-card:hover { transform: translateY(-2px); }
    .api-sum-header { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; }
    .api-sum-icon { width: 32px; height: 32px; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-size: 16px; }
    .api-sum-name { font-weight: 700; font-size: 13px; }
    .api-sum-count { font-size: 11px; padding: 1px 6px; border-radius: 10px; font-family: 'JetBrains Mono'; margin-left: auto; }
    .api-sum-desc { font-size: 11px; color: #475569; }

    /* Database */
    .table-tabs { display: flex; gap: 8px; margin-bottom: 20px; flex-wrap: wrap; }
    .table-tab {
      background: #060d1a; border: 1px solid #1e293b; color: #475569; font-size: 12px;
      padding: 7px 14px; border-radius: 7px; cursor: pointer; font-family: 'JetBrains Mono'; font-weight: 500;
      transition: all 0.15s;
    }
    .table-tab.active { background: #0f1729; border-color: var(--tab-color); color: var(--tab-color); }

    .table-card { background: #060d1a; border: 1px solid; border-radius: 12px; overflow: hidden; margin-bottom: 20px; }
    .table-header { display: flex; align-items: center; gap: 12px; padding: 14px 18px; border-bottom: 1px solid #1e293b22; }
    .table-name { font-family: 'JetBrains Mono'; font-size: 15px; font-weight: 600; }
    .table-desc { font-size: 12px; color: #64748b; margin-top: 2px; }

    .field-header {
      display: flex; padding: 8px 18px; background: #0f1729; font-size: 10px; font-weight: 700;
      color: #475569; font-family: 'JetBrains Mono'; letter-spacing: 0.5px; text-transform: uppercase;
      border-bottom: 1px solid #1e293b;
    }
    .fh-col { width: 180px; } .fh-type { width: 110px; } .fh-desc { flex: 1; }

    .field-row { display: flex; align-items: center; padding: 8px 18px; border-bottom: 1px solid #0f172a; transition: background 0.1s; }
    .field-row:hover { background: #0f172a33; }
    .field-row.pk-row { background: rgba(34,211,238,0.02); }
    .f-name { width: 180px; font-family: 'JetBrains Mono'; font-size: 12px; font-weight: 500; display: flex; align-items: center; gap: 6px; }
    .f-type { width: 110px; }
    .type-chip { font-family: 'JetBrains Mono'; font-size: 10px; padding: 2px 6px; background: #1e293b; border-radius: 3px; color: #94a3b8; }
    .f-desc { flex: 1; font-size: 12px; color: #94a3b8; }
    .badge-sm { font-size: 9px; padding: 1px 5px; border-radius: 3px; font-family: 'JetBrains Mono'; font-weight: 700; }
    .badge-sm.pk { background: rgba(34,211,238,0.1); color: #22d3ee; border: 1px solid rgba(34,211,238,0.2); }
    .badge-sm.fk { background: rgba(129,140,248,0.1); color: #818cf8; border: 1px solid rgba(129,140,248,0.2); }

    /* API Explorer */
    .auth-notice {
      display: flex; align-items: center; gap: 4px; padding: 10px 14px;
      background: #0c0a04; border: 1px solid #713f12; border-radius: 8px;
      margin-bottom: 24px; font-size: 12px; color: #94a3b8;
    }
    .api-group { margin-bottom: 32px; }
    .group-header { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; }
    .group-dot { width: 8px; height: 8px; border-radius: 50%; }
    .group-name { font-weight: 800; font-size: 14px; }
    .group-desc { font-size: 12px; color: #475569; }

    .endpoint-card { border: 1px solid #1e293b; border-radius: 10px; margin-bottom: 8px; overflow: hidden; background: #060d1a; transition: border-color 0.15s; }
    .endpoint-card.expanded { border-color: #818cf844; }
    .endpoint-row { display: flex; align-items: center; gap: 12px; padding: 11px 14px; cursor: pointer; flex-wrap: wrap; }
    .method-badge {
      font-family: 'JetBrains Mono'; font-size: 10px; font-weight: 700;
      padding: 3px 8px; border-radius: 4px; letter-spacing: 0.5px; min-width: 50px; text-align: center;
    }
    .route-path { font-family: 'JetBrains Mono'; font-size: 12px; color: #e2e8f0; }
    .route-summary { font-size: 12px; color: #64748b; }
    .auth-tag {
      font-size: 10px; padding: 2px 7px; border-radius: 3px; background: #422006;
      color: #fcd34d; border: 1px solid rgba(113,63,18,0.33); font-family: 'JetBrains Mono'; font-weight: 700;
    }
    .expand-icon { margin-left: auto; color: #475569; font-size: 12px; }
  `],
})
export class DocsComponent {
  activeTab = signal('overview');
  activeTable = signal('users');
  expandedEndpoint = signal<string | null>(null);

  tabs = [
    { id: 'overview', icon: '◈', label: 'Architecture' },
    { id: 'database', icon: '⬡', label: 'Database' },
    { id: 'api', icon: '⟡', label: 'API Explorer' },
  ];

  archColumns = [
    { layer: 'Frontend', color: '#22d3ee', icon: '🖥', items: ['Angular 19', 'SVG Flow Canvas', 'Angular Signals', 'HttpClient', 'CSS'] },
    { layer: 'API Gateway', color: '#818cf8', icon: '⚡', items: ['FastAPI (Python 3.12)', 'JWT Authentication', 'CORS Middleware', 'Pydantic Validation', 'OpenAPI Auto-docs'] },
    { layer: 'Business Logic', color: '#f472b6', icon: '⚙', items: ['Flow Execution Engine', 'AI Service (OpenAI)', 'RAG Service (LangChain)', 'Analytics Aggregator', 'Webhook Processor'] },
    { layer: 'Data Layer', color: '#34d399', icon: '🗄', items: ['PostgreSQL 16', 'Redis 7 (session state)', 'ChromaDB (vector store)', 'Alembic (migrations)', 'SQLAlchemy 2.0 ORM'] },
  ];

  apiSummary = [
    { group: 'Auth', color: '#22d3ee', icon: '🔐', count: 3, desc: 'Register · Login · Me' },
    { group: 'Flows', color: '#818cf8', icon: '🔀', count: 7, desc: 'CRUD · Publish · Duplicate' },
    { group: 'Execute', color: '#34d399', icon: '▶', count: 2, desc: 'Run auth + public flows' },
    { group: 'Knowledge', color: '#fb923c', icon: '📚', count: 4, desc: 'Upload · List · Query · Delete' },
    { group: 'Analytics', color: '#f472b6', icon: '📊', count: 1, desc: 'Conversation summary' },
  ];

  dbTables = DB_TABLES;

  endpointEntries = Object.entries(ENDPOINTS).map(([key, data]) => ({ key, data }));

  getMethodColor(method: string) {
    return METHOD_COLORS[method] || { bg: '#1e293b', text: '#94a3b8' };
  }

  toggleEndpoint(key: string): void {
    this.expandedEndpoint.set(this.expandedEndpoint() === key ? null : key);
  }
}
