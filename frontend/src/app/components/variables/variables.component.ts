import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FlowService } from '../../services/flow.service';

interface Variable {
    name: string;
    value: string;
    type: 'string' | 'number' | 'boolean';
}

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
        <div class="empty-state">
          <p>No variables defined yet</p>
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

    .empty-state { color: #475569; font-size: 14px; text-align: center; padding: 40px 0; }
  `],
})
export class VariablesComponent {
    private flowService = inject(FlowService);

    variables = signal<Variable[]>([
        { name: 'patient_name', value: '', type: 'string' },
        { name: 'symptoms', value: '', type: 'string' },
        { name: 'urgency_level', value: '0', type: 'number' },
    ]);

    newName = '';
    newValue = '';
    newType: 'string' | 'number' | 'boolean' = 'string';

    addVariable(): void {
        if (!this.newName.trim()) return;
        this.variables.update(v => [...v, { name: this.newName.trim(), value: this.newValue, type: this.newType }]);
        this.newName = '';
        this.newValue = '';
        this.newType = 'string';
    }

    updateValue(index: number, newVal: string): void {
        this.variables.update(v => v.map((item, i) => i === index ? { ...item, value: newVal } : item));
    }

    removeVariable(index: number): void {
        this.variables.update(v => v.filter((_, i) => i !== index));
    }
}
