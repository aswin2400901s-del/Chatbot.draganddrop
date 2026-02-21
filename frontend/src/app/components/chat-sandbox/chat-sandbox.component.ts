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
          <h3 class="sandbox-title">Chat Sandbox</h3>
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
          <div class="msg" [class.user]="msg.role === 'user'" [class.bot]="msg.role === 'bot'">
            <div class="bubble-container">
              <div [class]="msg.role === 'user' ? 'chat-bubble-user' : 'chat-bubble-bot'">
                {{ msg.content }}
              </div>
              @if (msg.buttons && msg.buttons.length > 0) {
                <div class="msg-buttons">
                  @for (btn of msg.buttons; track btn) {
                    <button class="quick-reply" (click)="sendQuickReply(btn)">{{ btn }}</button>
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
      background: #0a0a16;
      border-left: 1px solid #1e1e35;
    }
    .sandbox-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 16px 20px;
      border-bottom: 1px solid #1e1e35;
    }
    .header-info { display: flex; align-items: center; gap: 10px; }
    .sandbox-icon { font-size: 18px; }
    .sandbox-title { font-size: 14px; font-weight: 700; color: #f1f5f9; }
    .reset-btn {
      padding: 6px 14px; background: rgba(255,255,255,0.03); border: 1px solid #1e1e35;
      border-radius: 10px; color: #64748b; font-size: 11px; font-weight: 700; cursor: pointer;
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
      justify-content: center; color: #475569; gap: 12px;
    }
    .empty-icon { font-size: 40px; opacity: 0.3; }
    .empty-chat p { font-size: 13px; font-weight: 500; }

    .msg { display: flex; animation: fadeIn 0.3s ease-out; }
    .msg.user { justify-content: flex-end; }
    .msg.bot { justify-content: flex-start; }
    
    .bubble-container { display: flex; flex-direction: column; gap: 8px; max-width: 85%; }
    .msg.user .bubble-container { align-items: flex-end; }

    .chat-bubble-bot.typing { padding: 12px 20px; }
    
    .msg-buttons { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 4px; }
    .quick-reply {
      padding: 8px 16px; background: #12121f; border: 1px solid #1e1e35;
      border-radius: 20px; color: #6366f1; font-size: 12px; font-weight: 600;
      cursor: pointer; transition: all 0.2s; font-family: 'Outfit';
    }
    .quick-reply:hover { background: #6366f1; color: white; border-color: #6366f1; transform: translateY(-2px); }

    .input-area {
      display: flex;
      gap: 10px;
      padding: 20px;
      border-top: 1px solid #1e1e35;
      background: rgba(8,8,16,0.5);
    }
    .chat-input {
      flex: 1;
      padding: 12px 16px;
      background: #12121f;
      border: 1px solid #1e1e35;
      border-radius: 14px;
      color: #e2e8f0;
      font-family: 'Outfit', sans-serif;
      font-size: 14px;
      outline: none;
      transition: border-color 0.2s;
    }
    .chat-input:focus { border-color: #6366f1; box-shadow: 0 0 0 2px rgba(99,102,241,0.1); }
    .chat-input::placeholder { color: #475569; }

    .send-btn {
      width: 44px; height: 44px;
      background: #6366f1;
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
    .send-btn:hover { background: #4f46e5; transform: scale(1.05); }
    .send-btn:disabled { opacity: 0.5; cursor: not-allowed; transform: none; }
  `],
})
export class ChatSandboxComponent implements AfterViewChecked {
  @ViewChild('messagesContainer') messagesContainer!: ElementRef;

  private api = inject(ApiService);
  private flowService = inject(FlowService);

  messages = signal<ChatMessage[]>([]);
  input = '';
  typing = signal(false);
  private sessionId = this.generateId();

  ngAfterViewChecked(): void {
    this.scrollToBottom();
  }

  sendMessage(): void {
    const text = this.input.trim();
    if (!text) return;
    this.execute(text);
    this.input = '';
  }

  sendQuickReply(text: string): void {
    this.execute(text);
  }

  private execute(text: string): void {
    const flowId = this.flowService.currentFlow()?.id;
    if (!flowId) return;

    const userMsg: ChatMessage = {
      id: this.generateId(),
      role: 'user',
      content: text,
      timestamp: new Date(),
    };
    this.messages.update(m => [...m, userMsg]);
    this.typing.set(true);

    this.api.executeFlow(flowId, this.sessionId, text).subscribe({
      next: (res: any) => {
        const botMessages: ChatMessage[] = (res.messages || []).map((m: any) => ({
          id: this.generateId(),
          role: m.type === 'user' ? 'user' as const : 'bot' as const,
          content: m.content,
          buttons: m.buttons,
          timestamp: new Date(),
        }));
        this.messages.update(m => [...m, ...botMessages]);
        this.typing.set(false);
      },
      error: () => {
        const errMsg: ChatMessage = {
          id: this.generateId(),
          role: 'bot',
          content: '⚠ Error executing flow. Make sure to save your flow first.',
          timestamp: new Date(),
        };
        this.messages.update(m => [...m, errMsg]);
        this.typing.set(false);
      },
    });
  }

  resetChat(): void {
    this.messages.set([]);
    this.sessionId = this.generateId();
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
