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
            <div class="chat-bubble-bot typing">
              <div class="typing-indicator">
                <div class="typing-dot" style="animation-delay: 0s"></div>
                <div class="typing-dot" style="animation-delay: 0.2s"></div>
                <div class="typing-dot" style="animation-delay: 0.4s"></div>
              </div>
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
    
    .bubble-container { display: flex; flex-direction: column; gap: 8px; max-width: 85%; }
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
      max-width: 85%;
    }

    .chat-bubble-bot.typing { padding: 12px 20px; }
    
    .msg-buttons { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 4px; }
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

    /* Markdown inside bot bubbles */
    :host ::ng-deep .chat-bubble-bot strong { font-weight: 700; color: var(--foreground); }
    :host ::ng-deep .chat-bubble-bot em { font-style: italic; }
    :host ::ng-deep .chat-bubble-bot p { margin: 0 0 6px 0; }
    :host ::ng-deep .chat-bubble-bot p:last-child { margin-bottom: 0; }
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

  /** Simple markdown to HTML converter for bot messages */
  renderMarkdown(text: string): string {
    if (!text) return '';
    let html = this.escapeHtml(text);
    // Bold: **text**
    html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    // Italic: *text*
    html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');
    // Newlines to <br>
    html = html.replace(/\n/g, '<br>');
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
      this.messagesContainer?.nativeElement?.scrollTo({
        top: this.messagesContainer.nativeElement.scrollHeight,
        behavior: 'smooth',
      });
    } catch { /* ignore */ }
  }

  private generateId(): string {
    return Math.random().toString(36).slice(2, 11);
  }
}
