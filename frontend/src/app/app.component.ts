import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AuthService } from './services/auth.service';
import { UiService } from './services/ui.service';
import { LoginComponent } from './components/login/login.component';
import { SidebarComponent } from './components/sidebar/sidebar.component';
import { DashboardComponent } from './components/dashboard/dashboard.component';
import { EditorComponent } from './components/editor/editor.component';
import { AnalyticsComponent } from './components/analytics/analytics.component';
import { VariablesComponent } from './components/variables/variables.component';

import { LogsComponent } from './components/logs/logs.component';
import { EmbedComponent } from './components/embed/embed.component';
import { SettingsComponent } from './components/settings/settings.component';
import { KnowledgeBaseComponent } from './components/knowledge-base/knowledge-base.component';
import { OauthCallbackComponent } from './components/oauth-callback/oauth-callback.component';
import { PublicChatComponent } from './components/public-chat/public-chat.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    LoginComponent,
    SidebarComponent,
    DashboardComponent,
    EditorComponent,
    AnalyticsComponent,
    VariablesComponent,

    LogsComponent,
    EmbedComponent,
    SettingsComponent,
    KnowledgeBaseComponent,
    OauthCallbackComponent,
    PublicChatComponent,
  ],
  template: `
    @if (isOauthCallback()) {
      <app-oauth-callback />
    } @else if (isPublicChat()) {
      <app-public-chat />
    } @else if (!auth.isAuthenticated()) {
      <app-login />
    } @else {
      <div class="app-shell">
        <app-sidebar />
        <main class="main-content">
          @switch (ui.activeView()) {
            @case ('dashboard') { <app-dashboard /> }
            @case ('editor') { <app-editor /> }
            @case ('analytics') { <app-analytics /> }
            @case ('variables') { <app-variables /> }
            @case ('templates') { <app-dashboard [showTemplates]="true" /> }
            @case ('logs') { <app-logs /> }
            @case ('embed') { <app-embed /> }
            @case ('knowledge') { <app-knowledge-base /> }
            @case ('settings') { <app-settings /> }
          }
        </main>
      </div>
    }
  `,
  styles: [`
    .app-shell {
      display: flex;
      height: 100vh;
      overflow: hidden;
      background: var(--background);
      color: var(--foreground);
    }
    .main-content {
      flex: 1;
      overflow: hidden;
      position: relative;
    }
  `],
})
export class AppComponent {
  auth = inject(AuthService);
  ui = inject(UiService);
  isOauthCallback = () => window.location.pathname === '/oauth-callback';
  isPublicChat = () => window.location.pathname.startsWith('/chat/public/');

  constructor() { }
}
