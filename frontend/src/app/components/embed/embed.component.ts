import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FlowService } from '../../services/flow.service';
import { ApiService } from '../../services/api.service';
import { UiService } from '../../services/ui.service';
import type { Flow } from '../../models/types';

@Component({
  selector: 'app-embed',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="embed-page">
      <div class="embed-header">
        <h1 class="embed-title">⟐ Embed Widget</h1>
        <p class="embed-sub">Deploy your chatbot on any website with a single line of code.</p>
      </div>

      @if (flows().length === 0) {
        <div class="empty-state">
          <div class="empty-icon-box">
             <span class="empty-icon">⟐</span>
             <div class="empty-pulse"></div>
          </div>
          <h2>Ready to Deploy?</h2>
          <p>You haven't published any flows yet. Go to the Editor and hit <strong>Publish</strong> to generate your first embed code.</p>
          <button class="add-btn-premium" (click)="ui.setActiveView('dashboard')">View My Flows</button>
        </div>
      } @else {
        <div class="embed-grid">
          @for (flow of flows(); track flow.id) {
            <div class="embed-card" [class.selected]="selectedFlow()?.id === flow.id" (click)="selectFlow(flow)">
              <div class="embed-card-accent" [style.background]="flow.thumbnail_color || '#6366f1'"></div>
              <div class="embed-card-body">
                <h3>{{ flow.name }}</h3>
                <div class="embed-card-meta">
                  <span class="badge live">Live</span>
                  <span class="node-count">⬡ {{ flow.flow_data?.nodes?.length || 0 }} nodes</span>
                </div>
              </div>
            </div>
          }
        </div>

        @if (selectedFlow()) {
          <div class="embed-section animate-slide-up">
            <h2 class="section-title">📋 Embed Code</h2>
            <p class="section-sub">Copy and paste one of the following into your HTML page.</p>

            <div class="code-container">
              <div class="code-block-wrap">
                <div class="code-label">
                  <span>iFrame Embed</span>
                  <button class="copy-btn" (click)="copyCode('iframe')">
                    {{ copiedType() === 'iframe' ? '✓ Copied!' : '📋 Copy' }}
                  </button>
                </div>
                <pre class="code-block"><code>{{ getIframeCode() }}</code></pre>
              </div>

              <div class="code-block-wrap">
                <div class="code-label">
                  <span>Script Tag (Floating)</span>
                  <button class="copy-btn" (click)="copyCode('script')">
                    {{ copiedType() === 'script' ? '✓ Copied!' : '📋 Copy' }}
                  </button>
                </div>
                <pre class="code-block"><code>{{ getScriptCode() }}</code></pre>
              </div>

              <div class="code-block-wrap">
                <div class="code-label">
                  <span>Direct Chat Link</span>
                  <button class="copy-btn" (click)="copyCode('link')">
                    {{ copiedType() === 'link' ? '✓ Copied!' : '📋 Copy' }}
                  </button>
                </div>
                <pre class="code-block"><code>{{ getDirectLink() }}</code></pre>
              </div>
            </div>
          </div>

          <!-- Preview -->
          <div class="embed-section animate-slide-up" style="animation-delay: 0.1s;">
            <h2 class="section-title">👁 Widget Preview</h2>
            <div class="preview-frame">
              <div class="preview-header">
                <div class="preview-controls">
                  <div class="preview-dot" style="background: #ef4444;"></div>
                  <div class="preview-dot" style="background: #f59e0b;"></div>
                  <div class="preview-dot" style="background: #10b981;"></div>
                </div>
                <span class="preview-url">{{ getDirectLink() }}</span>
              </div>
              <div class="preview-body">
                <div class="preview-chat">
                  <div class="preview-msg bot">👋 Hi! This is a preview of <strong>{{ selectedFlow()?.name }}</strong>.</div>
                  <div class="preview-msg user">How does it look?</div>
                  <div class="preview-msg bot">It looks professional and ready to be deployed on your site!</div>
                </div>
                <div class="preview-input">
                  <input type="text" placeholder="Type a message..." disabled />
                  <button disabled>Send</button>
                </div>
              </div>
            </div>
          </div>
        }
      }
    </div>
  `,
  styleUrl: './embed.component.css',
})
export class EmbedComponent {
  private api = inject(ApiService);
  ui = inject(UiService);

  flows = signal<Flow[]>([]);
  selectedFlow = signal<Flow | null>(null);
  copiedType = signal<string | null>(null);

  ngOnInit(): void {
    this.api.listFlows().subscribe({
      next: (data: Flow[]) => {
        this.flows.set(data.filter(f => f.is_published));
        if (this.flows().length > 0) this.selectFlow(this.flows()[0]);
      },
    });
  }

  selectFlow(flow: Flow): void {
    this.selectedFlow.set(flow);
    this.copiedType.set(null);
  }

  getBaseUrl(): string {
    return window.location.origin;
  }

  getDirectLink(): string {
    const flow = this.selectedFlow();
    if (!flow) return '';
    // Standardized public chat URL
    return `${this.getBaseUrl()} / chat / public / ${flow.publish_token}`;
  }

  getIframeCode(): string {
    return `< iframe\n  src = "${this.getDirectLink()}"\n  width = "400"\n  height = "600"\n  style = "border:none; border-radius:16px; box-shadow: 0 12px 40px rgba(0,0,0,0.3);"\n  allow = "clipboard-write"\n > </iframe>`;
  }

  getScriptCode(): string {
    const flow = this.selectedFlow();
    if (!flow) return '';
    return `<!-- VSNAP.AI Widget -->\n<script>\n  (function() {\n    var d = document, s = d.createElement('iframe');\n    s.src = '${this.getDirectLink()}';\n    s.style = 'position:fixed; bottom:30px; right:30px; width:420px; height:650px; border:none; border-radius:24px; box-shadow:0 15px 50px rgba(0,0,0,0.4); z-index:999999;';\n    s.allow = 'clipboard-write';\n    d.body.appendChild(s);\n  })();\n</script>`;
  }

  copyCode(type: string): void {
    let text = '';
    switch (type) {
      case 'iframe': text = this.getIframeCode(); break;
      case 'script': text = this.getScriptCode(); break;
      case 'link': text = this.getDirectLink(); break;
    }
    navigator.clipboard.writeText(text);
    this.copiedType.set(type);
    setTimeout(() => this.copiedType.set(null), 2000);
  }
}
