import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { UiService } from '../../services/ui.service';
import { AuthService } from '../../services/auth.service';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="settings-page">
      <div class="settings-header">
        <h1 class="settings-title">⚙️ Settings</h1>
        <p class="settings-sub">Manage your account preferences and editor environment.</p>
      </div>

      <div class="settings-grid">
        <!-- Appearance Section -->
        <div class="settings-section">
          <h2 class="section-title">🎨 Appearance</h2>
          <div class="setting-card">
            <div class="setting-info">
              <div class="setting-label">Theme Mode</div>
              <div class="setting-desc">Switch between light and dark backgrounds.</div>
            </div>
            <button class="theme-toggle-btn" (click)="ui.toggleTheme()">
              {{ ui.theme() === 'dark' ? '🌙 Dark Mode' : '☀️ Light Mode' }}
            </button>
          </div>
        </div>

        <!-- Editor Preferences -->
        <div class="settings-section">
          <h2 class="section-title">🏗 Editor Preferences</h2>
          <div class="setting-card">
            <div class="setting-info">
              <div class="setting-label">Snap to Grid</div>
              <div class="setting-desc">Automatically align nodes to the background grid.</div>
            </div>
            <label class="switch">
              <input type="checkbox" [checked]="snapToGrid()" (change)="snapToGrid.set(!snapToGrid())">
              <span class="slider"></span>
            </label>
          </div>
          <div class="setting-card">
            <div class="setting-info">
              <div class="setting-label">Show Comments</div>
              <div class="setting-desc">Display node annotations on the canvas.</div>
            </div>
            <label class="switch">
              <input type="checkbox" [checked]="showComments()" (change)="showComments.set(!showComments())">
              <span class="slider"></span>
            </label>
          </div>
        </div>

        <!-- Account Section -->
        <div class="settings-section">
          <h2 class="section-title">👤 Profile</h2>
          <div class="profile-card">
            <div class="profile-avatar">{{ userInitials() }}</div>
            <div class="profile-info">
              <div class="profile-name">{{ userName() }}</div>
              <div class="profile-email">{{ userEmail() }}</div>
            </div>
            <button class="logout-btn" (click)="logout()">Logout</button>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .settings-page {
      height: 100%; overflow-y: auto; padding: 40px; background: var(--background);
      font-family: 'Outfit', sans-serif;
    }
    .settings-header { margin-bottom: 40px; }
    .settings-title { font-size: 32px; font-weight: 800; color: var(--foreground); margin-bottom: 8px; }
    .settings-sub { font-size: 15px; color: var(--muted); }

    .settings-grid { display: flex; flex-direction: column; gap: 40px; max-width: 800px; }
    .settings-section { display: flex; flex-direction: column; gap: 16px; }
    .section-title { font-size: 18px; font-weight: 700; color: var(--foreground); padding-bottom: 8px; border-bottom: 1px solid var(--card-border); }

    .setting-card {
      display: flex; align-items: center; justify-content: space-between;
      background: var(--card); border: 1px solid var(--card-border); border-radius: 16px;
      padding: 20px 24px; transition: all 0.2s;
    }
    .setting-card:hover { border-color: rgba(var(--accent-rgb, 99, 102, 241), 0.2); }
    .setting-label { font-size: 15px; font-weight: 700; color: var(--foreground); margin-bottom: 4px; }
    .setting-desc { font-size: 13px; color: var(--muted); }

    .theme-toggle-btn {
      padding: 10px 20px; background: var(--card-hover); border: 1px solid var(--card-border);
      border-radius: 12px; color: var(--foreground); font-size: 14px; font-weight: 600;
      cursor: pointer; transition: all 0.2s;
    }
    .theme-toggle-btn:hover { background: var(--card-border); border-color: var(--accent); }

    /* Switch styling */
    .switch { position: relative; display: inline-block; width: 44px; height: 24px; }
    .switch input { opacity: 0; width: 0; height: 0; }
    .slider {
      position: absolute; cursor: pointer; top: 0; left: 0; right: 0; bottom: 0;
      background-color: var(--card-border); transition: .4s; border-radius: 24px;
    }
    .slider:before {
      position: absolute; content: ""; height: 18px; width: 18px; left: 3px; bottom: 3px;
      background-color: white; transition: .4s; border-radius: 50%;
    }
    input:checked + .slider { background-color: var(--accent); }
    input:checked + .slider:before { transform: translateX(20px); }

    /* Profile Card */
    .profile-card {
      display: flex; align-items: center; gap: 20px;
      padding: 24px; background: linear-gradient(135deg, var(--card) 0%, var(--card-hover) 100%);
      border: 1px solid var(--card-border); border-radius: 20px;
    }
    .profile-avatar {
      width: 60px; height: 60px; border-radius: 50%; background: var(--accent);
      display: flex; align-items: center; justify-content: center;
      font-size: 20px; font-weight: 800; color: white;
      box-shadow: 0 0 20px rgba(var(--accent-rgb, 99, 102, 241), 0.3);
    }
    .profile-info { flex: 1; }
    .profile-name { font-size: 18px; font-weight: 700; color: var(--foreground); }
    .profile-email { font-size: 14px; color: var(--muted); }

    .logout-btn {
      padding: 10px 20px; background: rgba(239, 68, 68, 0.1); border: 1px solid rgba(239, 68, 68, 0.2);
      border-radius: 12px; color: #ef4444; font-size: 14px; font-weight: 600;
      cursor: pointer; transition: all 0.2s;
    }
    .logout-btn:hover { background: #ef4444; color: white; }
  `],
})
export class SettingsComponent {
  ui = inject(UiService);
  auth = inject(AuthService);
  private api = inject(ApiService);

  snapToGrid = signal(false);
  showComments = signal(true);

  userInitials() {
    const u = this.auth.user();
    if (!u) return '?';
    const name = (u as any).full_name || (u as any).email;
    return name.slice(0, 2).toUpperCase();
  }

  userName() {
    const u = this.auth.user();
    if (!u) return 'User';
    return (u as any).full_name || (u as any).email || 'User';
  }

  userEmail() {
    const u = this.auth.user();
    if (!u) return '';
    return (u as any).email || '';
  }

  logout() {
    this.auth.logout();
  }
}
