import { Component, inject, signal, OnInit, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../services/api.service';
import { UiService } from '../../services/ui.service';
import { FlowService } from '../../services/flow.service';
import type { Flow } from '../../models/types';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="dashboard">
      <!-- Header -->
      <div class="dash-header">
        <div>
          <h1 class="dash-title">{{ showTemplates ? 'Template Gallery' : 'My Flows' }}</h1>
          <p class="dash-sub">{{ showTemplates ? 'Start from a pre-built template' : 'Build, test, and deploy AI chatbot flows' }}</p>
        </div>
        @if (!showTemplates) {
          <button class="create-btn" (click)="createNewFlow()">
            <span>+</span> New Flow
          </button>
        }
      </div>

      <!-- Search -->
      <div class="search-bar">
        <span class="search-icon">⌕</span>
        <input
          type="text"
          [(ngModel)]="search"
          placeholder="Search flows..."
          class="search-input" />
      </div>

      <!-- Loading -->
      @if (loading()) {
        <div class="loading-grid">
          @for (i of [1,2,3,4,5,6]; track i) {
            <div class="skeleton-card"></div>
          }
        </div>
      }

      <!-- Flow Grid -->
      @if (!loading()) {
        <div class="flow-grid">
          @for (flow of filteredFlows(); track flow.id) {
            <div class="flow-card premium-card" (click)="openFlow(flow)">
              <div class="card-accent" [style.background]="flow.thumbnail_color || '#6366f1'"></div>
              <div class="card-body">
                <div class="card-header">
                  <h3 class="card-title">{{ flow.name }}</h3>
                  <div class="header-badges">
                    @if (flow.is_published) {
                      <span class="badge published">Live</span>
                    }
                    @if (flow.is_template) {
                      <span class="badge template">Template</span>
                    }
                  </div>
                </div>
                <p class="card-desc">{{ flow.description || 'No description provided for this flow.' }}</p>
                <div class="card-footer">
                  <div class="card-meta">
                    <span class="meta-item">📅 {{ formatDate(flow.updated_at) }}</span>
                    <span class="meta-item">⬡ {{ flow.flow_data?.nodes?.length || 0 }}</span>
                  </div>
                  @if (!showTemplates) {
                    <div class="card-actions" (click)="$event.stopPropagation()">
                      <button class="action-btn" (click)="duplicateFlow(flow)" title="Duplicate">⧉</button>
                      <button class="action-btn danger" (click)="deleteFlow(flow)" title="Delete">✕</button>
                    </div>
                  } @else {
                    <div class="card-actions" (click)="$event.stopPropagation()">
                      <button class="action-btn primary" (click)="duplicateFlow(flow)">
                        Use <span>→</span>
                      </button>
                    </div>
                  }
                </div>
              </div>
            </div>
          }

          @if (filteredFlows().length === 0) {
            <div class="empty-state">
              <div class="empty-icon">{{ showTemplates ? '◑' : '⬡' }}</div>
              <p class="empty-text">{{ search.length > 0 ? 'No matching flows' : showTemplates ? 'No templates available' : 'Create your first flow to get started' }}</p>
            </div>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .dashboard {
      height: 100%;
      overflow-y: auto;
      padding: 32px;
      background: #080810;
    }
    .dash-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      margin-bottom: 24px;
    }
    .dash-title {
      font-size: 28px;
      font-weight: 800;
      letter-spacing: -0.5px;
      color: #f1f5f9;
      margin-bottom: 4px;
    }
    .dash-sub { font-size: 14px; color: #64748b; }

    .create-btn {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 12px 24px;
      background: #6366f1;
      border: none;
      border-radius: 14px;
      color: white;
      font-family: 'Outfit', sans-serif;
      font-weight: 700;
      font-size: 14px;
      cursor: pointer;
      transition: all 0.2s;
    }
    .create-btn:hover { background: #4f46e5; transform: translateY(-1px); box-shadow: 0 8px 25px rgba(99,102,241,0.3); }
    .create-btn span { font-size: 20px; }

    .search-bar {
      position: relative;
      margin-bottom: 24px;
    }
    .search-icon {
      position: absolute;
      left: 14px;
      top: 50%;
      transform: translateY(-50%);
      color: #64748b;
      font-size: 16px;
    }
    .search-input {
      width: 100%;
      padding: 12px 14px 12px 40px;
      background: #12121f;
      border: 1px solid #1e1e35;
      border-radius: 14px;
      color: #e2e8f0;
      font-family: 'Outfit', sans-serif;
      font-size: 14px;
      outline: none;
      transition: border-color 0.2s;
    }
    .search-input:focus { border-color: #6366f1; }
    .search-input::placeholder { color: #475569; }

    .flow-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
      gap: 16px;
    }
    .loading-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
      gap: 16px;
    }

    .skeleton-card {
      height: 200px;
      background: #12121f;
      border: 1px solid #1e1e35;
      border-radius: 16px;
      animation: pulse-soft 2s infinite ease-in-out;
    }

    .flow-card {
      border-radius: 16px;
      overflow: hidden;
      cursor: pointer;
    }
    .card-accent { height: 4px; border-bottom: 1px solid rgba(255,255,255,0.03); }
    .card-body { padding: 20px; display: flex; flex-direction: column; gap: 12px; }
    .card-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
    }
    .card-title {
      font-size: 16px;
      font-weight: 700;
      color: #f1f5f9;
      line-height: 1.4;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .header-badges { display: flex; flex-direction: column; gap: 4px; align-items: flex-end; flex-shrink: 0; }
    .badge {
      font-size: 9px;
      padding: 2px 8px;
      border-radius: 6px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      font-family: 'JetBrains Mono', monospace;
    }
    .badge.published { background: rgba(16, 185, 129, 0.1); color: #10b981; border: 1px solid rgba(16, 185, 129, 0.2); }
    .badge.template { background: rgba(168, 85, 247, 0.1); color: #a855f7; border: 1px solid rgba(168, 85, 247, 0.2); }

    .card-desc {
      font-size: 13px;
      color: #64748b;
      line-height: 1.6;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
      margin: 0;
    }
    
    .card-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-top: auto;
      padding-top: 12px;
      border-top: 1px solid #1e1e3588;
    }

    .card-meta { display: flex; gap: 12px; }
    .meta-item {
      font-size: 11px;
      color: #475569;
      font-family: 'JetBrains Mono', monospace;
      display: flex;
      align-items: center;
      gap: 4px;
    }

    .card-actions { display: flex; gap: 6px; }
    .action-btn {
      width: 32px;
      height: 32px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #0e0e1a;
      border: 1px solid #1e1e35;
      border-radius: 8px;
      color: #64748b;
      font-size: 14px;
      cursor: pointer;
      transition: all 0.2s;
    }
    .action-btn:hover { border-color: #6366f155; color: #e2e8f0; background: #12121f; }
    .action-btn.danger:hover { border-color: #ef444455; color: #ef4444; }
    .action-btn.primary {
      width: auto;
      padding: 0 16px;
      background: rgba(99,102,241,0.1);
      color: #6366f1;
      border-color: rgba(99,102,241,0.3);
      font-size: 12px;
      font-weight: 700;
    }
    .action-btn.primary span { margin-left: 6px; font-size: 16px; transition: transform 0.2s; }
    .action-btn.primary:hover { background: #6366f1; color: white; }
    .action-btn.primary:hover span { transform: translateX(4px); }

    .empty-state {
      grid-column: 1 / -1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 60px 20px;
      color: #475569;
    }
    .empty-icon { font-size: 48px; margin-bottom: 16px; opacity: 0.5; }
    .empty-text { font-size: 14px; }
  `],
})
export class DashboardComponent implements OnInit {
  @Input() showTemplates = false;

  private api = inject(ApiService);
  private ui = inject(UiService);
  private flowService = inject(FlowService);

  flows = signal<Flow[]>([]);
  loading = signal(true);
  search = '';

  ngOnInit(): void {
    this.loadFlows();
  }

  loadFlows(): void {
    this.loading.set(true);
    const obs = this.showTemplates ? this.api.listTemplates() : this.api.listFlows();
    obs.subscribe({
      next: (data: Flow[]) => {
        this.flows.set(data);
        this.loading.set(false);
      },
      error: () => {
        this.flows.set([]);
        this.loading.set(false);
      },
    });
  }

  filteredFlows = () => {
    const q = this.search.toLowerCase();
    if (!q) return this.flows();
    return this.flows().filter(f =>
      f.name.toLowerCase().includes(q) || f.description?.toLowerCase().includes(q)
    );
  };

  createNewFlow(): void {
    const colors = ['#6366f1', '#8b5cf6', '#10b981', '#f59e0b', '#ef4444', '#06b6d4', '#ec4899'];
    const color = colors[Math.floor(Math.random() * colors.length)];
    this.api.createFlow({ name: 'Untitled Flow', thumbnail_color: color, flow_data: { nodes: [], edges: [] } }).subscribe({
      next: (flow: Flow) => {
        this.flowService.setCurrentFlow(flow);
        this.ui.setActiveView('editor');
      },
    });
  }

  openFlow(flow: Flow): void {
    this.flowService.setCurrentFlow(flow);
    this.ui.setActiveView('editor');
  }

  duplicateFlow(flow: Flow): void {
    this.api.duplicateFlow(flow.id).subscribe({ next: () => this.loadFlows() });
  }

  deleteFlow(flow: Flow): void {
    if (confirm(`Delete "${flow.name}"? This cannot be undone.`)) {
      this.api.deleteFlow(flow.id).subscribe({ next: () => this.loadFlows() });
    }
  }

  formatDate(date: string): string {
    return new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
}
