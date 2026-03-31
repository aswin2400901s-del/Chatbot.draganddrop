import { Component, inject, signal, computed, OnInit, Input } from '@angular/core';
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
      <!-- Toasts -->
      <div class="toast-container">
        @for (toast of toasts(); track toast.id) {
          <div class="toast" [class]="toast.type">
            {{ toast.message }}
          </div>
        }
      </div>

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

      <!-- Stats Row -->
      @if (!showTemplates && !loading()) {
        <div class="stats-row">
          <div class="stat-card">
            <span class="stat-icon">⬡</span>
            <div class="stat-info">
              <span class="stat-value">{{ stats().totalFlows }}</span>
              <span class="stat-label">Total Flows</span>
            </div>
          </div>
          <div class="stat-card">
            <span class="stat-icon live">◉</span>
            <div class="stat-info">
              <span class="stat-value">{{ stats().published }}</span>
              <span class="stat-label">Published</span>
            </div>
          </div>
          <div class="stat-card">
            <span class="stat-icon nodes">⊞</span>
            <div class="stat-info">
              <span class="stat-value">{{ stats().totalNodes }}</span>
              <span class="stat-label">Total Nodes</span>
            </div>
          </div>
          <div class="stat-card">
            <span class="stat-icon edges">⤷</span>
            <div class="stat-info">
              <span class="stat-value">{{ stats().totalEdges }}</span>
              <span class="stat-label">Total Edges</span>
            </div>
          </div>
        </div>
      }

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
                      <button class="action-btn primary" (click)="useFlow(flow)">
                        Use <span>→</span>
                      </button>
                    </div>
                  }
                </div>
              </div>
            </div>
          }
        </div>
      }
    </div>
  `,
  styleUrl: './dashboard.component.css',
  styles: [`
    .toast-container {
      position: fixed;
      top: 24px;
      right: 24px;
      z-index: 1000;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .toast {
      padding: 12px 20px;
      border-radius: 12px;
      background: #1e1e35;
      color: white;
      font-size: 13px;
      font-weight: 600;
      box-shadow: 0 10px 30px rgba(0,0,0,0.5);
      border-left: 4px solid var(--accent);
      animation: slideIn 0.3s ease;
    }
    .toast.error { border-left-color: #ef4444; }
    .toast.success { border-left-color: #10b981; }
    @keyframes slideIn {
      from { transform: translateX(100%); opacity: 0; }
      to { transform: translateX(0); opacity: 1; }
    }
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
  toasts = signal<Array<{ id: number; message: string; type: string }>>([]);

  private addToast(message: string, type: 'success' | 'error' = 'success'): void {
    const id = Date.now();
    this.toasts.update(t => [...t, { id, message, type }]);
    setTimeout(() => this.toasts.update(t => t.filter(x => x.id !== id)), 3000);
  }

  private getErrorMessage(err: any, fallback: string): string {
    if (err?.status === 401) return 'Session expired. Please log in again.';
    if (err?.status === 403) return err.error?.detail || 'You do not have permission for this action.';
    if (err?.status === 404) return err.error?.detail || 'Requested resource was not found.';
    if (err?.status === 0) return 'Cannot reach backend. Make sure the API server is running.';
    return err?.error?.detail || fallback;
  }

  stats = computed(() => {
    const flows = this.flows();
    return {
      totalFlows: flows.length,
      published: flows.filter(f => f.is_published).length,
      totalNodes: flows.reduce((s, f) => s + (f.flow_data?.nodes?.length || 0), 0),
      totalEdges: flows.reduce((s, f) => s + (f.flow_data?.edges?.length || 0), 0),
    };
  });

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
      error: (err) => {
        this.flows.set([]);
        this.loading.set(false);
        if (!this.showTemplates) {
          this.addToast(this.getErrorMessage(err, 'Failed to load flows.'), 'error');
        }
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

    this.loading.set(true);
    this.api.createFlow({
      name: 'Untitled Flow',
      thumbnail_color: color,
      flow_data: { nodes: [], edges: [] }
    }).subscribe({
      next: (flow: Flow) => {
        this.addToast('Flow created successfully!');
        this.flowService.setCurrentFlow(flow);
        this.ui.setActiveView('editor');
      },
      error: (err) => {
        this.loading.set(false);
        this.addToast(this.getErrorMessage(err, 'Failed to create flow.'), 'error');
        console.error('Flow creation error:', err);
      }
    });
  }

  openFlow(flow: Flow): void {
    if (this.showTemplates || flow.is_template) {
      this.useFlow(flow);
    } else {
      this.flowService.setCurrentFlow(flow);
      this.ui.setActiveView('editor');
    }
  }

  useFlow(flow: Flow): void {
    this.loading.set(true);
    this.api.duplicateFlow(flow.id).subscribe({
      next: (newFlow: Flow) => {
        this.addToast(`Created copy of "${flow.name}"`);
        this.flowService.setCurrentFlow(newFlow);
        this.ui.setActiveView('editor');
      },
      error: (err) => {
        this.loading.set(false);
        this.addToast(this.getErrorMessage(err, 'Failed to use template.'), 'error');
        console.error('Template use error:', err);
      }
    });
  }

  duplicateFlow(flow: Flow): void {
    this.api.duplicateFlow(flow.id).subscribe({
      next: (newFlow: Flow) => {
        this.addToast(`Duplicated "${flow.name}"`);
        this.loadFlows();
      },
      error: (err) => this.addToast(this.getErrorMessage(err, 'Failed to duplicate flow.'), 'error')
    });
  }

  deleteFlow(flow: Flow): void {
    if (confirm(`Delete "${flow.name}" ? This cannot be undone.`)) {
      this.api.deleteFlow(flow.id).subscribe({
        next: () => {
          this.addToast('Flow deleted.');
          this.loadFlows();
        },
        error: (err) => this.addToast(this.getErrorMessage(err, 'Failed to delete flow.'), 'error')
      });
    }
  }

  formatDate(date: string): string {
    return new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
}
