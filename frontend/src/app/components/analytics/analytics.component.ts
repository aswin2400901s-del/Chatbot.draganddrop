import { Component, inject, signal, OnInit } from '@angular/core';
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
        <h1 class="page-title">Analytics</h1>
        <p class="page-sub">Conversation metrics &amp; performance data</p>
      </div>

      @if (loading()) {
        <div class="loading-text animate-pulse-soft">Loading analytics...</div>
      }

      @if (data(); as summary) {
        <!-- Stats Grid -->
        <div class="stats-grid">
          @for (stat of getStats(summary); track stat.label) {
            <div class="stat-card premium-card">
              <div class="stat-icon" [style.background]="stat.iconBg" [style.color]="stat.iconColor">{{ stat.icon }}</div>
              <div class="stat-value">{{ stat.value }}</div>
              <div class="stat-label">{{ stat.label }}</div>
            </div>
          }
        </div>

        <!-- Chart -->
        <div class="chart-section premium-card">
          <h3 class="chart-title">7-Day Conversation Velocity</h3>
          <div class="chart-area">
            @if (summary.conversations_by_day && summary.conversations_by_day.length > 0) {
              <div class="bar-chart">
                @for (day of summary.conversations_by_day; track day.date) {
                  <div class="bar-col">
                    <div class="bar" [style.height.%]="getBarHeight(day.count, summary)"></div>
                    <div class="bar-label">{{ formatDay(day.date) }}</div>
                    <div class="bar-value">{{ day.count }}</div>
                  </div>
                }
              </div>
            } @else {
              <div class="empty-chart">No conversation data yet</div>
            }
          </div>
        </div>
      }
    </div>
  `,
    styles: [`
    .analytics-page {
      height: 100%;
      overflow-y: auto;
      padding: 32px;
      background: #080810;
    }
    .page-header { margin-bottom: 32px; }
    .page-title { font-size: 28px; font-weight: 800; letter-spacing: -0.5px; color: #f1f5f9; margin-bottom: 4px; }
    .page-sub { font-size: 14px; color: #64748b; }
    .loading-text { color: #64748b; text-align: center; padding: 40px; font-size: 14px; }

    .stats-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 16px;
      margin-bottom: 32px;
    }
    .stat-card {
      padding: 24px;
      border-radius: 16px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .stat-icon {
      width: 40px;
      height: 40px;
      border-radius: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 18px;
    }
    .stat-value { font-size: 32px; font-weight: 800; color: #f1f5f9; letter-spacing: -1px; }
    .stat-label { font-size: 13px; color: #64748b; font-weight: 500; }

    .chart-section {
      padding: 24px;
      border-radius: 16px;
    }
    .chart-title { font-size: 16px; font-weight: 700; color: #f1f5f9; margin-bottom: 20px; }
    .chart-area { height: 200px; }

    .bar-chart {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 12px;
      height: 100%;
      padding-bottom: 30px;
      position: relative;
    }
    .bar-col {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      position: relative;
      height: 100%;
      justify-content: flex-end;
    }
    .bar {
      width: 100%;
      max-width: 40px;
      background: linear-gradient(to top, #6366f1, #818cf8);
      border-radius: 6px 6px 0 0;
      min-height: 4px;
      transition: height 0.5s ease;
    }
    .bar-label {
      position: absolute;
      bottom: 0;
      font-size: 10px;
      color: #64748b;
      font-family: 'JetBrains Mono', monospace;
    }
    .bar-value {
      font-size: 11px;
      color: #94a3b8;
      font-family: 'JetBrains Mono', monospace;
      margin-bottom: 4px;
    }
    .empty-chart {
      display: flex;
      align-items: center;
      justify-content: center;
      height: 100%;
      color: #475569;
      font-size: 14px;
    }
  `],
})
export class AnalyticsComponent implements OnInit {
    private api = inject(ApiService);
    data = signal<AnalyticsSummary | null>(null);
    loading = signal(true);

    ngOnInit(): void {
        this.api.getAnalyticsSummary().subscribe({
            next: (d: any) => { this.data.set(d); this.loading.set(false); },
            error: () => this.loading.set(false),
        });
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
        return (count / max) * 100;
    }

    formatDay(date: string): string {
        return new Date(date).toLocaleDateString('en-US', { weekday: 'short' });
    }
}
