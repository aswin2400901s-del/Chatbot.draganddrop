import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AuthService } from './services/auth.service';
import { UiService } from './services/ui.service';
import { LoginComponent } from './components/login/login.component';
import { SidebarComponent } from './components/sidebar/sidebar.component';
import { DashboardComponent } from './components/dashboard/dashboard.component';
import { EditorComponent } from './components/editor/editor.component';
import { AnalyticsComponent } from './components/analytics/analytics.component';
import { RagManagerComponent } from './components/rag-manager/rag-manager.component';
import { VariablesComponent } from './components/variables/variables.component';

import { DocsComponent } from './components/docs/docs.component';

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
    RagManagerComponent,
    VariablesComponent,

    DocsComponent,
  ],
  template: `
    @if (!auth.isAuthenticated()) {
      <app-login />
    } @else {
      <div class="app-shell">
        <app-sidebar />
        <main class="main-content">
          @switch (ui.activeView()) {
            @case ('dashboard') { <app-dashboard /> }
            @case ('editor') { <app-editor /> }
            @case ('analytics') { <app-analytics /> }
            @case ('rag') { <app-rag-manager /> }
            @case ('variables') { <app-variables /> }
            @case ('templates') { <app-dashboard [showTemplates]="true" /> }
            @case ('docs') { <app-docs /> }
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
      background: #080810;
      color: #e2e8f0;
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

  constructor() { }
}
