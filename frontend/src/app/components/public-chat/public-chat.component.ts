import { Component, ElementRef, ViewChild, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../services/api.service';
import type { ChatMessage } from '../../models/types';

@Component({
  selector: 'app-public-chat',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="public-chat-page">
      <div class="chat-shell">
        <header class="chat-header">
          <div>
            <h1>VSNAP.AI Chat</h1>
            <p>Published chatbot session</p>
          </div>
        </header>

        <div class="messages" #messagesContainer>
          @if (messages().length === 0) {
            <div class="empty-state">
              <p>Send a message to start the conversation.</p>
            </div>
          }

          @for (msg of messages(); track msg.id) {
            <div class="msg" [class.user]="msg.role === 'user'" [class.bot]="msg.role !== 'user'">
              <div class="bubble" [innerHTML]="renderMarkdown(msg.content)"></div>
              @if (msg.buttons && msg.buttons.length > 0) {
                <div class="buttons">
                  @for (btn of msg.buttons; track btn) {
                    <button type="button" (click)="sendQuickReply(btn)">{{ btn }}</button>
                  }
                </div>
              }
            </div>
          }

          @if (loading()) {
            <div class="msg bot">
              <div class="bubble">Thinking...</div>
            </div>
          }
        </div>

        <form class="input-row" (ngSubmit)="sendMessage()">
          <input
            type="text"
            name="message"
            [(ngModel)]="input"
            [disabled]="loading() || !publishToken"
            placeholder="Type a message..." />
          <button type="submit" [disabled]="loading() || !input.trim() || !publishToken">Send</button>
        </form>
      </div>
    </div>
  `,
  styles: [`
    .public-chat-page {
      min-height: 100vh;
      background: linear-gradient(180deg, #0f172a 0%, #111827 100%);
      padding: 24px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #e5eefc;
    }
    .chat-shell {
      width: min(520px, 100%);
      height: min(760px, calc(100vh - 48px));
      display: flex;
      flex-direction: column;
      background: rgba(15, 23, 42, 0.94);
      border: 1px solid rgba(148, 163, 184, 0.2);
      border-radius: 24px;
      overflow: hidden;
      box-shadow: 0 24px 80px rgba(0, 0, 0, 0.35);
    }
    .chat-header {
      padding: 20px 24px;
      border-bottom: 1px solid rgba(148, 163, 184, 0.18);
    }
    h1 {
      margin: 0 0 4px;
      font-size: 22px;
    }
    .chat-header p {
      margin: 0;
      color: #94a3b8;
      font-size: 14px;
    }
    .messages {
      flex: 1;
      overflow-y: auto;
      padding: 20px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .empty-state {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #94a3b8;
      text-align: center;
    }
    .msg {
      display: flex;
      flex-direction: column;
      gap: 8px;
      max-width: 85%;
    }
    .msg.user {
      align-self: flex-end;
    }
    .msg.bot {
      align-self: flex-start;
    }
    .bubble {
      padding: 12px 16px;
      border-radius: 16px;
      background: rgba(30, 41, 59, 0.95);
      line-height: 1.5;
    }
    .msg.user .bubble {
      background: #0f766e;
      color: white;
    }
    .buttons {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .buttons button {
      border: 1px solid rgba(94, 234, 212, 0.35);
      background: rgba(15, 118, 110, 0.14);
      color: #99f6e4;
      padding: 8px 12px;
      border-radius: 999px;
      cursor: pointer;
    }
    .input-row {
      display: flex;
      gap: 12px;
      padding: 20px;
      border-top: 1px solid rgba(148, 163, 184, 0.18);
    }
    .input-row input {
      flex: 1;
      border: 1px solid rgba(148, 163, 184, 0.22);
      background: rgba(15, 23, 42, 0.95);
      color: white;
      border-radius: 14px;
      padding: 12px 14px;
    }
    .input-row button {
      border: none;
      background: #14b8a6;
      color: #082f2b;
      font-weight: 700;
      border-radius: 14px;
      padding: 0 18px;
      cursor: pointer;
    }
  `],
})
export class PublicChatComponent {
  @ViewChild('messagesContainer') messagesContainer!: ElementRef<HTMLDivElement>;

  private api = inject(ApiService);

  publishToken = '';
  input = '';
  loading = signal(false);
  messages = signal<ChatMessage[]>([]);
  private sessionId = Math.random().toString(36).slice(2, 11);

  ngOnInit(): void {
    const match = window.location.pathname.match(/^\/chat\/public\/([^/]+)$/);
    this.publishToken = match?.[1] ?? '';
  }

  ngAfterViewChecked(): void {
    this.messagesContainer?.nativeElement?.scrollTo({
      top: this.messagesContainer.nativeElement.scrollHeight,
      behavior: 'smooth',
    });
  }

  sendMessage(): void {
    const text = this.input.trim();
    if (!text || !this.publishToken) return;
    this.input = '';
    this.messages.update((items) => [...items, this.createMessage('user', text)]);
    this.execute(text);
  }

  sendQuickReply(text: string): void {
    this.messages.update((items) => [...items, this.createMessage('user', text)]);
    this.execute(text);
  }

  private execute(text: string): void {
    this.loading.set(true);
    this.api.executePublicFlow(this.publishToken, this.sessionId, text).subscribe({
      next: (res) => {
        const nextMessages = (res.messages || []).map((msg: any) => this.createMessage(
          msg.type === 'input_prompt' ? 'bot' : (msg.type ?? 'bot'),
          msg.content,
          msg.buttons,
        ));
        this.messages.update((items) => [...items, ...nextMessages]);
        this.loading.set(false);
      },
      error: () => {
        this.messages.update((items) => [
          ...items,
          this.createMessage('bot', 'Unable to send the message right now.'),
        ]);
        this.loading.set(false);
      },
    });
  }

  renderMarkdown(text: string): string {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/\n/g, '<br>');
  }

  private createMessage(role: 'bot' | 'user', content: string, buttons?: string[]): ChatMessage {
    return {
      id: Math.random().toString(36).slice(2, 11),
      role,
      content,
      buttons,
      timestamp: new Date(),
    };
  }
}
