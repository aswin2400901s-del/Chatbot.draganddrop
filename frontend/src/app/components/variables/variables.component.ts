import { Component, inject, signal, effect, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FlowService } from '../../services/flow.service';

interface Variable {
  name: string;
  value: string;
  type: 'string' | 'number' | 'boolean';
}

const SYSTEM_VARIABLE_SUGGESTIONS = [
  'session_id',
  'user_message',
  'user_message_lower',
  'current_date',
  'current_time_utc',
  'current_datetime_utc',
  'current_day_name',
  'current_unix_timestamp',
  'is_public_flow',
  'user_id',
  'user_email',
  'user_full_name',
  'is_superuser',
];

@Component({
  selector: 'app-variables',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="vars-page">
      <div class="page-header">
        <h1 class="page-title">Flow Variables</h1>
        <p class="page-sub">Define variables that persist across flow execution</p>
      </div>

      <!-- No flow selected -->
      @if (!flowService.currentFlow()) {
        <div class="empty-state">
          <div class="empty-icon">📂</div>
          <p>Select or create a flow to manage its variables</p>
        </div>
      } @else {
        <!-- Hint -->
        <div class="hint-box premium-card">
          <div class="hint-icon">💡</div>
          <div>
            <div class="hint-title">How to use variables</div>
            <p class="hint-text">
              Reference variables in prompts using <code>{{'{{'}}variable_name{{'}}'}}</code> syntax.
              They persist across the chat session and can be set by user input nodes.
            </p>
          </div>
        </div>

        <!-- Suggested / auto-detected variables -->
        @if (suggestedVars().length > 0) {
          <div class="detected-section">
            <h3 class="section-title">📡 Suggested + auto-detected variables</h3>
            <div class="detected-chips">
              @for (v of suggestedVars(); track v) {
                <span class="detected-chip" (click)="addDetected(v)">
                  + {{ v }}
                </span>
              }
            </div>
          </div>
        }

        <!-- Add Variable -->
        <div class="add-row">
          <input type="text" [(ngModel)]="newName" placeholder="Variable name" class="var-input name-input" />
          <input type="text" [(ngModel)]="newValue" placeholder="Default value" class="var-input value-input" />
          <select [(ngModel)]="newType" class="var-select">
            <option value="string">String</option>
            <option value="number">Number</option>
            <option value="boolean">Boolean</option>
          </select>
          <button class="add-btn" (click)="addVariable()">+ Add</button>
        </div>

        <!-- Variables Table -->
        @if (variables().length === 0) {
          <div class="empty-state light">
            <p>No variables defined yet — add one above or click a detected variable</p>
          </div>
        }

        <div class="var-table">
          @for (v of variables(); track v.name; let i = $index) {
            <div class="var-row premium-card">
              <div class="var-name">
                <code>{{ v.name }}</code>
              </div>
              <input
                type="text"
                [ngModel]="v.value"
                (ngModelChange)="updateValue(i, $event)"
                class="var-input inline"
                placeholder="value" />
              <span class="var-type">{{ v.type }}</span>
              <button class="delete-btn" (click)="removeVariable(i)">✕</button>
            </div>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .vars-page { height: 100%; overflow-y: auto; padding: 32px; background: #080810; }
    .page-header { margin-bottom: 24px; }
    .page-title { font-size: 28px; font-weight: 800; letter-spacing: -0.5px; color: #f1f5f9; margin-bottom: 4px; }
    .page-sub { font-size: 14px; color: #64748b; }

    .hint-box {
      display: flex; gap: 14px; align-items: flex-start;
      padding: 18px 20px; border-radius: 14px; margin-bottom: 24px;
    }
    .hint-icon { font-size: 24px; }
    .hint-title { font-size: 14px; font-weight: 700; color: #f1f5f9; margin-bottom: 4px; }
    .hint-text { font-size: 13px; color: #64748b; line-height: 1.6; }
    .hint-text code {
      background: #0e0e1a; padding: 2px 6px; border-radius: 4px;
      font-family: 'JetBrains Mono', monospace; font-size: 12px; color: #6366f1;
    }

    .detected-section { margin-bottom: 20px; }
    .section-title { font-size: 13px; font-weight: 600; color: #94a3b8; margin-bottom: 10px; }
    .detected-chips { display: flex; flex-wrap: wrap; gap: 8px; }
    .detected-chip {
      padding: 6px 14px; background: rgba(99,102,241,0.08); border: 1px dashed #6366f144;
      border-radius: 8px; color: #818cf8; font-size: 12px; cursor: pointer;
      font-family: 'JetBrains Mono', monospace; transition: all 0.15s;
    }
    .detected-chip:hover { background: rgba(99,102,241,0.18); border-color: #6366f1; }

    .add-row {
      display: flex; gap: 8px; margin-bottom: 24px;
    }
    .var-input {
      padding: 10px 14px; background: #12121f; border: 1px solid #1e1e35;
      border-radius: 10px; color: #e2e8f0; font-family: 'Outfit', sans-serif;
      font-size: 13px; outline: none;
    }
    .var-input:focus { border-color: #6366f1; }
    .var-input::placeholder { color: #475569; }
    .name-input { width: 200px; }
    .value-input { flex: 1; }
    .var-input.inline { flex: 1; }

    .var-select {
      padding: 10px 14px; background: #12121f; border: 1px solid #1e1e35;
      border-radius: 10px; color: #e2e8f0; font-family: 'Outfit', sans-serif;
      font-size: 13px; outline: none; cursor: pointer;
    }

    .add-btn {
      padding: 10px 20px; background: #6366f1; border: none; border-radius: 10px;
      color: white; font-family: 'Outfit', sans-serif; font-weight: 700; font-size: 13px;
      cursor: pointer; transition: background 0.2s; white-space: nowrap;
    }
    .add-btn:hover { background: #4f46e5; }

    .var-table { display: flex; flex-direction: column; gap: 6px; }
    .var-row {
      display: flex; align-items: center; gap: 12px;
      padding: 12px 16px; border-radius: 12px;
    }
    .var-name {
      width: 180px; flex-shrink: 0;
    }
    .var-name code {
      font-family: 'JetBrains Mono', monospace; font-size: 13px;
      color: #6366f1; font-weight: 500;
    }
    .var-type {
      font-size: 11px; color: #64748b; font-family: 'JetBrains Mono', monospace;
      padding: 3px 8px; background: #0e0e1a; border-radius: 6px;
    }
    .delete-btn {
      padding: 6px 10px; background: none; border: 1px solid #1e1e35;
      border-radius: 8px; color: #64748b; cursor: pointer; font-size: 12px;
      transition: all 0.2s;
    }
    .delete-btn:hover { border-color: #ef444455; color: #ef4444; }

    .empty-state {
      color: #475569; font-size: 14px; text-align: center; padding: 60px 0;
    }
    .empty-state.light { padding: 30px 0; }
    .empty-icon { font-size: 36px; margin-bottom: 12px; }
  `],
})
export class VariablesComponent {
  flowService = inject(FlowService);

  variables = signal<Variable[]>([]);

  newName = '';
  newValue = '';
  newType: 'string' | 'number' | 'boolean' = 'string';

  /** Build a list of useful suggestions + flow-detected variable names */
  suggestedVars = computed(() => {
    const flow = this.flowService.currentFlow();
    const found = new Set<string>();
    for (const variableName of SYSTEM_VARIABLE_SUGGESTIONS) {
      found.add(variableName);
    }
    if (!flow?.flow_data?.nodes) {
      const existing = new Set(this.variables().map(v => v.name));
      return [...found].filter(n => !existing.has(n)).sort();
    }
    for (const node of flow.flow_data.nodes) {
      const d = node.data || {};
      if (d['variable']) found.add(d['variable']);
      // Scan prompt templates for {{var}} references
      for (const key of ['systemPrompt', 'message', 'placeholder']) {
        const text = d[key] || '';
        const matches = text.matchAll(/\{\{(\w+)\}\}/g);
        for (const m of matches) found.add(m[1]);
      }
    }
    // Exclude already-added
    const existing = new Set(this.variables().map(v => v.name));
    return [...found].filter(n => !existing.has(n)).sort();
  });

  constructor() {
    // When the current flow changes, sync variables from its nodes
    effect(() => {
      const flow = this.flowService.currentFlow();
      if (!flow?.flow_data?.nodes) { this.variables.set([]); return; }
      const vars: Variable[] = [];
      const seen = new Set<string>();
      for (const node of flow.flow_data.nodes) {
        const d = node.data || {};
        const varName = d['variable'];
        if (varName && !seen.has(varName)) {
          seen.add(varName);
          vars.push({ name: varName, value: '', type: 'string' });
        }
      }
      this.variables.set(vars);
    });
  }

  addVariable(): void {
    if (!this.newName.trim()) return;
    this.variables.update(v => [...v, { name: this.newName.trim(), value: this.newValue, type: this.newType }]);
    this.newName = '';
    this.newValue = '';
    this.newType = 'string';
  }

  addDetected(name: string): void {
    this.variables.update(v => [...v, { name, value: '', type: 'string' }]);
  }

  updateValue(index: number, newVal: string): void {
    this.variables.update(v => v.map((item, i) => i === index ? { ...item, value: newVal } : item));
  }

  removeVariable(index: number): void {
    this.variables.update(v => v.filter((_, i) => i !== index));
  }
}
