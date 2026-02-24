import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService } from '../../services/api.service';
import { UiService } from '../../services/ui.service';

interface ConversationLog {
    id: string;
    flow_id: string;
    flow_name: string;
    session_id: string;
    started_at: string | null;
    ended_at: string | null;
    messages_count: number;
    completed: boolean;
    messages: Array<{ role: string; content: string }>;
}

@Component({
    selector: 'app-logs',
    standalone: true,
    imports: [CommonModule],
    template: `
    <div class="logs-page">
      <div class="logs-header">
        <div>
          <h1 class="logs-title">📋 Chat Logs</h1>
          <p class="logs-sub">View conversation transcripts from your published flows.</p>
        </div>
        <button class="refresh-btn" (click)="loadLogs()">
          <span>↻</span> Refresh
        </button>
      </div>

      <!-- Stats -->
      @if (!loading() && conversations().length > 0) {
        <div class="stats-row">
          <div class="stat-card">
            <div class="stat-icon">💬</div>
            <div class="stat-info">
              <div class="stat-value">{{ conversations().length }}</div>
              <div class="stat-label">Total Sessions</div>
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-icon completed-icon">✓</div>
            <div class="stat-info">
              <div class="stat-value">{{ completedCount() }}</div>
              <div class="stat-label">Completed</div>
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-icon msgs-icon">⟡</div>
            <div class="stat-info">
              <div class="stat-value">{{ totalMessages() }}</div>
              <div class="stat-label">Total Messages</div>
            </div>
          </div>
        </div>
      }

      <!-- Filter -->
      @if (conversations().length > 0) {
        <div class="filter-bar">
          <div class="search-wrap">
            <span class="search-icon">🔍</span>
            <input
              class="search-input"
              type="text"
              placeholder="Search by flow name or message content..."
              (input)="onSearch($event)" />
          </div>
          <div class="filter-chips">
            <button class="chip" [class.active]="filter() === 'all'" (click)="filter.set('all')">All</button>
            <button class="chip" [class.active]="filter() === 'completed'" (click)="filter.set('completed')">Completed</button>
            <button class="chip" [class.active]="filter() === 'active'" (click)="filter.set('active')">Active</button>
          </div>
        </div>
      }

      <!-- Loading -->
      @if (loading()) {
        <div class="loading-grid">
          @for (i of [1,2,3,4]; track i) {
            <div class="skeleton-card"></div>
          }
        </div>
      }

      <!-- Empty State -->
      @if (!loading() && conversations().length === 0) {
        <div class="empty-state">
          <div class="empty-icon-box">
            <span class="empty-icon">📋</span>
            <div class="empty-pulse"></div>
          </div>
          <h2>No Conversations Yet</h2>
          <p>Chat logs will appear here once users interact with your published flows.</p>
          <button class="add-btn-premium" (click)="ui.setActiveView('dashboard')">View My Flows</button>
        </div>
      }

      <!-- Conversation List -->
      @if (!loading() && filteredConversations().length > 0) {
        <div class="conversation-list">
          @for (convo of filteredConversations(); track convo.id) {
            <div class="convo-card" [class.expanded]="expandedId() === convo.id">
              <div class="convo-row" (click)="toggleExpand(convo.id)">
                <div class="convo-info">
                  <div class="convo-flow-name">{{ convo.flow_name }}</div>
                  <div class="convo-meta">
                    <span class="meta-item">🕐 {{ formatDate(convo.started_at) }}</span>
                    <span class="meta-item">💬 {{ convo.messages_count }} msgs</span>
                  </div>
                </div>
                <div class="convo-badges">
                  <span class="badge" [class.completed]="convo.completed" [class.active]="!convo.completed">
                    {{ convo.completed ? '✓ Completed' : '● Active' }}
                  </span>
                  <span class="expand-chevron">{{ expandedId() === convo.id ? '▲' : '▼' }}</span>
                </div>
              </div>

              @if (expandedId() === convo.id) {
                <div class="transcript">
                  @if (convo.messages.length === 0) {
                    <div class="no-transcript">No transcript recorded for this session.</div>
                  }
                  @for (msg of convo.messages; track $index) {
                    <div class="msg" [class.user-msg]="msg.role === 'user'" [class.bot-msg]="msg.role !== 'user'">
                      <div class="msg-role">{{ msg.role === 'user' ? '👤 User' : '🤖 Bot' }}</div>
                      <div class="msg-content">{{ msg.content }}</div>
                    </div>
                  }
                </div>
              }
            </div>
          }
        </div>
      }
    </div>
  `,
    styles: [`
    .logs-page {
      height: 100%; overflow-y: auto; padding: 32px;
      background: var(--background); font-family: 'Outfit', sans-serif;
    }

    .logs-header {
      display: flex; align-items: flex-start; justify-content: space-between;
      margin-bottom: 24px;
    }
    .logs-title { font-size: 28px; font-weight: 800; color: var(--foreground); letter-spacing: -0.5px; margin-bottom: 4px; }
    .logs-sub { font-size: 14px; color: var(--muted); }

    .refresh-btn {
      display: flex; align-items: center; gap: 8px;
      padding: 10px 20px; background: var(--card); border: 1px solid var(--card-border);
      border-radius: 12px; color: var(--foreground); font-family: 'Outfit'; font-weight: 600;
      font-size: 13px; cursor: pointer; transition: all 0.2s;
    }
    .refresh-btn:hover { border-color: var(--accent); background: var(--card-hover); }
    .refresh-btn span { font-size: 18px; }

    /* Stats */
    .stats-row {
      display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin-bottom: 24px;
      animation: fadeIn 0.4s ease;
    }
    .stat-card {
      display: flex; align-items: center; gap: 14px; padding: 18px 20px;
      background: var(--card); border: 1px solid var(--card-border); border-radius: 16px;
      transition: all 0.25s;
    }
    .stat-card:hover { border-color: var(--accent); transform: translateY(-2px); box-shadow: 0 6px 20px rgba(0,0,0,0.1); }
    .stat-icon {
      font-size: 24px; width: 44px; height: 44px; display: flex; align-items: center; justify-content: center;
      border-radius: 12px; background: rgba(var(--accent-rgb, 99, 102, 241), 0.08); flex-shrink: 0;
    }
    .completed-icon { background: rgba(16, 185, 129, 0.08) !important; }
    .msgs-icon { background: rgba(245, 158, 11, 0.08) !important; }
    .stat-value { font-size: 22px; font-weight: 800; color: var(--foreground); letter-spacing: -0.5px; }
    .stat-label { font-size: 11px; color: var(--muted); font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; }

    /* Filter */
    .filter-bar { display: flex; align-items: center; gap: 16px; margin-bottom: 20px; flex-wrap: wrap; }
    .search-wrap { position: relative; flex: 1; min-width: 220px; }
    .search-icon { position: absolute; left: 14px; top: 50%; transform: translateY(-50%); font-size: 14px; }
    .search-input {
      width: 100%; padding: 10px 14px 10px 40px; background: var(--card); border: 1px solid var(--card-border);
      border-radius: 12px; color: var(--foreground); font-family: 'Outfit'; font-size: 13px; outline: none;
      transition: border-color 0.2s;
    }
    .search-input:focus { border-color: var(--accent); }
    .search-input::placeholder { color: var(--subtle); }
    .filter-chips { display: flex; gap: 6px; }
    .chip {
      padding: 6px 14px; background: var(--card); border: 1px solid var(--card-border);
      border-radius: 20px; color: var(--muted); font-size: 12px; font-weight: 600;
      cursor: pointer; transition: all 0.15s; font-family: 'Outfit';
    }
    .chip.active { background: rgba(var(--accent-rgb, 99, 102, 241), 0.1); color: var(--accent); border-color: var(--accent); }
    .chip:hover { border-color: var(--accent); }

    /* Loading */
    .loading-grid { display: flex; flex-direction: column; gap: 12px; }
    .skeleton-card {
      height: 72px; background: var(--card); border: 1px solid var(--card-border);
      border-radius: 14px; animation: pulse-soft 2s infinite ease-in-out;
    }

    /* Empty */
    .empty-state {
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      padding: 80px 20px; color: var(--subtle);
    }
    .empty-icon-box { position: relative; margin-bottom: 20px; }
    .empty-icon { font-size: 56px; position: relative; z-index: 1; }
    .empty-pulse {
      position: absolute; top: 50%; left: 50%; width: 80px; height: 80px;
      background: rgba(var(--accent-rgb, 99, 102, 241), 0.06); border-radius: 50%;
      transform: translate(-50%, -50%); animation: pulse-soft 2s infinite;
    }
    .empty-state h2 { font-size: 20px; font-weight: 700; color: var(--foreground); margin-bottom: 8px; }
    .empty-state p { font-size: 14px; color: var(--muted); margin-bottom: 24px; text-align: center; max-width: 400px; }
    .add-btn-premium {
      padding: 12px 28px; background: var(--accent); border: none; border-radius: 14px;
      color: white; font-family: 'Outfit'; font-weight: 700; font-size: 14px;
      cursor: pointer; transition: all 0.2s;
    }
    .add-btn-premium:hover { transform: translateY(-1px); box-shadow: 0 8px 25px rgba(var(--accent-rgb, 99, 102, 241), 0.3); }

    /* Conversation Cards */
    .conversation-list { display: flex; flex-direction: column; gap: 10px; }
    .convo-card {
      background: var(--card); border: 1px solid var(--card-border); border-radius: 14px;
      overflow: hidden; transition: all 0.2s;
    }
    .convo-card:hover { border-color: rgba(var(--accent-rgb, 99, 102, 241), 0.3); }
    .convo-card.expanded { border-color: var(--accent); box-shadow: 0 4px 20px rgba(0,0,0,0.08); }
    .convo-row {
      display: flex; align-items: center; justify-content: space-between;
      padding: 16px 20px; cursor: pointer; transition: background 0.1s;
    }
    .convo-row:hover { background: var(--card-hover); }
    .convo-flow-name { font-size: 15px; font-weight: 700; color: var(--foreground); margin-bottom: 4px; }
    .convo-meta { display: flex; gap: 16px; }
    .meta-item {
      font-size: 12px; color: var(--muted); font-family: 'JetBrains Mono', monospace;
      display: flex; align-items: center; gap: 4px;
    }
    .convo-badges { display: flex; align-items: center; gap: 12px; }
    .badge {
      font-size: 11px; padding: 4px 10px; border-radius: 8px; font-weight: 700;
      font-family: 'JetBrains Mono', monospace;
    }
    .badge.completed { background: rgba(16, 185, 129, 0.1); color: #10b981; border: 1px solid rgba(16, 185, 129, 0.2); }
    .badge.active { background: rgba(245, 158, 11, 0.1); color: #f59e0b; border: 1px solid rgba(245, 158, 11, 0.2); }
    .expand-chevron { font-size: 12px; color: var(--muted); transition: transform 0.2s; }

    /* Transcript */
    .transcript {
      padding: 0 20px 20px; border-top: 1px solid var(--card-border);
      max-height: 400px; overflow-y: auto;
      animation: slideDown 0.2s ease;
    }
    .no-transcript {
      padding: 20px; text-align: center; color: var(--subtle); font-size: 13px; font-style: italic;
    }
    .msg { padding: 12px 16px; border-radius: 12px; margin-top: 10px; }
    .user-msg { background: rgba(var(--accent-rgb, 99, 102, 241), 0.06); margin-left: 40px; }
    .bot-msg { background: var(--card-hover); margin-right: 40px; }
    .msg-role {
      font-size: 10px; font-weight: 700; color: var(--muted); text-transform: uppercase;
      letter-spacing: 0.5px; margin-bottom: 4px; font-family: 'JetBrains Mono', monospace;
    }
    .msg-content { font-size: 13px; color: var(--foreground); line-height: 1.6; white-space: pre-wrap; word-break: break-word; }

    @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
    @keyframes slideDown { from { opacity: 0; max-height: 0; } to { opacity: 1; max-height: 400px; } }
    @keyframes pulse-soft { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }
  `],
})
export class LogsComponent {
    private api = inject(ApiService);
    ui = inject(UiService);

    conversations = signal<ConversationLog[]>([]);
    loading = signal(true);
    expandedId = signal<string | null>(null);
    searchQuery = signal('');
    filter = signal<'all' | 'completed' | 'active'>('all');

    completedCount = () => this.conversations().filter(c => c.completed).length;
    totalMessages = () => this.conversations().reduce((sum, c) => sum + c.messages_count, 0);

    filteredConversations = () => {
        let list = this.conversations();
        const q = this.searchQuery().toLowerCase();
        if (q) {
            list = list.filter(c =>
                c.flow_name.toLowerCase().includes(q) ||
                c.messages.some(m => m.content.toLowerCase().includes(q))
            );
        }
        if (this.filter() === 'completed') list = list.filter(c => c.completed);
        if (this.filter() === 'active') list = list.filter(c => !c.completed);
        return list;
    };

    ngOnInit(): void {
        this.loadLogs();
    }

    loadLogs(): void {
        this.loading.set(true);
        this.api.listConversations().subscribe({
            next: (data: ConversationLog[]) => {
                this.conversations.set(data);
                this.loading.set(false);
            },
            error: () => this.loading.set(false),
        });
    }

    toggleExpand(id: string): void {
        this.expandedId.set(this.expandedId() === id ? null : id);
    }

    onSearch(event: Event): void {
        this.searchQuery.set((event.target as HTMLInputElement).value);
    }

    formatDate(iso: string | null): string {
        if (!iso) return '—';
        const d = new Date(iso);
        const now = new Date();
        const diff = now.getTime() - d.getTime();
        if (diff < 60000) return 'Just now';
        if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
        if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
        return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    }
}
