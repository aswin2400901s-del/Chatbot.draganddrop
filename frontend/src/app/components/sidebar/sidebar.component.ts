import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { UiService } from '../../services/ui.service';
import { AuthService } from '../../services/auth.service';
import type { ViewType } from '../../models/types';

interface NavItem {
  key: ViewType;
  icon: string;
  label: string;
}

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule],
  template: `
    <aside class="sidebar" [class.collapsed]="!ui.sidebarOpen()">
      <!-- Logo -->
      <div class="sidebar-header">
        <div class="logo-icon">◈</div>
        @if (ui.sidebarOpen()) {
          <div class="logo-text">
            <div class="logo-name">VSNAP.AI</div>
            <div class="logo-sub">AI Chatbot Builder</div>
          </div>
        }
      </div>

      <!-- Navigation -->
      <nav class="sidebar-nav">
        @for (item of navItems; track item.key) {
          <button
            class="nav-item"
            [class.active]="ui.activeView() === item.key"
            (click)="ui.setActiveView(item.key)"
            [title]="item.label">
            <span class="nav-icon">{{ item.icon }}</span>
            @if (ui.sidebarOpen()) {
              <span class="nav-label">{{ item.label }}</span>
            }
          </button>
        }
      </nav>

      <!-- User section -->
      <div class="sidebar-footer">
        @if (ui.sidebarOpen()) {
          <div class="user-info">
            <div class="user-avatar">{{ getInitials() }}</div>
            <div class="user-details">
              <div class="user-name">{{ auth.user()?.full_name || auth.user()?.email }}</div>
              <div class="user-email">{{ auth.user()?.email }}</div>
            </div>
          </div>
        }
        <button class="nav-item logout-btn" (click)="auth.logout()" title="Logout">
          <span class="nav-icon">⏻</span>
          @if (ui.sidebarOpen()) {
            <span class="nav-label">Logout</span>
          }
        </button>
        <button class="nav-item fullscreen-btn fullscreen-primary" (click)="ui.toggleFullscreen()" [title]="ui.fullscreen() ? 'Exit Fullscreen' : 'Enter Fullscreen'">
          <span class="nav-icon">{{ ui.fullscreen() ? '❐' : '⛶' }}</span>
          @if (ui.sidebarOpen()) {
            <span class="nav-label"><strong>{{ ui.fullscreen() ? 'Exit Fullscreen' : 'Enter Fullscreen' }}</strong></span>
          }
        </button>
        <button class="nav-item theme-btn" (click)="ui.toggleTheme()" [title]="ui.theme() === 'dark' ? 'Switch to Light' : 'Switch to Dark'">
          <span class="nav-icon">{{ ui.theme() === 'dark' ? '☀' : '🌙' }}</span>
          @if (ui.sidebarOpen()) {
            <span class="nav-label">{{ ui.theme() === 'dark' ? 'Light Mode' : 'Dark Mode' }}</span>
          }
        </button>
        <button class="collapse-btn" (click)="ui.setSidebarOpen(!ui.sidebarOpen())">
          <span>{{ ui.sidebarOpen() ? '◂' : '▸' }}</span>
        </button>
      </div>
    </aside>
  `,
  styles: [`
    .sidebar {
      display: flex;
      flex-direction: column;
      width: 256px;
      border-right: 1px solid var(--card-border);
      background: var(--sidebar-bg);
      transition: width 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      position: relative;
      z-index: 100;
    }
    .sidebar.collapsed { 
      width: 0; 
      overflow: hidden;
      border: none;
    }

    .sidebar-header {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 20px 16px;
      border-bottom: 1px solid var(--card-border);
    }
    .logo-icon {
      font-size: 28px;
      color: var(--accent);
      flex-shrink: 0;
    }
    .logo-name {
      font-weight: 800;
      font-size: 16px;
      letter-spacing: -0.5px;
      color: var(--foreground);
    }
    .logo-sub {
      font-size: 10px;
      color: var(--muted);
      font-family: 'JetBrains Mono', monospace;
      letter-spacing: 0.5px;
    }

    .sidebar-nav {
      flex: 1;
      padding: 12px 8px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .nav-item {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 14px;
      border-radius: 12px;
      border: none;
      background: none;
      color: var(--muted);
      font-size: 13px;
      font-weight: 600;
      font-family: 'Outfit', sans-serif;
      cursor: pointer;
      transition: all 0.2s;
      width: 100%;
      text-align: left;
    }
    .nav-item:hover {
      background: var(--card-hover);
      color: var(--foreground);
    }
    .nav-item.active {
      background: rgba(99, 102, 241, 0.08);
      color: var(--accent);
    }
    .nav-icon { font-size: 18px; flex-shrink: 0; width: 24px; text-align: center; }
    .nav-label { white-space: nowrap; }

    .sidebar-footer {
      border-top: 1px solid #1e1e35;
      padding: 12px 8px;
    }
    .user-info {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 12px;
      margin-bottom: 8px;
    }
    .user-avatar {
      width: 32px;
      height: 32px;
      border-radius: 10px;
      background: linear-gradient(135deg, #6366f1, #8b5cf6);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 12px;
      font-weight: 700;
      color: white;
      flex-shrink: 0;
    }
    .user-details { overflow: hidden; }
    .user-name {
      font-size: 12px;
      font-weight: 600;
      color: #e2e8f0;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .user-email {
      font-size: 10px;
      color: #64748b;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .logout-btn:hover { color: #ef4444 !important; }

    .collapse-btn {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      padding: 8px;
      border: none;
      background: none;
      color: #64748b;
      cursor: pointer;
      border-radius: 8px;
      transition: all 0.2s;
      font-size: 14px;
    }
    .collapse-btn:hover { background: #12121f; color: #94a3b8; }

    .fullscreen-primary {
      background: rgba(99, 102, 241, 0.05) !important;
      border: 1px dashed rgba(99, 102, 241, 0.2) !important;
      margin-top: 4px;
      margin-bottom: 4px;
    }
    .fullscreen-primary:hover {
      background: rgba(99, 102, 241, 0.1) !important;
      border-color: var(--accent) !important;
    }
    .fullscreen-primary .nav-icon {
      color: var(--accent);
      text-shadow: 0 0 8px rgba(99, 102, 241, 0.4);
    }
  `],
})
export class SidebarComponent {
  ui = inject(UiService);
  auth = inject(AuthService);

  navItems: NavItem[] = [
    { key: 'dashboard', icon: '⬡', label: 'Flows' },
    { key: 'editor', icon: '✦', label: 'Editor' },
    { key: 'analytics', icon: '◈', label: 'Analytics' },
    { key: 'variables', icon: '{ }', label: 'Variables' },
    { key: 'templates', icon: '◑', label: 'Templates' },
    { key: 'embed', icon: '⟐', label: 'Embed' },
    { key: 'logs', icon: '📋', label: 'Chat Logs' },
    { key: 'knowledge', icon: '📚', label: 'Knowledge Base' },
    { key: 'settings', icon: '⚙️', label: 'Settings' },
  ];

  getInitials(): string {
    const u = this.auth.user();
    if (!u) return '?';
    const name = u.full_name || u.email;
    return name.slice(0, 2).toUpperCase();
  }
}
