import { Component, inject, signal, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService } from '../../services/api.service';
import type { AnalyticsSummary } from '../../models/types';

@Component({
  selector: 'app-analytics',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="analytics-page">
      <div class="page-header">
        <div class="header-content">
          <div class="header-top">
            <h1 class="page-title">Analytics</h1>
            <div class="badge-row">
              @if (isDemo()) {
                <span class="demo-badge">Demo Data</span>
              }
              <div class="live-indicator" [class.syncing]="loading()">
                <span class="pulse-dot"></span>
                <span class="live-text">Live Sync</span>
              </div>
            </div>
          </div>
          <p class="page-sub">Conversation metrics &amp; performance data</p>
        </div>
        
        <button class="refresh-btn" (click)="loadAnalytics()" [disabled]="loading()">
          <span class="btn-icon" [class.rotating]="loading()">↻</span>
          Refresh
        </button>
      </div>

      @if (loading() && !data()) {
        <div class="loading-full">
          <div class="pulse-loader"></div>
          <p>Analyzing conversation data...</p>
        </div>
      }

      @if (data(); as summary) {
        <div class="animate-fade-in">
          <!-- Stats Grid -->
          <div class="stats-grid">
            @for (stat of getStats(summary); track stat.label) {
              <div class="stat-card premium-card">
                <div class="stat-icon-wrap" [style.background]="stat.iconBg" [style.color]="stat.iconColor">
                  <span class="stat-icon">{{ stat.icon }}</span>
                </div>
                <div class="stat-info">
                  <div class="stat-value">{{ stat.value }}</div>
                  <div class="stat-label">{{ stat.label }}</div>
                </div>
              </div>
            }
          </div>

          <div class="analytics-layout">
            <!-- Chart Section -->
            <div class="chart-section premium-card">
              <div class="chart-header">
                <h3 class="card-title">7-Day Conversation Velocity</h3>
                <div class="chart-legend">
                  <span class="legend-dot"></span>
                  Volume
                </div>
              </div>
              <div class="chart-area">
                @if (summary.conversations_by_day && summary.conversations_by_day.length > 0) {
                  <div class="bar-chart">
                    @for (day of summary.conversations_by_day; track day.date) {
                      <div class="bar-col" [title]="day.count + ' chats on ' + day.date">
                        <div class="bar-value">{{ day.count }}</div>
                        <div class="bar-track">
                          <div class="bar" [style.height.%]="getBarHeight(day.count, summary)"></div>
                        </div>
                        <div class="bar-label">{{ formatDay(day.date) }}</div>
                      </div>
                    }
                  </div>
                } @else {
                  <div class="empty-chart">No conversation data yet</div>
                }
              </div>
            </div>

            <!-- Top Flows -->
            <div class="top-flows-section premium-card">
              <h3 class="card-title">Top Performing Flows</h3>
              @if (summary.top_flows && summary.top_flows.length > 0) {
                <div class="top-flows-list">
                  @for (flow of summary.top_flows; track flow.flow_id; let i = $index) {
                    <div class="flow-row">
                      <span class="flow-rank" [class]="'rank-' + (i + 1)">{{ i + 1 }}</span>
                      <div class="flow-info">
                        <span class="flow-name">{{ flow.name }}</span>
                        <div class="progress-track">
                          <div class="progress-bar" [style.width.%]="(flow.count / summary.total_conversations) * 100"></div>
                        </div>
                      </div>
                      <span class="flow-count">{{ flow.count }}</span>
                    </div>
                  }
                </div>
              } @else {
                <div class="empty-list">No data recorded yet</div>
              }
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .analytics-page {
      height: 100%; overflow-y: auto; padding: 40px; background: var(--background);
    }
    .page-header {
      display: flex; align-items: flex-start; justify-content: space-between;
      margin-bottom: 40px;
    }
    .header-top { display: flex; align-items: center; gap: 16px; margin-bottom: 4px; }
    .page-title { font-size: 32px; font-weight: 800; letter-spacing: -1px; color: var(--foreground); margin: 0; }
    .page-sub { font-size: 15px; color: var(--muted); margin: 0; }
    
    .badge-row { display: flex; gap: 8px; align-items: center; }
    .demo-badge {
      font-size: 10px; padding: 2px 10px; border-radius: 6px;
      background: rgba(245,158,11,0.1); color: #f59e0b;
      border: 1px solid rgba(245,158,11,0.2); font-weight: 700;
      text-transform: uppercase; letter-spacing: 0.5px;
    }
    
    .live-indicator {
      display: flex; align-items: center; gap: 6px; padding: 2px 10px;
      background: rgba(16,185,129,0.08); border: 1px solid rgba(16,185,129,0.2);
      border-radius: 6px;
    }
    .pulse-dot {
      width: 6px; height: 6px; border-radius: 50%; background: #10b981;
      animation: indicator-pulse 2s infinite;
    }
    @keyframes indicator-pulse {
      0% { transform: scale(0.8); opacity: 0.5; }
      50% { transform: scale(1.2); opacity: 1; }
      100% { transform: scale(0.8); opacity: 0.5; }
    }
    .live-text { font-size: 10px; font-weight: 800; color: #10b981; text-transform: uppercase; letter-spacing: 0.5px; }
    .syncing .pulse-dot { background: var(--accent); animation: none; }
    .syncing .live-text { color: var(--accent); }

    .refresh-btn {
      display: flex; align-items: center; gap: 8px; padding: 10px 20px;
      background: var(--card); border: 1px solid var(--card-border); border-radius: 12px;
      color: var(--foreground); font-family: 'Outfit'; font-weight: 700; font-size: 14px;
      cursor: pointer; transition: all 0.2s;
    }
    .refresh-btn:hover:not(:disabled) { border-color: var(--accent); background: var(--card-hover); }
    .refresh-btn:disabled { opacity: 0.5; cursor: not-allowed; }
    .btn-icon { font-size: 18px; line-height: 1; }
    .rotating { animation: rotate 1s linear infinite; }
    @keyframes rotate { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }

    .loading-full {
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      padding: 100px 0; gap: 20px; color: var(--muted);
    }
    .pulse-loader {
      width: 48px; height: 48px; border-radius: 50%; background: var(--accent);
      opacity: 0.2; animation: loader-pulse 1.5s infinite ease-in-out;
    }
    @keyframes loader-pulse {
      0% { transform: scale(0.5); opacity: 0.5; }
      100% { transform: scale(1.5); opacity: 0; }
    }

    .stats-grid {
      display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; margin-bottom: 32px;
    }
    .stat-card {
      padding: 24px; border-radius: 20px; display: flex; align-items: center; gap: 20px;
      background: var(--card); border: 1px solid var(--card-border);
    }
    .stat-icon-wrap {
      width: 52px; height: 52px; border-radius: 14px; display: flex;
      align-items: center; justify-content: center; font-size: 24px;
    }
    .stat-info { display: flex; flex-direction: column; }
    .stat-value { font-size: 28px; font-weight: 800; color: var(--foreground); letter-spacing: -0.5px; }
    .stat-label { font-size: 12px; color: var(--muted); font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; }

    .analytics-layout { display: grid; grid-template-columns: 1fr 340px; gap: 20px; align-items: start; }
    
    .chart-section { padding: 30px; border-radius: 20px; background: var(--card); border: 1px solid var(--card-border); }
    .chart-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 30px; }
    .card-title { font-size: 17px; font-weight: 800; color: var(--foreground); margin: 0; }
    .chart-legend { display: flex; align-items: center; gap: 8px; font-size: 12px; color: var(--muted); font-weight: 600; }
    .legend-dot { width: 8px; height: 8px; border-radius: 2px; background: var(--accent); }
    
    .chart-area { height: 240px; }
    .bar-chart {
      display: flex; align-items: flex-end; justify-content: space-between;
      gap: 16px; height: 100%; padding-bottom: 30px; position: relative;
    }
    .bar-col {
      flex: 1; display: flex; flex-direction: column; align-items: center;
      position: relative; height: 100%; justify-content: flex-end;
    }
    .bar-track { width: 100%; max-width: 44px; height: 100%; background: var(--card-hover); border-radius: 8px; position: relative; overflow: hidden; }
    .bar {
      position: absolute; bottom: 0; left: 0; right: 0;
      background: linear-gradient(to top, var(--accent), var(--accent-hover));
      border-radius: 8px; transition: height 0.6s cubic-bezier(0.4, 0, 0.2, 1);
    }
    .bar-label { position: absolute; bottom: -24px; font-size: 11px; color: var(--muted); font-weight: 700; text-transform: uppercase; }
    .bar-value { font-size: 12px; font-weight: 800; color: var(--foreground); margin-bottom: 8px; font-family: 'JetBrains Mono'; }

    .top-flows-section { padding: 30px; border-radius: 20px; background: var(--card); border: 1px solid var(--card-border); }
    .top-flows-list { display: flex; flex-direction: column; gap: 12px; margin-top: 24px; }
    .flow-row { display: flex; align-items: center; gap: 16px; padding: 4px 0; }
    .flow-rank {
      width: 28px; height: 28px; border-radius: 8px; display: flex;
      align-items: center; justify-content: center; font-size: 12px;
      font-weight: 800; font-family: 'JetBrains Mono';
      background: var(--card-hover); color: var(--muted);
    }
    .flow-rank.rank-1 { background: rgba(245,158,11,0.12); color: #f59e0b; }
    .flow-rank.rank-2 { background: rgba(var(--accent-rgb, 99, 102, 241), 0.12); color: var(--accent); }
    .flow-rank.rank-3 { background: rgba(16,185,129,0.12); color: #10b981; }
    
    .flow-info { flex: 1; display: flex; flex-direction: column; gap: 6px; }
    .flow-name { font-size: 13px; font-weight: 700; color: var(--foreground); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 180px; }
    .progress-track { width: 100%; height: 4px; background: var(--card-hover); border-radius: 2px; }
    .progress-bar { height: 100%; background: var(--accent); border-radius: 2px; transition: width 0.6s ease; }
    .flow-count { font-size: 14px; font-weight: 800; color: var(--foreground); font-family: 'JetBrains Mono'; }

    .animate-fade-in { animation: fadeIn 0.4s ease-out; }
    @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }

    @media (max-width: 1200px) {
      .stats-grid { grid-template-columns: repeat(2, 1fr); }
      .analytics-layout { grid-template-columns: 1fr; }
    }
  `],
})
export class AnalyticsComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);
  data = signal<AnalyticsSummary | null>(null);
  loading = signal(true);
  isDemo = signal(false);
  private pollInterval: any;

  private readonly DEMO_DATA: AnalyticsSummary = {
    total_conversations: 245,
    completed_conversations: 184,
    completion_rate: 75.1,
    avg_messages: 5.8,
    conversations_by_day: this.generateDemoDays(),
    top_flows: [
      { flow_id: 'demo-1', name: 'Lead Qualification Expert', count: 82 },
      { flow_id: 'demo-2', name: 'Technical Support Sync', count: 64 },
      { flow_id: 'demo-3', name: 'E-commerce Checkout Flow', count: 53 },
      { flow_id: 'demo-4', name: 'Hospital Triage Assistant', count: 46 },
    ],
  };

  ngOnInit(): void {
    this.loadAnalytics();
    // Start real-time polling every 30 seconds
    this.pollInterval = setInterval(() => {
      this.loadAnalytics(true);
    }, 30000);
  }

  ngOnDestroy(): void {
    if (this.pollInterval) {
      clearInterval(this.pollInterval);
    }
  }

  loadAnalytics(isPolling = false): void {
    if (!isPolling) this.loading.set(true);

    this.api.getAnalyticsSummary().subscribe({
      next: (d: any) => {
        if (d.total_conversations === 0 && !isPolling) {
          this.data.set(this.DEMO_DATA);
          this.isDemo.set(true);
        } else if (d.total_conversations > 0) {
          this.data.set(d);
          this.isDemo.set(false);
        }
        this.loading.set(false);
      },
      error: () => {
        if (!this.data()) {
          this.data.set(this.DEMO_DATA);
          this.isDemo.set(true);
        }
        this.loading.set(false);
      },
    });
  }

  private generateDemoDays(): { date: string; count: number }[] {
    const days: { date: string; count: number }[] = [];
    const today = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      days.push({
        date: d.toISOString().split('T')[0],
        count: Math.floor(Math.random() * 25) + 15,
      });
    }
    return days;
  }

  getStats(s: AnalyticsSummary) {
    return [
      { icon: '💬', label: 'Total Conversations', value: s.total_conversations, iconBg: 'rgba(99,102,241,0.15)', iconColor: '#6366f1' },
      { icon: '✓', label: 'Completed', value: s.completed_conversations, iconBg: 'rgba(16,185,129,0.15)', iconColor: '#10b981' },
      { icon: '%', label: 'Completion Rate', value: s.completion_rate.toFixed(1) + '%', iconBg: 'rgba(245,158,11,0.15)', iconColor: '#f59e0b' },
      { icon: '◈', label: 'Avg Messages', value: s.avg_messages.toFixed(1), iconBg: 'rgba(168,85,247,0.15)', iconColor: '#a855f7' },
    ];
  }

  getBarHeight(count: number, summary: AnalyticsSummary): number {
    const max = Math.max(...(summary.conversations_by_day || []).map(d => d.count), 1);
    return Math.max((count / max) * 100, 4); // Min 4% height to show something
  }

  formatDay(date: string): string {
    return new Date(date).toLocaleDateString('en-US', { weekday: 'short' });
  }
}
