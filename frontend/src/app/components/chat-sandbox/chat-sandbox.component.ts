import { Component, inject, signal, ElementRef, ViewChild, AfterViewChecked } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../services/api.service';
import { FlowService } from '../../services/flow.service';
import type { ChatMessage } from '../../models/types';

@Component({
  selector: 'app-chat-sandbox',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="sandbox glass">
      <div class="sandbox-header">
        <div class="header-info">
          <span class="sandbox-icon">💬</span>
          <div>
            <h3 class="sandbox-title">{{ flowService.currentFlow()?.name || 'Chat Sandbox' }}</h3>
            <span class="sandbox-sub">Live Preview</span>
          </div>
        </div>
        <button class="reset-btn" (click)="resetChat()" title="Clear Conversation">↺ Reset</button>
      </div>
  
      <div class="messages" #messagesContainer>
        @if (messages().length === 0) {
          <div class="empty-chat">
            <div class="empty-icon">✧</div>
            <p>Send a message to start testing your flow</p>
          </div>
        }
  
        @for (msg of messages(); track msg.id) {
          <div class="msg" [class.user]="msg.role === 'user'" [class.bot]="msg.role === 'bot'" [class.prompt]="msg.role === 'input_prompt'">
            <div class="bubble-container">
              @if (msg.role === 'input_prompt') {
                <div class="prompt-bubble">{{ msg.content }}</div>
              } @else {
                <div [class]="msg.role === 'user' ? 'chat-bubble-user' : 'chat-bubble-bot'" [innerHTML]="renderMarkdown(msg.content)"></div>
              }
              @if (msg.buttons && msg.buttons.length > 0) {
                <div class="msg-buttons">
                  @for (btn of msg.buttons; track btn) {
                    <button
                      class="quick-reply"
                      (click)="sendQuickReply(btn, msg.id)"
                      [disabled]="answeredMsgIds().has(msg.id)">
                      {{ btn }}
                    </button>
                  }
                </div>
              }
            </div>
          </div>
        }
  
        @if (typing()) {
          <div class="msg bot">
            <div class="chat-bubble-bot typing-container">
              <div class="typing-indicator">
                <div class="typing-dot" style="animation-delay: 0s"></div>
                <div class="typing-dot" style="animation-delay: 0.2s"></div>
                <div class="typing-dot" style="animation-delay: 0.4s"></div>
              </div>
              <span class="typing-text">AI is thinking... (Complex tasks may take longer)</span>
            </div>
          </div>
        }
      </div>
  
      <div class="input-area">
        <input
          type="text"
          [(ngModel)]="input"
          placeholder="Type a message..."
          class="chat-input"
          (keydown.enter)="sendMessage()"
          [disabled]="typing()" />
        <button class="send-btn glow-primary" (click)="sendMessage()" [disabled]="typing() || !input.trim()">
          ➤
        </button>
      </div>
    </div>
  `,
  styles: [`
    .sandbox {
      display: flex;
      flex-direction: column;
      height: 100%;
      background: var(--background);
      border-left: 1px solid var(--card-border);
    }
    .sandbox-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 16px 20px;
      border-bottom: 1px solid var(--card-border);
    }
    .header-info { display: flex; align-items: center; gap: 10px; }
    .sandbox-icon { font-size: 18px; }
    .sandbox-title { font-size: 14px; font-weight: 700; color: var(--foreground); margin: 0; }
    .sandbox-sub { font-size: 10px; color: var(--muted); font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; }
    .reset-btn {
      padding: 6px 14px; background: var(--card-hover); border: 1px solid var(--card-border);
      border-radius: 10px; color: var(--muted); font-size: 11px; font-weight: 700; cursor: pointer;
      text-transform: uppercase; letter-spacing: 0.5px; transition: all 0.2s;
    }
    .reset-btn:hover { background: rgba(239,68,68,0.05); border-color: #ef444433; color: #ef4444; }

    .messages {
      flex: 1;
      overflow-y: auto;
      padding: 24px 20px;
      display: flex;
      flex-direction: column;
      gap: 20px;
    }
    .empty-chat {
      flex: 1; display: flex; flex-direction: column; align-items: center;
      justify-content: center; color: var(--subtle); gap: 12px;
    }
    .empty-icon { font-size: 40px; opacity: 0.3; }
    .empty-chat p { font-size: 13px; font-weight: 500; }

    .msg { display: flex; animation: fadeIn 0.3s ease-out; }
    .msg.user { justify-content: flex-end; }
    .msg.bot { justify-content: flex-start; }
    .msg.prompt { justify-content: flex-start; }
    
    .bubble-container { 
      display: flex; 
      flex-direction: column; 
      gap: 8px; 
      max-width: 85%; 
      min-width: 0;
      word-wrap: break-word;
      overflow-wrap: break-word;
    }
    .msg.user .bubble-container { align-items: flex-end; }

    /* Input prompt — subtle system hint style */
    .prompt-bubble {
      font-size: 13px;
      color: var(--muted);
      font-style: italic;
      padding: 8px 14px;
      background: rgba(var(--accent-rgb, 99, 102, 241), 0.06);
      border: 1px dashed rgba(var(--accent-rgb, 99, 102, 241), 0.2);
      border-radius: 12px;
      max-width: 100%;
      word-wrap: break-word;
      overflow-wrap: break-word;
      min-width: 0;
    }

    .chat-bubble-bot.typing-container { 
      padding: 12px 20px; 
      display: flex; 
      align-items: center; 
      gap: 12px;
      background: var(--card-hover);
      border: 1px solid var(--card-border);
      border-radius: 18px 18px 18px 4px;
      max-width: 100%;
      min-width: 0;
    }
    .typing-text { font-size: 12px; color: var(--muted); font-weight: 500; }
    
    .msg-buttons { 
      display: flex; 
      flex-wrap: wrap; 
      gap: 6px; 
      margin-top: 4px;
      max-width: 100%;
      min-width: 0;
    }
    .quick-reply {
      padding: 8px 16px; background: var(--card-hover); border: 1px solid var(--card-border);
      border-radius: 20px; color: var(--accent); font-size: 12px; font-weight: 600;
      cursor: pointer; transition: all 0.2s; font-family: 'Outfit';
    }
    .quick-reply:hover:not(:disabled) { background: var(--accent); color: white; border-color: var(--accent); transform: translateY(-2px); }
    .quick-reply:disabled {
      opacity: 0.4; cursor: not-allowed; transform: none;
      background: rgba(var(--accent-rgb, 99, 102, 241), 0.08); border-color: transparent;
    }

    .input-area {
      display: flex;
      gap: 10px;
      padding: 20px;
      border-top: 1px solid var(--card-border);
      background: var(--toolbar-bg);
    }
    .chat-input {
      flex: 1;
      padding: 12px 16px;
      background: var(--card-hover);
      border: 1px solid var(--card-border);
      border-radius: 14px;
      color: var(--foreground);
      font-family: 'Outfit', sans-serif;
      font-size: 14px;
      outline: none;
      transition: border-color 0.2s;
    }
    .chat-input:focus { border-color: var(--accent); box-shadow: 0 0 0 2px rgba(var(--accent-rgb, 99, 102, 241), 0.1); }
    .chat-input::placeholder { color: var(--subtle); }

    .send-btn {
      width: 44px; height: 44px;
      background: var(--accent);
      border: none;
      border-radius: 14px;
      color: white;
      font-size: 18px;
      cursor: pointer;
      transition: all 0.2s;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .send-btn:hover { background: var(--accent-hover); transform: scale(1.05); }
    .send-btn:disabled { opacity: 0.5; cursor: not-allowed; transform: none; }

    /* Chat bubble base styles */
    :host ::ng-deep .chat-bubble-bot,
    :host ::ng-deep .chat-bubble-user {
      word-wrap: break-word;
      overflow-wrap: break-word;
      word-break: break-word;
      white-space: normal;
      display: block;
      max-width: 100%;
      min-width: 0;
    }

    /* Markdown inside bot bubbles */
    :host ::ng-deep .chat-bubble-bot {
      padding: 14px 18px;
      background: var(--card-hover);
      border: 1px solid var(--card-border);
      border-radius: 18px 18px 4px 18px;
      font-size: 14px;
      line-height: 1.5;
      max-width: 100%;
      min-width: 0;
    }

    :host ::ng-deep .chat-bubble-user {
      padding: 14px 18px;
      background: var(--accent);
      color: white;
      border-radius: 18px 18px 18px 4px;
      font-size: 14px;
      line-height: 1.5;
      max-width: 100%;
      min-width: 0;
    }

    :host ::ng-deep .chat-bubble-bot strong { font-weight: 700; color: var(--foreground); }
    :host ::ng-deep .chat-bubble-bot em { font-style: italic; }
    
    :host ::ng-deep .chat-bubble-user strong { font-weight: 700; }
    :host ::ng-deep .chat-bubble-user em { font-style: italic; }

    :host ::ng-deep .chat-bubble-bot h1,
    :host ::ng-deep .chat-bubble-bot h2,
    :host ::ng-deep .chat-bubble-bot h3,
    :host ::ng-deep .chat-bubble-bot h4 {
      margin: 12px 0 6px 0;
      font-weight: 700;
      color: var(--foreground);
    }

    :host ::ng-deep .chat-bubble-bot h1 { font-size: 16px; }
    :host ::ng-deep .chat-bubble-bot h2 { font-size: 15px; }
    :host ::ng-deep .chat-bubble-bot h3 { font-size: 14px; }

    :host ::ng-deep .chat-bubble-bot p { 
      margin: 0 0 8px 0; 
      word-wrap: break-word;
    }
    :host ::ng-deep .chat-bubble-bot p:last-child { margin-bottom: 0; }

    :host ::ng-deep .chat-bubble-user p { 
      margin: 0 0 8px 0; 
      word-wrap: break-word;
    }
    :host ::ng-deep .chat-bubble-user p:last-child { margin-bottom: 0; }

    :host ::ng-deep .chat-bubble-bot a {
      color: var(--accent);
      text-decoration: none;
      font-weight: 600;
      word-wrap: break-word;
      word-break: break-all;
      transition: opacity 0.2s;
    }
    :host ::ng-deep .chat-bubble-bot a:hover { opacity: 0.7; text-decoration: underline; }

    :host ::ng-deep .chat-bubble-user a {
      color: rgba(255, 255, 255, 0.9);
      text-decoration: underline;
      font-weight: 600;
      word-wrap: break-word;
      word-break: break-all;
      transition: opacity 0.2s;
    }
    :host ::ng-deep .chat-bubble-user a:hover { opacity: 0.8; }

    :host ::ng-deep .chat-bubble-bot ul,
    :host ::ng-deep .chat-bubble-bot ol,
    :host ::ng-deep .chat-bubble-user ul,
    :host ::ng-deep .chat-bubble-user ol {
      margin: 8px 0 8px 20px;
      padding: 0;
    }

    :host ::ng-deep .chat-bubble-bot li,
    :host ::ng-deep .chat-bubble-user li {
      margin: 4px 0;
      line-height: 1.6;
      word-wrap: break-word;
    }

    :host ::ng-deep .chat-bubble-bot code {
      background: rgba(var(--accent-rgb, 99, 102, 241), 0.1);
      padding: 2px 6px;
      border-radius: 4px;
      font-family: 'Courier New', monospace;
      font-size: 13px;
      word-break: break-word;
    }

    :host ::ng-deep .chat-bubble-user code {
      background: rgba(255, 255, 255, 0.2);
      padding: 2px 6px;
      border-radius: 4px;
      font-family: 'Courier New', monospace;
      font-size: 13px;
      word-break: break-word;
    }

    :host ::ng-deep .chat-bubble-bot blockquote {
      margin: 8px 0;
      padding: 0 0 0 12px;
      border-left: 3px solid var(--accent);
      color: var(--muted);
      font-style: italic;
    }

    :host ::ng-deep .chat-bubble-user blockquote {
      margin: 8px 0;
      padding: 0 0 0 12px;
      border-left: 3px solid rgba(255, 255, 255, 0.5);
      color: rgba(255, 255, 255, 0.9);
      font-style: italic;
    }
  `],
})
export class ChatSandboxComponent implements AfterViewChecked {
  @ViewChild('messagesContainer') messagesContainer!: ElementRef;

  private api = inject(ApiService);
  flowService = inject(FlowService);

  messages = signal<ChatMessage[]>([]);
  answeredMsgIds = signal<Set<string>>(new Set());
  input = '';
  typing = signal(false);
  private sessionId = this.generateId();
  private hasSavedOnce = false;

  ngAfterViewChecked(): void {
    this.scrollToBottom();
  }

  /** Enhanced markdown to HTML converter for bot messages */
  renderMarkdown(text: string): string {
    if (!text) return '';
    let html = this.escapeHtml(text);
    
    // Convert URLs to clickable links - handle both http:// and plain www.
    html = html.replace(
      /(?:https?:\/\/|www\.)[^\s\)]+/g,
      (match) => {
        const href = match.startsWith('http') ? match : 'https://' + match;
        return `<a href="${href}" target="_blank" rel="noopener noreferrer" style="display:inline-block;word-break:break-all;overflow-wrap:break-word;max-width:100%;">${match}</a>`;
      }
    );

    // Headers: # Header, ## Header, etc.
    html = html.replace(/^### (.+)$/gm, '<h3 style="margin:12px 0 6px 0;font-weight:700;">$1</h3>');
    html = html.replace(/^## (.+)$/gm, '<h2 style="margin:12px 0 6px 0;font-weight:700;">$1</h2>');
    html = html.replace(/^# (.+)$/gm, '<h1 style="margin:12px 0 6px 0;font-weight:700;">$1</h1>');

    // Bold: **text**
    html = html.replace(/\*\*(.+?)\*\*/g, '<strong style="font-weight:700;">$1</strong>');
    
    // Italic: *text*
    html = html.replace(/\*(.+?)\*/g, '<em style="font-style:italic;">$1</em>');

    // Inline code: `code`
    html = html.replace(/`([^`]+)`/g, '<code style="background:rgba(99,102,241,0.1);padding:2px 6px;border-radius:4px;font-family:\'Courier New\',monospace;word-break:break-all;">$1</code>');

    // Blockquotes: > text
    html = html.replace(/^&gt; (.+)$/gm, '<blockquote style="margin:8px 0;padding:0 0 0 12px;border-left:3px solid;color:#888;font-style:italic;">$1</blockquote>');

    // Unordered lists: - item or * item
    html = this.convertLists(html);

    // Paragraphs: convert double newlines to paragraph breaks
    const paragraphs = html.split(/(?:\r?\n){2,}/);
    html = paragraphs
      .map(para => {
        // Skip if already wrapped in tags
        if (para.match(/^<[h|ul|ol|blockquote]/)) {
          return para;
        }
        // Skip empty
        if (para.trim() === '') {
          return '';
        }
        return `<p style="margin:0 0 8px 0;word-wrap:break-word;word-break:break-word;overflow-wrap:break-word;">${para.replace(/\r?\n/g, '<br>')}</p>`;
      })
      .filter(p => p !== '')
      .join('');

    return html;
  }

  /** Convert markdown lists to HTML */
  private convertLists(html: string): string {
    // Unordered lists
    const ulPattern = /^(?:[-*]\s.+(?:\r?\n|$))+/gm;
    html = html.replace(ulPattern, (match) => {
      const items = match
        .split(/\r?\n/)
        .filter(line => line.trim().match(/^[-*]\s/))
        .map(line => `<li style="margin:4px 0;line-height:1.6;word-wrap:break-word;">${line.replace(/^[-*]\s/, '')}</li>`)
        .join('');
      return `<ul style="margin:8px 0 8px 20px;padding:0;">${items}</ul>`;
    });

    // Ordered lists
    const olPattern = /^(?:\d+\.\s.+(?:\r?\n|$))+/gm;
    html = html.replace(olPattern, (match) => {
      const items = match
        .split(/\r?\n/)
        .filter(line => line.trim().match(/^\d+\.\s/))
        .map(line => `<li style="margin:4px 0;line-height:1.6;word-wrap:break-word;">${line.replace(/^\d+\.\s/, '')}</li>`)
        .join('');
      return `<ol style="margin:8px 0 8px 20px;padding:0;">${items}</ol>`;
    });

    return html;
  }

  private escapeHtml(str: string): string {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  sendMessage(): void {
    const text = this.input.trim();
    if (!text) return;
    this.execute(text);
    this.input = '';
  }

  sendQuickReply(text: string, msgId: string): void {
    // Mark this message's buttons as answered
    this.answeredMsgIds.update(ids => {
      const next = new Set(ids);
      next.add(msgId);
      return next;
    });
    this.execute(text);
  }

  private execute(text: string): void {
    const flow = this.flowService.currentFlow();
    if (!flow?.id) return;

    const userMsg: ChatMessage = {
      id: this.generateId(),
      role: 'user',
      content: text,
      timestamp: new Date(),
    };
    this.messages.update(m => [...m, userMsg]);
    this.typing.set(true);

    // Auto-save before first execution to ensure server has latest flow data
    if (!this.hasSavedOnce) {
      this.hasSavedOnce = true;
      this.api.updateFlow(flow.id, {
        name: flow.name,
        flow_data: { nodes: this.flowService.nodes(), edges: this.flowService.edges() },
      }).subscribe({
        next: () => {
          this.flowService.isDirty.set(false);
          this.doExecute(flow.id, text);
        },
        error: () => {
          // Even if save fails, try executing anyway
          this.doExecute(flow.id, text);
        },
      });
    } else {
      this.doExecute(flow.id, text);
    }
  }

  private doExecute(flowId: string, text: string): void {
    this.api.executeFlow(flowId, this.sessionId, text).subscribe({
      next: (res: any) => {
        const botMessages: ChatMessage[] = (res.messages || []).map((m: any) => ({
          id: this.generateId(),
          role: m.type === 'user' ? 'user' as const : m.type === 'input_prompt' ? 'input_prompt' as const : 'bot' as const,
          content: m.content,
          buttons: m.buttons,
          timestamp: new Date(),
        }));
        this.messages.update(m => [...m, ...botMessages]);
        this.typing.set(false);
      },
      error: (err) => {
        let errorText = '⚠ Error executing flow.';
        if (err.status === 404) {
          errorText = '⚠ Flow not found. Try saving first (Ctrl+S).';
        } else if (err.status === 500) {
          errorText = '⚠ Server error. Check the backend logs for details.';
        } else if (err.status === 0) {
          errorText = '⚠ Cannot reach server. Make sure the backend is running.';
        }
        const errMsg: ChatMessage = {
          id: this.generateId(),
          role: 'bot',
          content: errorText,
          timestamp: new Date(),
        };
        this.messages.update(m => [...m, errMsg]);
        this.typing.set(false);
      },
    });
  }

  resetChat(): void {
    this.messages.set([]);
    this.answeredMsgIds.set(new Set());
    this.sessionId = this.generateId();
    this.hasSavedOnce = false;
  }

  private scrollToBottom(): void {
    try {
      const element = this.messagesContainer?.nativeElement;
      if (!element) return;

      // Check if user is already near the bottom (within 150px)
      const isNearBottom = 
        element.scrollHeight - element.scrollTop - element.clientHeight < 150;

      // Only auto-scroll if user is already near bottom
      // This prevents interrupting when reading messages above
      if (isNearBottom) {
        element.scrollTo({
          top: element.scrollHeight,
          behavior: 'smooth',
        });
      }
    } catch { /* ignore */ }
  }

  private generateId(): string {
    return Math.random().toString(36).slice(2, 11);
  }
}
