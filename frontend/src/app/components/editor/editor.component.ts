import { Component, inject, signal, HostListener, ViewChild, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FlowService } from '../../services/flow.service';
import { UiService } from '../../services/ui.service';
import { ApiService } from '../../services/api.service';
import { ChatSandboxComponent } from '../chat-sandbox/chat-sandbox.component';
import { firstValueFrom } from 'rxjs';
import type { FlowBlock, BlockEdge, BlockItem, BlockItemType } from '../../models/types';

interface Toast {
  id: number;
  message: string;
  type: 'success' | 'error' | 'info' | 'warning';
  icon: string;
}

interface BlockTypeSpec {
  type: BlockItemType;
  label: string;
  category: 'bubbles' | 'inputs' | 'logic' | 'integrations' | 'ai_nlp';
  icon: string;
  color: string;
  isPremium?: boolean;
  defaultItem: () => BlockItem;
}

const BLOCK_TYPE_SPECS: BlockTypeSpec[] = [
  { type: 'textBubble', label: 'Text Bubble', category: 'bubbles', icon: '💬', color: '#6366f1', defaultItem: () => ({ id: genId(), type: 'textBubble', content: 'Hello! How can I help you?' }) },
  { type: 'imageBubble', label: 'Image', category: 'bubbles', icon: '🖼️', color: '#8b5cf6', defaultItem: () => ({ id: genId(), type: 'imageBubble', url: '' }) },
  { type: 'videoBubble', label: 'Video', category: 'bubbles', icon: '🎬', color: '#a855f7', isPremium: true, defaultItem: () => ({ id: genId(), type: 'videoBubble', url: '' }) },
  { type: 'buttonChoice', label: 'Button Choice', category: 'inputs', icon: '☑️', color: '#3b82f6', defaultItem: () => ({ id: genId(), type: 'buttonChoice', buttons: [{ id: genId(), label: 'Option 1' }, { id: genId(), label: 'Option 2' }], variable: 'choice_response' }) },
  { type: 'textInput', label: 'Text Input', category: 'inputs', icon: '✏️', color: '#f59e0b', defaultItem: () => ({ id: genId(), type: 'textInput', placeholder: 'Type your response...', variable: 'user_input' }) },
  { type: 'emailInput', label: 'Email Input', category: 'inputs', icon: '📧', color: '#f59e0b', defaultItem: () => ({ id: genId(), type: 'emailInput', placeholder: 'Enter your email...', variable: 'user_email' }) },
  { type: 'phoneInput', label: 'Phone Input', category: 'inputs', icon: '📱', color: '#f59e0b', defaultItem: () => ({ id: genId(), type: 'phoneInput', placeholder: 'Enter phone number...', variable: 'user_phone' }) },
  { type: 'numberInput', label: 'Number Input', category: 'inputs', icon: '🔢', color: '#f59e0b', defaultItem: () => ({ id: genId(), type: 'numberInput', placeholder: 'Enter a number...', variable: 'user_number' }) },
  { type: 'datePicker', label: 'Date Picker', category: 'inputs', icon: '📅', color: '#f59e0b', defaultItem: () => ({ id: genId(), type: 'datePicker', variable: 'user_date' }) },
  { type: 'rating', label: 'Rating', category: 'inputs', icon: '⭐', color: '#f59e0b', defaultItem: () => ({ id: genId(), type: 'rating', variable: 'user_rating' }) },
  { type: 'fileUpload', label: 'File Upload', category: 'inputs', icon: '📎', color: '#f59e0b', isPremium: true, defaultItem: () => ({ id: genId(), type: 'fileUpload', placeholder: 'Upload a file to continue...', variable: 'uploaded_file', fileAccept: '*/*', maxFileSizeMb: 5 }) },
  { type: 'condition', label: 'Condition', category: 'logic', icon: '🔀', color: '#ef4444', isPremium: true, defaultItem: () => ({ id: genId(), type: 'condition', conditionVariable: '', conditionOperator: 'equals', conditionValue: '' }) },
  { type: 'jumpToBlock', label: 'Jump to Block', category: 'logic', icon: '🔗', color: '#ec4899', defaultItem: () => ({ id: genId(), type: 'jumpToBlock', targetBlockId: '' }) },
  { type: 'restart', label: 'Restart', category: 'logic', icon: '🔄', color: '#64748b', defaultItem: () => ({ id: genId(), type: 'restart' }) },
  { type: 'setVariable', label: 'Set Variable', category: 'logic', icon: '🧮', color: '#8b5cf6', defaultItem: () => ({ id: genId(), type: 'setVariable', variable: 'my_variable', setValue: 'value' }) },
  { type: 'webhook', label: 'Webhook', category: 'integrations', icon: '🌐', color: '#84cc16', isPremium: true, defaultItem: () => ({ id: genId(), type: 'webhook', webhookUrl: '' }) },
  { type: 'sendEmail', label: 'Send Email', category: 'integrations', icon: '📧', color: '#06b6d4', isPremium: true, defaultItem: () => ({ id: genId(), type: 'sendEmail', emailTo: '', emailSubject: '', emailBody: '', smtpHost: '', smtpPort: 587, smtpUser: '', smtpPass: '', smtpSecure: true }) },
  { type: 'googleSheets', label: 'Google Sheets', category: 'integrations', icon: '📊', color: '#10b981', isPremium: true, defaultItem: () => ({ id: genId(), type: 'googleSheets', sheetUrl: '' }) },
  { type: 'whatsapp', label: 'WhatsApp', category: 'integrations', icon: '💚', color: '#22c55e', isPremium: true, defaultItem: () => ({ id: genId(), type: 'whatsapp', whatsappWebhookUrl: '', whatsappTemplate: '' }) },
  { type: 'aiAgent', label: 'AI Agent', category: 'ai_nlp', icon: '🤖', color: '#a855f7', isPremium: true, defaultItem: () => ({ id: genId(), type: 'aiAgent', systemPrompt: 'You are a helpful AI assistant', model: 'qwen2.5', outputVariable: 'ai_response', useRag: false, maxTokens: 500 }) },
  { type: 'aiTriage', label: 'AI Triage', category: 'ai_nlp', icon: '⚡', color: '#f59e0b', isPremium: true, defaultItem: () => ({ id: genId(), type: 'aiTriage', inputVariable: 'user_message', categories: ['urgent', 'normal', 'low'], outputVariable: 'triage_result' }) },
  { type: 'smartRouter', label: 'Smart Router', category: 'ai_nlp', icon: '🔀', color: '#14b8a6', isPremium: true, defaultItem: () => ({ id: genId(), type: 'smartRouter', contextVariable: 'user_message', routes: [{ label: 'billing', description: 'user is asking about payment or invoice' }, { label: 'technical', description: 'user has a technical problem or bug' }], outputVariable: 'route_result' }) },
  { type: 'sentiment', label: 'Sentiment', category: 'ai_nlp', icon: '😊', color: '#ec4899', isPremium: true, defaultItem: () => ({ id: genId(), type: 'sentiment', inputVariable: 'user_message', outputVariable: 'sentiment' }) },
];

const CATEGORIES: Record<string, { label: string; color: string }> = {
  bubbles: { label: 'Bubbles', color: '#6366f1' },
  inputs: { label: 'Inputs', color: '#3b82f6' },
  logic: { label: 'Logic', color: '#ef4444' },
  integrations: { label: 'Integrations', color: '#10b981' },
  ai_nlp: { label: 'AI / NLP', color: '#a855f7' },
};

const BLOCK_ACCENT_COLORS = ['#6366f1', '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#a855f7', '#ec4899', '#06b6d4', '#84cc16'];

let _idCounter = 0;
function genId(): string {
  return `id-${Date.now().toString(36)}-${(++_idCounter).toString(36)}`;
}

@Component({
  selector: 'app-editor',
  standalone: true,
  imports: [CommonModule, FormsModule, ChatSandboxComponent],
  template: `
    @if (!flowService.currentFlow()) {
      <div class="no-flow">
        <div class="no-flow-icon">\u2726</div>
        <h2 class="no-flow-title">No Flow Selected</h2>
        <p class="no-flow-text">Select a flow from the dashboard or create a new one</p>
        <button class="back-btn" (click)="ui.setActiveView('dashboard')">\u2190 Back to Dashboard</button>
      </div>
    } @else {
      <div class="editor-layout" [class.fullscreen-mode]="ui.fullscreen()">
        <!-- Titlebar -->
        <div class="titlebar">
          <button class="title-btn icon-btn" (click)="ui.setActiveView('dashboard')" title="Back to Dashboard">\u{2190}</button>
          <div class="tb-divider"></div>
          <button class="title-btn" (click)="paletteOpen.set(!paletteOpen())" [class.active-toggle]="paletteOpen()">
            {{ paletteOpen() ? '\u25C6 Blocks' : '\u2B1A Blocks' }}
          </button>
          <input type="text" class="flow-title-input" [ngModel]="flowService.currentFlow()?.name" (ngModelChange)="updateFlowName($event)" />
          <div class="titlebar-actions">
            <button class="title-btn icon-btn" (click)="undo()" [disabled]="!canUndo()" title="Undo">\u21A9</button>
            <button class="title-btn icon-btn" (click)="redo()" [disabled]="!canRedo()" title="Redo">\u21AA</button>
            <span class="tb-divider"></span>
            <button class="title-btn" (click)="openAiFlowModal()" [disabled]="aiGeneratingFlow()">{{ aiGeneratingFlow() ? 'Generating...' : 'Generate with AI' }}</button>
            <button class="title-btn" (click)="autoLayout()" title="Auto Layout">\u229E Layout</button>
            <button class="title-btn" (click)="clearCanvas()" title="Clear">\u{1F5D1} Clear</button>
            <button class="title-btn" (click)="sandboxOpen.set(!sandboxOpen())" [class.active-toggle]="sandboxOpen()" title="Test Flow">\u25B6 Test</button>
            <button class="title-btn" (click)="saveFlow()" [disabled]="saving()">{{ saving() ? 'Saving...' : '\u{1F4BE} Save' }}</button>
            <button class="title-btn publish" (click)="validateAndPublish()">\u{1F680} Publish</button>
            <button class="title-btn icon-btn" (click)="showVariables.set(!showVariables())" [class.active-toggle]="showVariables()" title="Variables">\u{1F4CB}</button>
          </div>
        </div>

        <!-- Validation Panel -->
        @if (showValidation() && validationErrors().length > 0) {
          <div class="validation-banner">
            <span class="val-icon">\u26A0</span>
            <div class="val-messages">
              <strong>{{ validationErrors().length }} issue{{ validationErrors().length > 1 ? 's' : '' }} found before publishing</strong>
              @for (err of validationErrors(); track err.blockId + err.message) {
                <div class="val-item" [class.val-error]="err.level === 'error'" [class.val-warning]="err.level === 'warning'">
                  <span>{{ err.level === 'error' ? '\u274C' : '\u26A0\uFE0F' }} {{ err.message }}</span>
                  @if (err.blockId !== 'start') {
                    <button class="val-item-remove" (click)="deleteBlockById(err.blockId)" title="Delete problematic block">\uD83D\uDDD1\uFE0F</button>
                  }
                </div>
              }
            </div>
            <div class="val-actions">
              <button class="val-publish-btn" (click)="forcePublish()" [disabled]="hasBlockingErrors()">Publish Anyway</button>
              <button class="val-close-btn" (click)="showValidation.set(false)">\u00D7</button>
            </div>
          </div>
        }

        <!-- AI Generate Modal -->
        @if (showAiFlowModal()) {
          <div class="modal-overlay" (click)="closeAiFlowModal()">
            <div class="modal-card" (click)="$event.stopPropagation()">
              <div class="modal-header">
                <span>Generate Flow with AI</span>
                <button (click)="closeAiFlowModal()" [disabled]="aiGeneratingFlow()">\u00D7</button>
              </div>
              <div class="modal-body">
                <div class="field">
                  <label>Describe your chatbot in plain English</label>
                  <textarea rows="6" [ngModel]="aiFlowPrompt()" (ngModelChange)="aiFlowPrompt.set($event)" [disabled]="aiGeneratingFlow()" placeholder="Return only JSON with nodes/edges. Include menu choices with explicit sourceHandle, condition true/false handles, router/triage label handles, and no linear fallback edges."></textarea>
                </div>
                <div class="ai-generate-actions">
                  <button class="title-btn" (click)="closeAiFlowModal()" [disabled]="aiGeneratingFlow()">Cancel</button>
                  <button class="title-btn publish" (click)="generateFlowWithAi()" [disabled]="aiGeneratingFlow() || !aiFlowPrompt().trim()">{{ aiGeneratingFlow() ? 'Generating...' : 'Generate' }}</button>
                </div>
              </div>
            </div>
          </div>
        }

        <!-- Confirm Action Modal -->
        @if (confirmAction()) {
          <div class="modal-overlay" (click)="confirmAction.set(null)">
            <div class="modal-card confirm-modal" (click)="$event.stopPropagation()">
              <div class="modal-header">
                <span class="warning-title">\u26A0\uFE0F {{ confirmAction()?.title }}</span>
                <button (click)="confirmAction.set(null)">\u00D7</button>
              </div>
              <div class="modal-body">
                <p class="confirm-message">{{ confirmAction()?.message }}</p>
                <div class="ai-generate-actions">
                  <button class="title-btn" (click)="confirmAction.set(null)">Cancel</button>
                  <button class="title-btn danger" style="background:#ef4444;color:white;border:none;" (click)="executeConfirmAction()">Confirm</button>
                </div>
              </div>
            </div>
          </div>
        }

        <!-- Variables Panel -->
        @if (showVariables()) {
          <div class="variables-panel">
            <div class="var-header">
              <span>\u{1F4CB} Variables</span>
              <button (click)="showVariables.set(false)">\u00D7</button>
            </div>
            <div class="var-list">
              @for (v of getAllVariables(); track v) {
                <div class="var-item">{{ formatVar(v) }}</div>
              }
              @if (getAllVariables().length === 0) {
                <div class="var-empty">No variables defined yet</div>
              }
            </div>
          </div>
        }

        <div class="editor-body">
          <!-- Left Panel - Block Palette -->
          @if (paletteOpen()) {
            <div class="palette">
              <div class="palette-header">
                <span class="palette-title">Blocks</span>
                <button class="palette-toggle" (click)="paletteOpen.set(false)">\u25C2</button>
              </div>
              <div class="palette-list">
                @for (cat of ['bubbles', 'inputs', 'logic', 'integrations', 'ai_nlp']; track cat) {
                  <div class="cat-group">
                    <div class="cat-label" [style.color]="CATEGORIES[cat].color">{{ CATEGORIES[cat].label }}</div>
                    @for (spec of getBlockTypesByCategory(cat); track spec.type) {
                      <div class="palette-block" draggable="true" (dragstart)="onDragStart($event, spec)" (click)="addBlockWithItem(spec)">
                        <span class="node-icon" [style.color]="spec.color">{{ spec.icon }}</span>
                        <div class="node-info">
                          <div class="node-label">
                            {{ spec.label }}
                            @if (spec.isPremium) {
                              <span class="premium-crown" title="Premium Feature">
                                <svg class="crown-svg" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="#F59E0B">
                                  <path d="M3 16L2.5 5.5L7.5 10L12 3L16.5 10L21.5 5.5L21 16H3ZM3 18H21V20H3V18Z"/>
                                </svg>
                              </span>
                            }
                          </div>
                        </div>
                      </div>
                    }
                  </div>
                }
                <button class="add-block-btn" (click)="addEmptyBlock()">+ Add Empty Block</button>
              </div>
            </div>
          }

          <!-- Canvas -->
          <div class="canvas-area" #canvasArea (click)="onCanvasClick($event)" (dragover)="onDragOver($event)" (drop)="onDrop($event)" (mousedown)="onCanvasMouseDown($event)" (mousemove)="onCanvasMouseMove($event)" (mouseup)="onCanvasMouseUp()" (wheel)="onCanvasWheel($event)">
            <svg class="canvas-svg" [style.transform]="'translate(' + panX() + 'px,' + panY() + 'px) scale(' + zoom() + ')'" [attr.width]="8000" [attr.height]="8000">
              <defs>
                <pattern id="grid-dots" width="24" height="24" patternUnits="userSpaceOnUse">
                  <circle cx="12" cy="12" r="1" fill="#dddfe3" />
                </pattern>
              </defs>
              <rect width="8000" height="8000" fill="url(#grid-dots)" />

              <!-- Edges -->
              @for (edge of blockEdges(); track edge.id) {
                <g class="edge-group" (click)="selectEdge(edge, $event)">
                  <!-- Wider invisible path for easier clicking (magnetic effect) -->
                  <path [attr.d]="getBlockEdgePath(edge)" stroke="transparent" stroke-width="24" fill="none" style="cursor: pointer;" />
                  
                  <!-- Visible line -->
                  <path [attr.d]="getBlockEdgePath(edge)" class="flow-edge" 
                    [class.edge-selected]="selectedEdgeId() === edge.id" 
                    [attr.stroke]="selectedEdgeId() === edge.id ? '#f97316' : '#94a3b8'" 
                    [attr.stroke-width]="selectedEdgeId() === edge.id ? 4 : 2" />

                  <!-- Selection "X" Button -->
                  @if (selectedEdgeId() === edge.id) {
                    <g (click)="deleteSelectedEdge(edge, $event)" class="edge-delete-btn" style="cursor: pointer;">
                      <circle [attr.cx]="getBlockEdgeMidpoint(edge).x" [attr.cy]="getBlockEdgeMidpoint(edge).y" r="11" fill="#ef4444" stroke="#f97316" stroke-width="2" />
                      <text [attr.x]="getBlockEdgeMidpoint(edge).x" [attr.y]="getBlockEdgeMidpoint(edge).y" 
                        fill="white" font-size="10" font-weight="bold" text-anchor="middle" dominant-baseline="central">\u00D7</text>
                    </g>
                  }
                </g>
              }

              <!-- Blocks -->
              @for (block of flowBlocks(); track block.id) {
                <g class="block-group" 
                  [class.block-selected]="selectedBlockId() === block.id" 
                  [class.block-connecting-source]="isConnectingSource(block)" 
                  [class.block-connecting-target]="isConnectionTarget(block)"
                  [class.active-step-highlight]="ui.activeBlockId() === block.id"
                  [attr.transform]="'translate(' + block.x + ',' + block.y + ')'" 
                  (mousedown)="onBlockMouseDown($event, block)">
                  <!-- Block shadow -->
                  <rect x="2" y="4" width="280" [attr.height]="getBlockHeight(block)" rx="12" fill="rgba(0,0,0,0.2)" />
                  <!-- Block background -->
                  <rect x="0" y="0" width="280" [attr.height]="getBlockHeight(block)" rx="12" fill="var(--block-bg)"
                    [attr.stroke]="selectedBlockId() === block.id ? 'var(--accent)' : hasBlockError(block.id) ? 'var(--danger)' : 'var(--block-border)'"
                    [attr.stroke-width]="selectedBlockId() === block.id ? 2.5 : hasBlockError(block.id) ? 2 : 1" style="transition: all 0.2s;" />
                  <!-- Header header bar -->
                  <path [attr.d]="'M 0 12 Q 0 0 12 0 L 268 0 Q 280 0 280 12 L 280 40 L 0 40 Z'" [attr.fill]="block.accentColor || '#6366f1'" opacity="0.05" />
                  <!-- Left accent bar -->
                  <rect x="0" y="0" width="5" [attr.height]="getBlockHeight(block)" rx="2" [attr.fill]="block.accentColor || '#6366f1'" />
                  <!-- Block title -->
                  @if (editingBlockTitle() !== block.id) {
                    <text x="20" y="26" fill="var(--block-text)" font-size="14" font-weight="800" font-family="Outfit, sans-serif" (dblclick)="startEditBlockTitle(block)">{{ block.title }}</text>
                  } @else {
                    <foreignObject x="16" y="8" width="240" height="28">
                      <input xmlns="http://www.w3.org/1999/xhtml" type="text" class="block-title-input" [value]="block.title" (input)="onBlockTitleInput($event, block)" (blur)="finishEditBlockTitle()" (keydown.enter)="finishEditBlockTitle()" (keydown.escape)="cancelEditBlockTitle()" autofocus />
                    </foreignObject>
                  }

                  <!-- Status Indicators (Wait/Think) -->
                  @if (ui.activeBlockId() === block.id) {
                    <g class="block-status-indicator" transform="translate(250, 8)">
                      <circle cx="10" cy="10" r="11" class="status-icon-bg" />
                      @if (ui.isBotWaiting()) {
                        <text x="10" y="14" text-anchor="middle" class="status-icon-text status-waiting">\u23F3</text>
                      } @else {
                        <text x="10" y="14" text-anchor="middle" class="status-icon-text status-thinking">\u2699\uFE0F</text>
                      }
                    </g>
                  }
                  <!-- Block toolbar when selected -->
                  @if (selectedBlockId() === block.id) {
                    <foreignObject x="0" y="-36" width="280" height="32">
                      <div xmlns="http://www.w3.org/1999/xhtml" class="block-toolbar">
                        <button (click)="duplicateBlock(block)">\u29C9 Duplicate</button>
                        <button class="danger" (click)="deleteBlock(block)" [disabled]="block.id === 'start'">\u2715 Delete</button>
                      </div>
                    </foreignObject>
                  }
                  <!-- Entry port -->
                  @if (block.id !== 'start') {
                    <circle cx="0" cy="20" r="6" fill="#6366f1" stroke="#ffffff" stroke-width="2" class="block-port" (mousedown)="onPortMouseDown($event, block, 'entry')" />
                  }
                  <!-- Items -->
                  @for (item of block.items; track item.id; let idx = $index) {
                    <g class="block-item" [class.block-item-selected]="selectedItemId() === item.id" (click)="selectItem(block, item, $event)" [attr.transform]="'translate(0,' + getItemY(block, idx) + ')'">
                      <rect x="16" y="0" width="248" [attr.height]="getItemHeight(item) - 8" rx="8" [attr.fill]="selectedItemId() === item.id ? 'var(--block-item-selected)' : 'var(--block-item-bg)'" [attr.stroke]="selectedItemId() === item.id ? 'var(--accent)' : 'var(--block-item-border)'" stroke-width="1" style="transition: all 0.2s;" />
                      @if (item.type === 'buttonChoice') {
                        <text x="28" y="24" font-size="16">{{ getItemIcon(item.type) }}</text>
                        <text x="52" y="18" fill="var(--block-text)" font-size="12" font-weight="600" font-family="Outfit, sans-serif">{{ getItemLabel(item.type) }}</text>
                        
                        <!-- Native Canvas Editor -->
                        <foreignObject x="16" y="28" width="248" [attr.height]="(item.buttons?.length || 0) * 48 + 90">
                          <div xmlns="http://www.w3.org/1999/xhtml" class="native-canvas-wrapper">
                            <input type="text" class="native-canvas-input input-var" placeholder="Set variable... e.g. role" [value]="item.variable || ''" (change)="updateItemField(block, item, 'variable', $event)" (click)="$event.stopPropagation();" />
                            
                            @for (btn of item.buttons || []; track btn.id) {
                              <div class="native-canvas-row">
                                <input type="text" class="native-canvas-input" placeholder="Option..." [value]="btn.label" (change)="updateButtonLabel(block, item, btn.id, $event)" (click)="$event.stopPropagation();" />
                                <button class="native-canvas-del-btn" (click)="removeOption(block, item, btn.id); $event.stopPropagation()">\u2715</button>
                              </div>
                            }
                            <button class="native-canvas-add-btn" (click)="addOption(block, item); $event.stopPropagation()">+ Add Option</button>
                          </div>
                        </foreignObject>
                      } @else if (!((item.type === 'imageBubble' || item.type === 'videoBubble') && item.url)) {
                        <text x="28" y="24" font-size="16">{{ getItemIcon(item.type) }}</text>
                        <text x="52" y="18" fill="var(--block-text)" font-size="12" font-weight="600" font-family="Outfit, sans-serif">{{ getItemLabel(item.type) }}</text>
                        <text x="52" y="32" fill="var(--block-muted)" font-size="10" font-family="Outfit, sans-serif">{{ getItemPreview(item) }}</text>
                      } @else {
                        <text x="28" y="16" font-size="14">{{ getItemIcon(item.type) }}</text>
                        <text x="48" y="14" fill="var(--block-text)" font-size="11" font-weight="600" font-family="Outfit, sans-serif">{{ getItemLabel(item.type) }}</text>
                        <rect x="28" y="24" width="224" height="110" rx="6" fill="var(--block-item-bg)" stroke="var(--block-item-border)" stroke-width="1" />
                        @if (item.type === 'imageBubble') {
                          @if (isEmoji(item.url)) {
                            <text x="140" y="90" text-anchor="middle" font-size="64">{{ item.url }}</text>
                          } @else {
                            <image [attr.href]="item.url" x="28" y="24" width="224" height="110" preserveAspectRatio="xMidYMid slice" style="clip-path: inset(0 round 6px);" />
                          }
                        } @else if (item.type === 'videoBubble') {
                          <text x="140" y="80" text-anchor="middle" font-size="24" fill="var(--block-muted)">\u25B6 Video</text>
                        }
                      }
                      @if (item.type === 'buttonChoice') {
                        <circle cx="280" cy="48" r="5" fill="#3b82f6" stroke="#ffffff" stroke-width="2" class="block-port" (mousedown)="onPortMouseDown($event, block, item.id + ':var')" />
                        @for (btn of item.buttons || []; track btn.id; let btnIdx = $index) {
                          <circle cx="280" [attr.cy]="86 + btnIdx * 48" r="5" fill="#3b82f6" stroke="#ffffff" stroke-width="2" class="block-port" (mousedown)="onPortMouseDown($event, block, item.id + ':' + btnIdx)" />
                        }
                      } @else if (item.type === 'condition') {
                        <circle cx="280" cy="32" r="5" fill="#10b981" stroke="#ffffff" stroke-width="2" class="block-port" (mousedown)="onPortMouseDown($event, block, item.id + ':true')" />
                        <circle cx="280" cy="64" r="5" fill="#ef4444" stroke="#ffffff" stroke-width="2" class="block-port" (mousedown)="onPortMouseDown($event, block, item.id + ':false')" />
                      } @else if (item.type === 'aiTriage') {
                        @for (cat of item.categories || []; track cat; let catIdx = $index) {
                          <circle cx="280" [attr.cy]="32 + catIdx * 32" r="5" fill="#f59e0b" stroke="#ffffff" stroke-width="2" class="block-port" (mousedown)="onPortMouseDown($event, block, item.id + ':' + cat)" />
                        }
                      } @else if (item.type === 'smartRouter') {
                        @for (route of item.routes || []; track route.label; let routeIdx = $index) {
                          <circle cx="280" [attr.cy]="32 + routeIdx * 32" r="5" fill="#14b8a6" stroke="#ffffff" stroke-width="2" class="block-port" (mousedown)="onPortMouseDown($event, block, item.id + ':' + route.label)" />
                        }
                      } @else if (item.type === 'sentiment') {
                        <circle cx="280" cy="32" r="5" fill="#22c55e" stroke="#ffffff" stroke-width="2" class="block-port" (mousedown)="onPortMouseDown($event, block, item.id + ':positive')" />
                        <circle cx="280" cy="64" r="5" fill="#94a3b8" stroke="#ffffff" stroke-width="2" class="block-port" (mousedown)="onPortMouseDown($event, block, item.id + ':neutral')" />
                        <circle cx="280" cy="96" r="5" fill="#ef4444" stroke="#ffffff" stroke-width="2" class="block-port" (mousedown)="onPortMouseDown($event, block, item.id + ':negative')" />
                      } @else if (item.type !== 'restart') {
                        <circle cx="280" cy="40" r="5" fill="#6366f1" stroke="#ffffff" stroke-width="2" class="block-port" (mousedown)="onPortMouseDown($event, block, item.id)" />
                      }
                    </g>
                  }
                  @if (selectedBlockId() === block.id) {
                    <foreignObject x="16" [attr.y]="getAddItemButtonY(block)" width="248" height="32">
                      <button xmlns="http://www.w3.org/1999/xhtml" class="add-item-btn" (click)="showAddItemMenu.set(showAddItemMenu() === block.id ? null : block.id)">+ Add Item</button>
                    </foreignObject>
                  }
                  @if (showAddItemMenu() === block.id) {
                    <foreignObject x="16" [attr.y]="getAddItemButtonY(block) + 36" width="248" height="200">
                      <div xmlns="http://www.w3.org/1999/xhtml" class="add-item-dropdown" (click)="$event.stopPropagation()">
                        @for (cat of ['bubbles', 'inputs', 'logic', 'integrations', 'ai_nlp']; track cat) {
                          <div class="add-item-cat" [style.color]="CATEGORIES[cat].color">{{ CATEGORIES[cat].label }}</div>
                          @for (spec of getBlockTypesByCategory(cat); track spec.type) {
                            <div class="add-item-option" (click)="addItemToBlock(block, spec); showAddItemMenu.set(null)">
                              <span style="display: flex; align-items: center; gap: 4px;"><span>{{ spec.icon }}</span> {{ spec.label }}</span>
                              @if (spec.isPremium) {
                                <span class="premium-crown" title="Premium Feature">
                                  <svg class="crown-svg" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="#F59E0B">
                                    <path d="M3 16L2.5 5.5L7.5 10L12 3L16.5 10L21.5 5.5L21 16H3ZM3 18H21V20H3V18Z"/>
                                  </svg>
                                </span>
                              }
                            </div>
                          }
                        }
                      </div>
                    </foreignObject>
                  }
                </g>
              }

              @if (connectingFrom()) {
                <path [attr.d]="getConnectionPreviewPath()" class="flow-edge connection-preview" />
                @if (getConnectingBranchLabel(); as connectingLabel) {
                  <g class="edge-label-badge edge-label-preview">
                    <rect [attr.x]="connectEndX() - getEdgeLabelWidth(connectingLabel) / 2" [attr.y]="connectEndY() - 28" [attr.width]="getEdgeLabelWidth(connectingLabel)" height="20" rx="10" />
                    <text [attr.x]="connectEndX()" [attr.y]="connectEndY() - 14" text-anchor="middle">{{ connectingLabel }}</text>
                  </g>
                }
              }
            </svg>

            <!-- Empty Canvas Guide -->
            @if (isCanvasEmpty()) {
              <div class="empty-canvas-guide">
                <div class="guide-icon">\uD83D\uDCAC</div>
                <h3 class="guide-title">Start building your chatbot</h3>
                <p class="guide-sub">Add blocks from the left panel or generate one with AI</p>
                <div class="guide-actions">
                  <button class="guide-btn primary" (click)="openAiFlowModal()">\u26A1 Generate with AI</button>
                  <button class="guide-btn secondary" (click)="paletteOpen.set(true)">\u002B Add First Block</button>
                </div>
                <div class="guide-tip">Tip: Drag blocks from the left panel onto the canvas, or click them to add instantly</div>
              </div>
            }

            @if (selectedItemId() && editingItemBlockId()) {
              @for (block of flowBlocks(); track block.id) {
                @if (block.id === editingItemBlockId()) {
                  @for (item of block.items; track item.id) {
                    @if (item.id === selectedItemId()) {
                      <div class="floating-edit-panel" [style.left.px]="editPanelX" [style.top.px]="editPanelY" (click)="$event.stopPropagation()">
                        <div class="floating-edit-header">
                          <span class="floating-edit-title">{{ getItemIcon(item.type) }} {{ getItemLabel(item.type) }}</span>
                          <button class="floating-edit-close" (click)="selectedItemId.set(null); editingItemBlockId.set(null)">\u00D7</button>
                        </div>
                        <div class="floating-edit-body">
                          @if (item.type === 'textBubble') {
                            <textarea class="item-edit-textarea" [value]="item.content || ''" (input)="item.content = $any($event.target).value" (blur)="pushHistory()" [placeholder]="'Enter message... Supports {{variable}} and emojis'" rows="4"></textarea>
                          }
                          @if (item.type === 'imageBubble' || item.type === 'videoBubble') {
                            <div class="edit-tabs">
                              <button class="tab-btn" [class.active]="activeImageTab() === 'link'" (click)="activeImageTab.set('link')">Link</button>
                              <button class="tab-btn" [class.active]="activeImageTab() === 'upload'" (click)="activeImageTab.set('upload')">Upload</button>
                              <button class="tab-btn" [class.active]="activeImageTab() === 'giphy'" (click)="activeImageTab.set('giphy')">Giphy</button>
                              <button class="tab-btn" [class.active]="activeImageTab() === 'unsplash'" (click)="activeImageTab.set('unsplash')">Unsplash</button>
                              <button class="tab-btn" [class.active]="activeImageTab() === 'icon'" (click)="activeImageTab.set('icon')">Icon</button>
                            </div>
                            <div class="tab-content">
                              @if (activeImageTab() === 'link') {
                                <input type="url" class="item-edit-input" [value]="item.url || ''" (input)="item.url = $any($event.target).value" (blur)="pushHistory()" placeholder="Paste image or video URL..." />
                                <div class="item-help-text">Direct links to .png, .jpg, .gif, .mp4 work best.</div>
                              }
                              @if (activeImageTab() === 'upload') {
                                <div class="upload-zone" (click)="fileInput.click()">
                                  <input #fileInput type="file" accept="image/*,video/*" (change)="onImageUploaded($event, item)" hidden />
                                  <div class="upload-icon">📁</div>
                                  <div class="upload-text">{{ item.url?.startsWith('data:') ? 'Change file' : 'Click to upload' }}</div>
                                  <div class="upload-sub">Max size 5MB recommended</div>
                                </div>
                                @if (item.url?.startsWith('data:')) {
                                  <div class="upload-preview-mini">
                                    <span class="preview-label">File uploaded (Base64)</span>
                                    <button class="preview-clear" (click)="item.url = ''; pushHistory()">Clear</button>
                                  </div>
                                }
                              }
                                @if (activeImageTab() === 'unsplash') {
                                  <div class="giphy-search-container">
                                    <div class="search-input-wrapper">
                                      <input type="text" class="item-edit-input" [value]="unsplashSearchQuery()" (input)="unsplashSearchQuery.set($any($event.target).value)" (keyup.enter)="searchUnsplash()" placeholder="Search Unsplash..." />
                                      <button class="search-btn" (click)="searchUnsplash()">\uD83D\uDD0D</button>
                                    </div>
                                    <div class="giphy-results">
                                      @if (searchingUnsplash()) {
                                        <div class="giphy-loading">Searching...</div>
                                      } @else {
                                        <div class="giphy-grid">
                                          @for (img of unsplashResults(); track img.id) {
                                            <div class="giphy-item" (click)="selectUnsplashImage(img, item)">
                                              <img [src]="img.urls.thumb" [alt]="img.alt_description" />
                                            </div>
                                          }
                                        </div>
                                      }
                                    </div>
                                  </div>
                                }
                                @if (activeImageTab() === 'icon') {
                                  <div class="icon-picker-container">
                                    <div class="icon-categories">
                                      @for (cat of ['Common', 'Tech', 'Social', 'Symbols', 'E-commerce']; track cat) {
                                        <button class="icon-cat-btn" [class.active]="selectedIconCategory() === cat" (click)="selectedIconCategory.set(cat)">{{ cat }}</button>
                                      }
                                    </div>
                                    <div class="icon-grid">
                                      @for (icon of ICONS[selectedIconCategory()]; track icon) {
                                        <div class="icon-item" (click)="selectIcon(icon, item)">{{ icon }}</div>
                                      }
                                    </div>
                                  </div>
                                }
                              </div>
                          }
                          @if (item.type === 'buttonChoice') {
                            <div class="button-choice-edit">
                              <input type="text" class="item-edit-input" [value]="item.variable || ''" (input)="item.variable = $any($event.target).value" (blur)="pushHistory()" placeholder="Variable name..." />
                              @for (btn of item.buttons || []; track btn.id; let btnIdx = $index) {
                                <div class="button-option-row">
                                  <input type="text" class="item-edit-input btn-input" [value]="btn.label" (input)="btn.label = $any($event.target).value; pushHistory()" placeholder="Button text..." />
                                  <button class="btn-remove" (click)="removeButtonChoice(item, btnIdx)">&#x00D7;</button>
                                </div>
                              }
                              <button class="btn-add" (click)="addButtonChoice(item)">+ Add Option</button>
                            </div>
                          }
                          @if (item.type === 'textInput' || item.type === 'emailInput' || item.type === 'phoneInput' || item.type === 'numberInput') {
                            <input type="text" class="item-edit-input" [value]="item.placeholder || ''" (input)="item.placeholder = $any($event.target).value" (blur)="pushHistory()" placeholder="Placeholder text..." />
                            <input type="text" class="item-edit-input" [value]="item.variable || ''" (input)="item.variable = $any($event.target).value" (blur)="pushHistory()" placeholder="Variable name..." />
                          }
                          @if (item.type === 'datePicker' || item.type === 'rating') {
                            <input type="text" class="item-edit-input" [value]="item.variable || ''" (input)="item.variable = $any($event.target).value" (blur)="pushHistory()" placeholder="Variable name..." />
                          }
                          @if (item.type === 'fileUpload') {
                            <input type="text" class="item-edit-input" [value]="item.placeholder || ''" (input)="item.placeholder = $any($event.target).value" (blur)="pushHistory()" placeholder="Prompt text..." />
                            <input type="text" class="item-edit-input" [value]="item.variable || ''" (input)="item.variable = $any($event.target).value" (blur)="pushHistory()" placeholder="Variable name..." />
                            <input type="text" class="item-edit-input" [value]="item.fileAccept || '*/*'" (input)="item.fileAccept = $any($event.target).value" (blur)="pushHistory()" placeholder="Accepted types, e.g. .pdf,image/*" />
                            <input type="number" class="item-edit-input" [value]="item.maxFileSizeMb || 5" (input)="item.maxFileSizeMb = +$any($event.target).value || 5" (blur)="pushHistory()" min="1" placeholder="Max size (MB)" />
                          }
                          @if (item.type === 'condition') {
                            <select class="item-edit-select" [value]="item.conditionVariable || ''" (change)="item.conditionVariable = $any($event.target).value; pushHistory()">
                              <option value="">Select variable...</option>
                              @for (v of getAllVariables(); track v) {
                                <option [value]="v">{{ v }}</option>
                              }
                            </select>
                            <select class="item-edit-select" [value]="item.conditionOperator || 'equals'" (change)="item.conditionOperator = $any($event.target).value; pushHistory()">
                              <option value="equals">Equals</option>
                              <option value="not_equals">Not Equals</option>
                              <option value="contains">Contains</option>
                              <option value="greater_than">Greater Than</option>
                              <option value="less_than">Less Than</option>
                            </select>
                            <input type="text" class="item-edit-input" [value]="item.conditionValue || ''" (input)="item.conditionValue = $any($event.target).value" (blur)="pushHistory()" placeholder="Value..." />
                          }
                          @if (item.type === 'jumpToBlock') {
                            <select class="item-edit-select" [value]="item.targetBlockId || ''" (change)="item.targetBlockId = $any($event.target).value; pushHistory()">
                              <option value="">Select target block...</option>
                              @for (b of flowBlocks(); track b.id) {
                                @if (b.id !== block.id) {
                                  <option [value]="b.id">{{ b.title }}</option>
                                }
                              }
                            </select>
                            @if (item.targetBlockId) {
                              <div class="target-pill">{{ getBlockTitleById(item.targetBlockId) }}</div>
                            }
                          }
                          @if (item.type === 'restart') {
                            <div class="restart-preview">&#x1F504; Flow will restart from beginning</div>
                          }
                          @if (item.type === 'setVariable') {
                            <input type="text" class="item-edit-input" [value]="item.variable || ''" (input)="item.variable = $any($event.target).value" (blur)="pushHistory()" placeholder="Variable name..." />
                            <textarea class="item-edit-textarea" [value]="item.setValue || ''" (input)="item.setValue = $any($event.target).value" (blur)="pushHistory()" [placeholder]="'Assigned value. Supports {{variable}} interpolation.'" rows="3"></textarea>
                          }
                          @if (item.type === 'webhook') {
                            <div class="ai-row">
                              <label>Method</label>
                              <select class="item-edit-select" [value]="item.webhookMethod || 'POST'" (change)="item.webhookMethod = $any($event.target).value; pushHistory()">
                                <option value="GET">GET</option>
                                <option value="POST">POST</option>
                                <option value="PUT">PUT</option>
                                <option value="PATCH">PATCH</option>
                                <option value="DELETE">DELETE</option>
                              </select>
                            </div>
                            <input type="url" class="item-edit-input" [value]="item.webhookUrl || ''" (input)="item.webhookUrl = $any($event.target).value" (blur)="pushHistory()" placeholder="https://example.com/webhook" />
                            
                            <label class="fp-label mt-4">Headers</label>
                            @for (hdr of item.webhookHeaders || []; track hdr.id; let hdrIdx = $index) {
                              <div class="webhook-header-row" style="display:flex;gap:4px;margin-bottom:4px">
                                <input type="text" class="item-edit-input" style="flex:1" [value]="hdr.key" (input)="hdr.key = $any($event.target).value; pushHistory()" placeholder="Key (e.g. Authorization)" />
                                <input type="text" class="item-edit-input" style="flex:1" [value]="hdr.value" (input)="hdr.value = $any($event.target).value; pushHistory()" placeholder="Value" />
                                <button class="btn-remove" (click)="removeWebhookHeader(item, hdrIdx)">&#x00D7;</button>
                              </div>
                            }
                            <button class="btn-add" (click)="addWebhookHeader(item)">+ Add Header</button>
                            
                            <label class="ai-toggle mt-4">
                              <input type="checkbox" [checked]="item.webhookSendVariables || false" (change)="item.webhookSendVariables = $any($event.target).checked; pushHistory()" />
                              Forward all variables as JSON Payload
                            </label>
                            
                            <div class="ai-row mt-4">
                              <label>Output Variable</label>
                              <input type="text" class="item-edit-input" [value]="item.webhookOutputVariable || 'webhook_response'" (input)="item.webhookOutputVariable = $any($event.target).value" (blur)="pushHistory()" placeholder="Variable name for response body..." />
                            </div>
                          }
                          @if (item.type === 'sendEmail') {
                            <div class="smtp-config-header">Email Details</div>
                            <input type="text" class="item-edit-input" [value]="item.emailTo || ''" (input)="item.emailTo = $any($event.target).value" (blur)="pushHistory()" placeholder="To: email@example.com" />
                            <input type="text" class="item-edit-input" [value]="item.emailSubject || ''" (input)="item.emailSubject = $any($event.target).value" (blur)="pushHistory()" placeholder="Subject..." />
                            <textarea class="item-edit-textarea" [value]="item.emailBody || ''" (input)="item.emailBody = $any($event.target).value" (blur)="pushHistory()" placeholder="Email body..." rows="3"></textarea>
                            
                            <div class="smtp-config-header mt-8">SMTP Configuration (Typebot-style)</div>
                            <input type="text" class="item-edit-input" [value]="item.smtpHost || ''" (input)="item.smtpHost = $any($event.target).value" (blur)="pushHistory()" placeholder="SMTP Host (e.g. smtp.gmail.com)" />
                            <div class="ai-row">
                              <label>Port</label>
                              <input type="number" class="item-edit-input" [value]="item.smtpPort || 587" (input)="item.smtpPort = +$any($event.target).value" (blur)="pushHistory()" placeholder="587" />
                            </div>
                            <input type="text" class="item-edit-input" [value]="item.smtpUser || ''" (input)="item.smtpUser = $any($event.target).value" (blur)="pushHistory()" placeholder="SMTP User / Email" />
                            <input type="password" class="item-edit-input" [value]="item.smtpPass || ''" (input)="item.smtpPass = $any($event.target).value" (blur)="pushHistory()" placeholder="SMTP Password / App Password" />
                            <label class="ai-toggle">
                              <input type="checkbox" [checked]="item.smtpSecure ?? true" (change)="item.smtpSecure = $any($event.target).checked; pushHistory()" />
                              Secure Connection (SSL/TLS)
                            </label>
                            <div class="item-help-text">Tip: For Gmail, use an "App Password".</div>
                          }
                          @if (item.type === 'googleSheets') {
                            <input type="url" class="item-edit-input" [value]="item.sheetUrl || ''" (input)="item.sheetUrl = $any($event.target).value" (blur)="pushHistory()" placeholder="Google Sheets URL..." />
                            <input type="text" class="item-edit-input" [value]="item.sheetName || ''" (input)="item.sheetName = $any($event.target).value" (blur)="pushHistory()" placeholder="Worksheet Name (e.g. Sheet1)..." />
                          }
                          @if (item.type === 'whatsapp') {
                            <input type="url" class="item-edit-input" [value]="item.whatsappWebhookUrl || ''" (input)="item.whatsappWebhookUrl = $any($event.target).value" (blur)="pushHistory()" placeholder="Webhook URL..." />
                            <textarea class="item-edit-textarea" [value]="item.whatsappTemplate || ''" (input)="item.whatsappTemplate = $any($event.target).value" (blur)="pushHistory()" placeholder="Message template..." rows="3"></textarea>
                          }
                          @if (item.type === 'aiAgent') {
                            <div class="ai-agent-edit">
                              <label class="fp-label">System Prompt</label>
                              <textarea class="item-edit-textarea" [value]="item.systemPrompt || ''" (input)="item.systemPrompt = $any($event.target).value" (blur)="pushHistory()" placeholder="Enter system prompt..." rows="5"></textarea>
                              <div class="ai-row">
                                <label>Model</label>
                                <input type="text" class="item-edit-input" [value]="item.model || 'qwen2.5:7b'" (input)="item.model = $any($event.target).value" (blur)="pushHistory()" placeholder="Model name..." />
                              </div>
                              <div class="ai-row">
                                <label>Output Variable</label>
                                <input type="text" class="item-edit-input" [value]="item.outputVariable || 'ai_response'" (input)="item.outputVariable = $any($event.target).value" (blur)="pushHistory()" placeholder="Variable name..." />
                              </div>
                              <label class="ai-toggle">
                                <input type="checkbox" [checked]="item.useRag || false" (change)="item.useRag = $any($event.target).checked; pushHistory()" />
                                Use RAG (search knowledge base)
                              </label>
                              <div class="ai-row">
                                <label>Max Tokens</label>
                                <input type="number" class="item-edit-input" [value]="item.maxTokens || 500" (input)="onMaxTokensInput(item, $event)" (blur)="pushHistory()" min="1" max="4096" />
                              </div>
                            </div>
                          }
                          @if (item.type === 'aiTriage') {
                            <div class="ai-triage-edit">
                              <div class="ai-row">
                                <label>Input Variable</label>
                                <input type="text" class="item-edit-input" [value]="item.inputVariable || 'user_message'" (input)="item.inputVariable = $any($event.target).value" (blur)="pushHistory()" placeholder="variable to classify..." />
                              </div>
                              <div class="ai-row">
                                <label>Categories (comma separated)</label>
                                <input type="text" class="item-edit-input" [value]="getCategoriesStr(item)" (input)="onCategoriesInput(item, $event)" (blur)="pushHistory()" placeholder="urgent, normal, low..." />
                              </div>
                              <div class="ai-row">
                                <label>Output Variable</label>
                                <input type="text" class="item-edit-input" [value]="item.outputVariable || 'triage_result'" (input)="item.outputVariable = $any($event.target).value" (blur)="pushHistory()" placeholder="Variable name..." />
                              </div>
                            </div>
                          }
                          @if (item.type === 'smartRouter') {
                            <div class="smart-router-edit">
                              <div class="ai-row">
                                <label>Context Variable</label>
                                <input type="text" class="item-edit-input" [value]="item.contextVariable || 'user_message'" (input)="item.contextVariable = $any($event.target).value" (blur)="pushHistory()" placeholder="variable for routing..." />
                              </div>
                              <label class="fp-label">Routes</label>
                              @for (route of item.routes || []; track route.label; let routeIdx = $index) {
                                <div class="route-row">
                                  <input type="text" class="item-edit-input route-label-input" [value]="route.label" (input)="route.label = $any($event.target).value" (blur)="pushHistory()" placeholder="Route label..." />
                                  <input type="text" class="item-edit-input route-desc-input" [value]="route.description" (input)="route.description = $any($event.target).value" (blur)="pushHistory()" placeholder="When to use..." />
                                  <button class="btn-remove" (click)="removeButtonRoute(item, routeIdx)">&#x00D7;</button>
                                </div>
                              }
                              <button class="btn-add" (click)="addButtonRoute(item)">+ Add Route</button>
                              <div class="ai-row">
                                <label>Output Variable</label>
                                <input type="text" class="item-edit-input" [value]="item.outputVariable || 'route_result'" (input)="item.outputVariable = $any($event.target).value" (blur)="pushHistory()" placeholder="Variable name..." />
                              </div>
                            </div>
                          }
                          @if (item.type === 'sentiment') {
                            <div class="sentiment-edit">
                              <div class="ai-row">
                                <label>Input Variable</label>
                                <input type="text" class="item-edit-input" [value]="item.inputVariable || 'user_message'" (input)="item.inputVariable = $any($event.target).value" (blur)="pushHistory()" placeholder="variable to analyze..." />
                              </div>
                              <div class="ai-row">
                                <label>Output Variable</label>
                                <input type="text" class="item-edit-input" [value]="item.outputVariable || 'sentiment'" (input)="item.outputVariable = $any($event.target).value" (blur)="pushHistory()" placeholder="Variable name..." />
                              </div>
                            </div>
                          }
                          <button class="item-delete-btn" (click)="removeItemFromBlock(block, item); selectedItemId.set(null); editingItemBlockId.set(null)">&#x1F5D1; Remove Item</button>
                        </div>
                      </div>
                    }
                  }
                }
              }
            }

            <!-- Zoom Controls -->
            <div class="zoom-controls">
              <button (click)="zoom.set(Math.min(zoom() + 0.1, 2))">+</button>
              <span class="zoom-label">{{ (zoom() * 100).toFixed(0) }}%</span>
              <button (click)="zoom.set(Math.max(zoom() - 0.1, 0.3))">\u2212</button>
              <button (click)="fitView()">\u229F</button>
            </div>

            <!-- Toast Notifications -->
            <div class="toast-container">
              @for (toast of toasts(); track toast.id) {
                <div class="toast" [class]="'toast-' + toast.type">
                  <span class="toast-icon">{{ toast.icon }}</span>
                  <span class="toast-msg">{{ toast.message }}</span>
                </div>
              }
            </div>
          </div>

          <!-- Chat Sandbox -->
          <div class="sandbox-panel" [class.open]="sandboxOpen()">
            @if (sandboxOpen()) {
              <app-chat-sandbox
                [previewFlowData]="{ blocks: flowBlocks(), edges: blockEdges() }"
                [previewFlowName]="flowService.currentFlow()?.name || null" />
            }
          </div>
        </div>
      </div>
    }
  `,
  styleUrl: './editor.component.css',
})
export class EditorComponent implements OnInit, OnDestroy {
  flowService = inject(FlowService);
  ui = inject(UiService);
  private api = inject(ApiService);

  @ViewChild(ChatSandboxComponent) chatSandbox?: ChatSandboxComponent;

  paletteOpen = signal(true);
  sandboxOpen = signal(true);
  saving = signal(false);
  showAiFlowModal = signal(false);
  aiFlowPrompt = signal('');
  aiGeneratingFlow = signal(false);
  confirmAction = signal<{ title: string, message: string, onConfirm: () => void } | null>(null);

  executeConfirmAction() {
    const action = this.confirmAction();
    if (action) action.onConfirm();
    this.confirmAction.set(null);
  }

  showVariables = signal(false);
  showValidation = signal(false);
  validationErrors = signal<{ blockId: string; message: string; level: 'error' | 'warning' }[]>([]);
  errorBlockIds = signal<Set<string>>(new Set());

  zoom = signal(1);
  panX = signal(0);
  panY = signal(0);
  Math = Math;

  flowBlocks = signal<FlowBlock[]>([]);
  blockEdges = signal<BlockEdge[]>([]);
  selectedBlockId = signal<string | null>(null);
  selectedItemId = signal<string | null>(null);
  editingItemBlockId = signal<string | null>(null);
  editingBlockTitle = signal<string | null>(null);
  showAddItemMenu = signal<string | null>(null);
  selectedEdgeId = signal<string | null>(null);
  activeImageTab = signal<string>('link');
  giphySearchQuery = signal('');
  giphyResults = signal<any[]>([]);
  searchingGiphy = signal(false);

  unsplashSearchQuery = signal('');
  unsplashResults = signal<any[]>([]);
  searchingUnsplash = signal(false);

  iconSearchQuery = signal('');
  selectedIconCategory = signal<string>('Common');
  ICONS: Record<string, string[]> = {
    'Common': ['\u2728', '\uD83D\uDCDD', '\uD83D\uDCE4', '\uD83D\uDCE5', '\u2714', '\u2716', '\u26A0', '\u2139', '\u2753', '\uD83D\uDD0D'],
    'Tech': ['\uD83D\uDCBB', '\uD83D\uDCF1', '\u2328', '\uD83D\uDDB3', '\uD83D\uDDA5', '\uD83D\uDCF7', '\uD83D\uDCE1', '\uD83C\uDFAE', '\uD83D\uDD0C', '\uD83D\uDD0B'],
    'Social': ['\uD83D\uDCAC', '\uD83D\uDCE7', '\uD83D\uDCDE', '\uD83D\uDCE2', '\uD83D\uDC64', '\uD83D\uDC65', '\uD83D\uDCF2', '\uD83D\uDDF3', '\uD83D\uDC6B', '\uD83D\uDC8C'],
    'Symbols': ['\u2B50', '\u2764', '\uD83D\uDD25', '\u2705', '\u2139', '\u2699', '\uD83D\uDD12', '\uD83D\uDD13', '\uD83D\uDD14', '\uD83C\uDF10'],
    'E-commerce': ['\uD83D\uDED2', '\uD83D\uDECD', '\uD83D\uDCB3', '\uD83D\uDCB5', '\uD83D\uDCB0', '\uD83D\uDCE6', '\uD83C\uDFF7', '\uD83D\uDDFD', '\uD83D\uDE9A', '\uD83D\uDEDD']
  };



  private draggingBlockId: string | null = null;
  private dragOffsetX = 0;
  private dragOffsetY = 0;
  private isPanning = false;
  private lastPanX = 0;
  private lastPanY = 0;

  connectingFrom = signal<{ blockId: string; port: string } | null>(null);

  // Anchor stored in canvas (SVG) coordinates for reactive positioning
  editPanelAnchorBlock = signal<{ blockX: number; blockY: number } | null>(null);

  // Computed screen positions (recalculate on every zoom/pan change)
  get editPanelX(): number {
    const anchor = this.editPanelAnchorBlock();
    if (!anchor) return 16;
    const canvasEl = document.querySelector('.canvas-area');
    if (!canvasEl) return 16;
    const canvasRect = canvasEl.getBoundingClientRect();
    const panelWidth = 300;
    const margin = 12;
    let px = anchor.blockX * this.zoom() + this.panX() + 280 * this.zoom() + margin;
    if (px + panelWidth > canvasRect.width) {
      px = anchor.blockX * this.zoom() + this.panX() - panelWidth - margin;
    }
    if (px < 0) px = margin;
    return px;
  }

  get editPanelY(): number {
    const anchor = this.editPanelAnchorBlock();
    if (!anchor) return 100;
    const canvasEl = document.querySelector('.canvas-area');
    if (!canvasEl) return 100;
    const canvasRect = canvasEl.getBoundingClientRect();
    let py = anchor.blockY * this.zoom() + this.panY();
    const maxPy = canvasRect.height - 400;
    if (py > maxPy) py = maxPy;
    if (py < 0) py = 12;
    return py;
  }

  connectStartX = signal(0);
  connectStartY = signal(0);
  connectEndX = signal(0);
  connectEndY = signal(0);

  private history: { blocks: FlowBlock[]; edges: BlockEdge[] }[] = [];
  private historyIndex = -1;
  canUndo = signal(false);
  canRedo = signal(false);

  toasts = signal<Toast[]>([]);
  private toastId = 0;

  CATEGORIES = CATEGORIES;

  ngOnInit(): void {
    if (!this.flowService.currentFlow()) {
      this.ui.setActiveView('dashboard');
      return;
    }
    this.loadBlocksFromFlow();
    this.autoGenerateEdgesFromTargetBlockId();

    setTimeout(() => {
      // If it's a brand new flow with only the start block, center it
      const blocks = this.flowBlocks();
      if (blocks.length === 1 && blocks[0].id === 'start') {
        // Reset pan/zoom to identity so getDefaultStartPosition() returns screen center in canvas space
        this.panX.set(0);
        this.panY.set(0);
        this.zoom.set(1);

        const pos = this.getDefaultStartPosition();
        this.flowBlocks.set([{ ...blocks[0], x: pos.x, y: pos.y }]);
      }

      this.fitView(); // Finally fit the view to the (now centered) block
    }, 300);
  }

  ngOnDestroy(): void { }

  loadBlocksFromFlow(): void {
    const flow = this.flowService.currentFlow();
    if (!flow) return;
    const data = flow.flow_data as any;
    if (data?.blocks && data?.edges) {
      this.flowBlocks.set(data.blocks);
      this.blockEdges.set(data.edges);
    } else {
      this.convertNodesToBlocks(data?.nodes || [], data?.edges || []);
    }
    this.pushHistory();
  }

  selectGiphyGif(gif: any, item: any): void {
    item.url = gif.images.original.url;
    this.pushHistory();
    this.showToast('GIF selected', 'success', '\u2713');
  }

  searchGiphy(): void {
    const query = this.giphySearchQuery().trim();
    if (!query) return;
    this.searchingGiphy.set(true);
    this.api.searchGiphy(query).subscribe({
      next: (res: any) => {
        this.giphyResults.set(res.data || []);
        this.searchingGiphy.set(false);
      },
      error: () => {
        this.searchingGiphy.set(false);
        this.showToast('Giphy search failed', 'error', '\u2715');
      }
    });
  }

  searchUnsplash(): void {
    const query = this.unsplashSearchQuery().trim();
    if (!query) return;
    this.searchingUnsplash.set(true);
    this.api.searchUnsplash(query).subscribe({
      next: (res: any) => {
        this.unsplashResults.set(res.results || []);
        this.searchingUnsplash.set(false);
      },
      error: () => {
        this.searchingUnsplash.set(false);
        this.showToast('Unsplash search failed', 'error', '\u2715');
      }
    });
  }

  selectUnsplashImage(image: any, item: any): void {
    item.url = image.urls.regular;
    this.pushHistory();
    this.showToast('Image selected', 'success', '\u2713');
  }

  selectIcon(icon: string, item: any): void {
    item.url = icon;
    this.pushHistory();
    this.showToast('Icon selected', 'success', '\u2713');
  }



  /* FIX 5 \u2014 Auto-generate edges from targetBlockId as safety net */
  autoGenerateEdgesFromTargetBlockId(): void {
    const blocks = this.flowBlocks();
    const edges = this.blockEdges();
    const newEdges: BlockEdge[] = [...edges];
    const existingKeys = new Set(edges.map(e => `${e.fromBlockId}|${e.fromPort}|${e.toBlockId}`));

    for (const block of blocks) {
      for (const item of block.items) {
        if (item.type === 'buttonChoice' && item.buttons) {
          for (const [btnIdx, btn] of item.buttons.entries()) {
            // Check if button has a targetBlockId property (from AI generation)
            const targetId = (btn as any).targetBlockId;
            if (targetId) {
              const port = `${item.id}:${btnIdx}`;
              const key = `${block.id}|${port}|${targetId}`;
              if (!existingKeys.has(key)) {
                newEdges.push({ id: `edge-auto-${btn.id}`, fromBlockId: block.id, fromPort: port, toBlockId: targetId });
                existingKeys.add(key);
              }
            }
          }
        }
        // Also check jumpToBlock
        if (item.type === 'jumpToBlock' && item.targetBlockId) {
          const key = `${block.id}|jump|${item.targetBlockId}`;
          if (!existingKeys.has(key)) {
            newEdges.push({ id: `edge-auto-jump-${item.id}`, fromBlockId: block.id, fromPort: 'jump', toBlockId: item.targetBlockId });
            existingKeys.add(key);
          }
        }
      }
    }

    if (newEdges.length !== edges.length) {
      this.blockEdges.set(newEdges);
    }
  }

  convertNodesToBlocks(nodes: any[], edges: any[]): void {
    const blocks: FlowBlock[] = [];
    const blockEdges: BlockEdge[] = [];
    const nodeToBlockMap = new Map<string, string>();

    blocks.push({
      id: 'start', title: 'Start', ...this.getDefaultStartPosition(), accentColor: '#10b981',
      items: [{ id: genId(), type: 'textBubble' as BlockItemType, content: 'Flow started' }],
    });

    nodes.forEach((node, idx) => {
      if (node.type === 'startNode') return;
      const blockId = node.id || `block-${idx}`;
      const items: BlockItem[] = [];

      if (node.type === 'messageNode' || node.type === 'endNode') {
        items.push({ id: genId(), type: 'textBubble', content: node.data?.message || 'Message' });
      } else if (node.type === 'quickRepliesNode') {
        const buttons = (node.data?.buttons || ['Option 1', 'Option 2']).map((b: string) => ({ id: genId(), label: b }));
        items.push({ id: genId(), type: 'buttonChoice', buttons, variable: node.data?.variable || 'choice_response' });
      } else if (node.type === 'userInputNode') {
        items.push({ id: genId(), type: 'textInput', placeholder: node.data?.placeholder || 'Type...', variable: node.data?.variable || 'user_input' });
      } else if (node.type === 'fileUploadNode') {
        items.push({ id: genId(), type: 'fileUpload', placeholder: node.data?.placeholder || 'Upload a file to continue...', variable: node.data?.variable || 'uploaded_file', fileAccept: node.data?.fileAccept || '*/*', maxFileSizeMb: node.data?.maxFileSizeMb || 5 });
      } else if (node.type === 'conditionNode') {
        items.push({ id: genId(), type: 'condition', conditionVariable: node.data?.variable || '', conditionOperator: node.data?.operator || 'equals', conditionValue: node.data?.value || '' });
      } else if (node.type === 'setVariableNode') {
        items.push({ id: genId(), type: 'setVariable', variable: node.data?.variable || 'my_variable', setValue: node.data?.setValue || '' });
      } else {
        items.push({ id: genId(), type: 'textBubble', content: node.data?.label || node.data?.message || node.type });
      }

      blocks.push({
        id: blockId, title: node.data?.label || this.getNodeTypeLabel(node.type),
        x: node.position?.x || 300 + idx * 320, y: node.position?.y || 200,
        accentColor: BLOCK_ACCENT_COLORS[idx % BLOCK_ACCENT_COLORS.length], items,
      });
      nodeToBlockMap.set(node.id, blockId);
    });

    edges.forEach((edge, idx) => {
      const fromBlockId = nodeToBlockMap.get(edge.source) || edge.source;
      const toBlockId = nodeToBlockMap.get(edge.target) || edge.target;
      if (fromBlockId && toBlockId) {
        blockEdges.push({ id: edge.id || `edge-${idx}`, fromBlockId, fromPort: edge.sourceHandle || 'default', toBlockId });
      }
    });

    this.flowBlocks.set(blocks);
    this.blockEdges.set(blockEdges);
  }

  getNodeTypeLabel(type: string): string {
    const labels: Record<string, string> = { messageNode: 'Message', quickRepliesNode: 'Quick Replies', userInputNode: 'User Input', conditionNode: 'Condition', aiAgentNode: 'AI Agent', endNode: 'End' };
    return labels[type] || type;
  }

  autoSaveTimer: any = null;

  pushHistory(): void {
    this.history = this.history.slice(0, this.historyIndex + 1);
    this.history.push({ blocks: JSON.parse(JSON.stringify(this.flowBlocks())), edges: JSON.parse(JSON.stringify(this.blockEdges())) });
    this.historyIndex = this.history.length - 1;
    this.canUndo.set(this.historyIndex > 0);
    this.canRedo.set(this.historyIndex < this.history.length - 1);

    // Trigger auto-save if enabled
    if (sessionStorage.getItem('vsnap-autosave') !== 'false') {
      if (this.autoSaveTimer) clearTimeout(this.autoSaveTimer);
      this.autoSaveTimer = setTimeout(() => {
        this.saveFlow(true); // Silent save
      }, 5000); // 5 second debounce
    }
  }

  undo(): void {
    if (this.historyIndex > 0) {
      this.historyIndex--;
      const state = this.history[this.historyIndex];
      this.flowBlocks.set(JSON.parse(JSON.stringify(state.blocks)));
      this.blockEdges.set(JSON.parse(JSON.stringify(state.edges)));
      this.canUndo.set(this.historyIndex > 0);
      this.canRedo.set(this.historyIndex < this.history.length - 1);
    }
  }

  redo(): void {
    if (this.historyIndex < this.history.length - 1) {
      this.historyIndex++;
      const state = this.history[this.historyIndex];
      this.flowBlocks.set(JSON.parse(JSON.stringify(state.blocks)));
      this.blockEdges.set(JSON.parse(JSON.stringify(state.edges)));
      this.canUndo.set(this.historyIndex > 0);
      this.canRedo.set(this.historyIndex < this.history.length - 1);
    }
  }

  getDefaultStartPosition(): { x: number; y: number } {
    const canvasEl = document.querySelector('.canvas-area');
    const canvasW = canvasEl?.clientWidth || 1200;
    const canvasH = canvasEl?.clientHeight || 700;
    const centerX = (canvasW / 2 - this.panX()) / this.zoom();
    const centerY = (canvasH / 2 - this.panY()) / this.zoom();
    return { x: centerX - 140, y: centerY - 40 };
  }

  getViewportCenter(): { x: number, y: number } {
    const pos = this.getDefaultStartPosition();
    return { x: pos.x, y: pos.y - 20 }; // Slightly offset for general viewport center
  }

  addEmptyBlock(): void {
    const blocks = this.flowBlocks();
    const id = `block-${Date.now().toString(36)}`;
    const { x, y } = this.getViewportCenter();

    const newBlock: FlowBlock = {
      id,
      title: 'New Block',
      x: x + (blocks.length % 5) * 20, // Small stagger so they don't stack perfectly
      y: y + (blocks.length % 5) * 20,
      accentColor: BLOCK_ACCENT_COLORS[blocks.length % BLOCK_ACCENT_COLORS.length],
      items: []
    };

    this.flowBlocks.set([...blocks, newBlock]);
    this.selectedBlockId.set(id);
    this.pushHistory();
  }

  addBlockWithItem(spec: BlockTypeSpec): void {
    const blocks = this.flowBlocks();
    const id = `block-${Date.now().toString(36)}`;
    const { x, y } = this.getViewportCenter();

    const newBlock: FlowBlock = {
      id,
      title: spec.label,
      x: x + (blocks.length % 5) * 20,
      y: y + (blocks.length % 5) * 20,
      accentColor: spec.color,
      items: [spec.defaultItem()]
    };

    this.flowBlocks.set([...blocks, newBlock]);
    this.selectedBlockId.set(id);
    this.pushHistory();
  }

  addItemToBlock(block: FlowBlock, spec: BlockTypeSpec): void {
    const blocks = this.flowBlocks();
    const updated = blocks.map(b => b.id === block.id ? { ...b, items: [...b.items, spec.defaultItem()] } : b);
    this.flowBlocks.set(updated);
    this.pushHistory();
  }

  removeItemFromBlock(block: FlowBlock, item: BlockItem): void {
    const blocks = this.flowBlocks();
    const updated = blocks.map(b => b.id === block.id ? { ...b, items: b.items.filter(i => i.id !== item.id) } : b);
    this.flowBlocks.set(updated);
    this.selectedItemId.set(null);
    this.editingItemBlockId.set(null);
    this.pushHistory();
  }

  duplicateBlock(block: FlowBlock): void {
    const blocks = this.flowBlocks();
    const newId = `block-${Date.now().toString(36)}`;
    const newBlock: FlowBlock = { ...JSON.parse(JSON.stringify(block)), id: newId, title: block.title + ' (copy)', x: block.x + 40, y: block.y + 40 };
    newBlock.items = newBlock.items.map((item: BlockItem) => ({ ...item, id: genId() }));
    this.flowBlocks.set([...blocks, newBlock]);
    this.selectedBlockId.set(newId);
    this.pushHistory();
  }

  deleteBlock(block: FlowBlock): void {
    if (block.id === 'start') return;

    const currentEdges = this.blockEdges();
    // Find incoming edges
    const incomingEdges = currentEdges.filter(e => e.toBlockId === block.id);
    // Find outgoing edges (from this block)
    const outgoingEdges = currentEdges.filter(e => e.fromBlockId === block.id);

    // Filter out the deleted block and its edges
    const newBlocks = this.flowBlocks().filter(b => b.id !== block.id);
    let newEdges = currentEdges.filter(e => e.fromBlockId !== block.id && e.toBlockId !== block.id);

    // Self-Healing Logic: 
    // If exactly one outgoing edge exists, bridge all incoming edges to that target.
    // We only do this for single-output chains to avoid logic errors in complex branches.
    if (outgoingEdges.length === 1 && incomingEdges.length > 0) {
      const targetBlockId = outgoingEdges[0].toBlockId;
      const healedEdges = incomingEdges.map(e => ({
        ...e,
        id: `edge-heal-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
        toBlockId: targetBlockId
      }));
      newEdges = [...newEdges, ...healedEdges];
    }

    this.flowBlocks.set(newBlocks);
    this.blockEdges.set(newEdges);
    this.selectedBlockId.set(null);
    this.selectedItemId.set(null);
    this.pushHistory();
  }

  startEditBlockTitle(block: FlowBlock): void {
    this.editingBlockTitle.set(block.id);
  }

  onBlockTitleInput(event: Event, block: FlowBlock): void {
    const input = event.target as HTMLInputElement;
    const blocks = this.flowBlocks();
    this.flowBlocks.set(blocks.map(b => b.id === block.id ? { ...b, title: input.value } : b));
  }

  finishEditBlockTitle(): void {
    this.editingBlockTitle.set(null);
    this.pushHistory();
  }

  cancelEditBlockTitle(): void {
    this.editingBlockTitle.set(null);
  }

  updateItemField(block: FlowBlock, item: BlockItem, field: string, event: Event): void {
    const input = event.target as HTMLInputElement;
    this.flowBlocks.update(blocks => blocks.map(b => {
      if (b.id !== block.id) return b;
      return { ...b, items: b.items.map(i => i.id === item.id ? { ...i, [field]: input.value } : i) };
    }));
  }

  updateButtonLabel(block: FlowBlock, item: BlockItem, btnId: string, event: Event): void {
    const input = event.target as HTMLSelectElement | HTMLInputElement;
    this.flowBlocks.update(blocks => blocks.map(b => {
      if (b.id !== block.id) return b;
      return {
        ...b,
        items: b.items.map(i => {
          if (i.id !== item.id) return i;
          return {
            ...i,
            buttons: (i.buttons || []).map(btn => btn.id === btnId ? { ...btn, label: input.value, value: input.value } : btn)
          };
        })
      };
    }));
  }

  addOption(block: FlowBlock, item: BlockItem): void {
    const newBtn = { id: `btn-${Date.now().toString(36)}`, label: 'New Option', value: 'New Option' };
    this.flowBlocks.update(blocks => blocks.map(b => {
      if (b.id !== block.id) return b;
      return {
        ...b,
        items: b.items.map(i => {
          if (i.id !== item.id) return i;
          return { ...i, buttons: [...(i.buttons || []), newBtn] };
        })
      };
    }));
    this.pushHistory();
  }

  removeOption(block: FlowBlock, item: BlockItem, btnId: string): void {
    const btnIndex = (item.buttons || []).findIndex(btn => btn.id === btnId);
    this.flowBlocks.update(blocks => blocks.map(b => {
      if (b.id !== block.id) return b;
      return {
        ...b,
        items: b.items.map(i => {
          if (i.id !== item.id) return i;
          return { ...i, buttons: (i.buttons || []).filter(btn => btn.id !== btnId) };
        })
      };
    }));
    // Clean up edges pointing to this exact button port index
    if (btnIndex >= 0) {
      const portSig = `${item.id}:${btnIndex}`;
      this.blockEdges.update(edges => edges.filter(e => !(e.fromBlockId === block.id && e.fromPort === portSig)));
    }
    this.pushHistory();
  }

  selectItem(block: FlowBlock, item: BlockItem, event: MouseEvent): void {
    event.stopPropagation();
    this.selectedItemId.set(item.id);
    this.editingItemBlockId.set(block.id);
    this.selectedBlockId.set(block.id);

    // Store block position in CANVAS space (not screen space)
    // This allows editPanelX/Y getters to recompute on zoom/pan
    this.editPanelAnchorBlock.set({ blockX: block.x, blockY: block.y });
  }

  addButtonChoice(item: BlockItem): void {
    if (!item.buttons) item.buttons = [];
    item.buttons.push({ id: genId(), label: `Option ${item.buttons.length + 1}` });
    this.pushHistory();
  }

  removeButtonChoice(item: BlockItem, index: number): void {
    if (item.buttons) { item.buttons.splice(index, 1); this.pushHistory(); }
  }

  addButtonRoute(item: BlockItem): void {
    if (!item.routes) item.routes = [];
    item.routes.push({ label: `route_${item.routes.length + 1}`, description: '' });
    this.pushHistory();
  }

  removeButtonRoute(item: BlockItem, index: number): void {
    if (item.routes) { item.routes.splice(index, 1); this.pushHistory(); }
  }

  onImageUploaded(event: Event, item: BlockItem): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      const file = input.files[0];
      const reader = new FileReader();
      reader.onload = (e) => {
        item.url = e.target?.result as string;
        this.pushHistory();
      };
      reader.readAsDataURL(file);
    }
  }

  onMaxTokensInput(item: BlockItem, event: Event): void {
    const val = Number((event.target as HTMLInputElement).value);
    item.maxTokens = isNaN(val) ? 500 : val;
  }

  getCategoriesStr(item: BlockItem): string {
    return (item.categories || []).join(', ');
  }

  onCategoriesInput(item: BlockItem, event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    item.categories = val.split(',').map((s: string) => s.trim()).filter((s: string) => s);
  }

  getItemIcon(type: BlockItemType): string {
    return BLOCK_TYPE_SPECS.find(s => s.type === type)?.icon || '\u{1F4E6}';
  }

  getItemLabel(type: BlockItemType): string {
    return BLOCK_TYPE_SPECS.find(s => s.type === type)?.label || type;
  }

  getItemPreview(item: BlockItem): string {
    switch (item.type) {
      case 'textBubble': return (item.content || '').slice(0, 40) || 'Empty message';
      case 'imageBubble': case 'videoBubble': return item.url ? item.url.slice(0, 40) : 'No URL';
      case 'buttonChoice': return `${item.buttons?.length || 0} options \u2192 {{${item.variable || ''}}}`;
      case 'textInput': return `{{${item.placeholder || ''}}} \u2192 {{${item.variable || ''}}}`;
      case 'emailInput': case 'phoneInput': case 'numberInput': case 'datePicker': case 'rating': return `\u2192 {{${item.variable || ''}}}`;
      case 'fileUpload': return `${item.fileAccept || '*/*'} \u2192 {{${item.variable || ''}}}`;
      case 'condition': return `if {{${item.conditionVariable || ''}}} ${item.conditionOperator || ''} ${item.conditionValue || ''}`;
      case 'jumpToBlock': return `\u2192 ${this.getBlockTitleById(item.targetBlockId || '')}`;
      case 'restart': return 'Restart flow';
      case 'setVariable': return `{{${item.variable || ''}}} = ${item.setValue || ''}`;
      case 'webhook': return item.webhookUrl?.slice(0, 40) || 'No URL';
      case 'sendEmail': return `To: ${item.emailTo || ''}`;
      case 'googleSheets': return item.sheetUrl?.slice(0, 40) || 'No URL';
      case 'whatsapp': return item.whatsappTemplate?.slice(0, 40) || 'No template';
      case 'aiAgent': return `${item.model || 'qwen2.5'} \u2192 {{${item.outputVariable || 'ai_response'}}}${item.useRag ? ' +RAG' : ''}`;
      case 'aiTriage': return `Categories: ${(item.categories || []).join(', ')} \u2192 {{${item.outputVariable || 'triage_result'}}}`;
      case 'smartRouter': return `${(item.routes || []).length} routes \u2192 {{${item.outputVariable || 'route_result'}}}`;
      case 'sentiment': return `Analyze {{${item.inputVariable || 'user_message'}}} \u2192 {{${item.outputVariable || 'sentiment'}}}`;
      default: return '';
    }
  }

  getItemEditHeight(item: BlockItem): number {
    switch (item.type) {
      case 'textBubble': return 100;
      case 'buttonChoice': return 60 + (item.buttons?.length || 2) * 36;
      case 'fileUpload': return 150;
      case 'sendEmail': return 120;
      case 'whatsapp': return 100;
      case 'condition': return 110;
      case 'setVariable': return 120;
      case 'aiAgent': return 200;
      case 'aiTriage': return 110;
      case 'smartRouter': return 100 + (item.routes?.length || 2) * 50;
      case 'sentiment': return 90;
      default: return 70;
    }
  }

  getBlockTitleById(id: string): string {
    return this.flowBlocks().find(b => b.id === id)?.title || 'Unknown';
  }

  getItemHeight(item: BlockItem): number {
    if ((item.type === 'imageBubble' || item.type === 'videoBubble') && item.url) {
      return 154; // Extra height for image/video preview
    }
    // Branching items need dynamic height to fit spread-out ports
    if (item.type === 'buttonChoice') {
      const btnCount = item.buttons?.length || 0;
      return 130 + btnCount * 48;
    }
    if (item.type === 'aiTriage' && item.categories?.length) {
      return Math.max(64, 40 + item.categories.length * 32);
    }
    if (item.type === 'smartRouter' && item.routes?.length) {
      return Math.max(64, 40 + item.routes.length * 32);
    }
    if (item.type === 'sentiment' || item.type === 'condition') {
      return 96; // Enough for 2-3 branches
    }
    return 60; // Standard item height increased slightly for breathing room
  }

  getItemY(block: FlowBlock, index: number): number {
    let y = 40; // Title area offset
    for (let i = 0; i < index; i++) {
      y += this.getItemHeight(block.items[i]);
    }
    return y;
  }

  getBlockHeight(block: FlowBlock): number {
    let itemsHeight = 0;
    for (const item of block.items) {
      itemsHeight += this.getItemHeight(item);
    }
    const itemsBottom = 40 + itemsHeight;
    const addButtonY = this.getAddItemButtonY(block);
    const dropdownY = addButtonY + 36;
    let contentBottom = itemsBottom;
    if (this.selectedBlockId() === block.id) {
      contentBottom = Math.max(contentBottom, addButtonY + 32);
    }
    if (this.showAddItemMenu() === block.id) {
      contentBottom = Math.max(contentBottom, dropdownY + 200);
    }
    return contentBottom + 16;
  }

  getAddItemButtonY(block: FlowBlock): number {
    let itemsHeight = 0;
    for (const item of block.items) {
      itemsHeight += this.getItemHeight(item);
    }
    return 40 + itemsHeight + 8;
  }

  getAllVariables(): string[] {
    const vars = new Set<string>();
    for (const block of this.flowBlocks()) {
      for (const item of block.items) {
        if (item.variable) vars.add(item.variable);
        if (item.outputVariable) vars.add(item.outputVariable);
        if (item.sentimentOutputVariable) vars.add(item.sentimentOutputVariable);
      }
    }
    return Array.from(vars);
  }

  formatVar(v: string): string {
    return `{{${v}}}`;
  }

  getBlockTypesByCategory(cat: string): BlockTypeSpec[] {
    return BLOCK_TYPE_SPECS.filter(s => s.category === cat);
  }

  getBlockEdgePath(edge: BlockEdge): string {
    const geometry = this.getBlockEdgeGeometry(edge);
    if (!geometry) return '';
    return `M ${geometry.sx} ${geometry.sy} C ${geometry.c1x} ${geometry.c1y}, ${geometry.c2x} ${geometry.c2y}, ${geometry.tx} ${geometry.ty}`;
  }

  private getBlockEdgeGeometry(edge: BlockEdge): { sx: number; sy: number; c1x: number; c1y: number; c2x: number; c2y: number; tx: number; ty: number } | null {
    const fromBlock = this.flowBlocks().find(b => b.id === edge.fromBlockId);
    const toBlock = this.flowBlocks().find(b => b.id === edge.toBlockId);
    if (!fromBlock || !toBlock) return null;

    let fromY = fromBlock.y + 20;
    const portParts = edge.fromPort.split(':');
    if (portParts.length === 2) {
      const itemId = portParts[0];
      const subPort = portParts[1];
      const itemIdx = fromBlock.items.findIndex(i => i.id === itemId);
      if (itemIdx >= 0) {
        const itemY = this.getItemY(fromBlock, itemIdx);
        const item = fromBlock.items[itemIdx];
        if (subPort === 'true') fromY = fromBlock.y + itemY + 32;
        else if (subPort === 'false') fromY = fromBlock.y + itemY + 64;
        else if (subPort === 'positive') fromY = fromBlock.y + itemY + 32;
        else if (subPort === 'neutral') fromY = fromBlock.y + itemY + 64;
        else if (subPort === 'negative') fromY = fromBlock.y + itemY + 96;
        else if (item.type === 'aiTriage' || item.type === 'smartRouter') {
          const list = item.type === 'aiTriage' ? (item.categories || []) : (item.routes?.map(r => r.label) || []);
          const idx = list.indexOf(subPort);
          fromY = idx >= 0 ? fromBlock.y + itemY + 32 + idx * 32 : fromBlock.y + itemY + 32;
        }
        else if (subPort === 'var') fromY = fromBlock.y + itemY + 48;
        else {
          const btnIdx = parseInt(subPort);
          fromY = isNaN(btnIdx) ? fromBlock.y + itemY + 40 : fromBlock.y + itemY + 88 + btnIdx * 40;
        }
      }
    } else if (edge.fromPort === 'default') {
      // Default bottom port
      fromY = fromBlock.y + this.getBlockHeight(fromBlock) - 10;
    } else {
      const itemIdx = fromBlock.items.findIndex(i => i.id === edge.fromPort);
      if (itemIdx >= 0) {
        const itemY = this.getItemY(fromBlock, itemIdx);
        fromY = fromBlock.y + itemY + 40;
      } else {
        fromY = fromBlock.y + 20;
      }
    }

    const sx = fromBlock.x + 280;
    const tx = toBlock.x;
    const ty = toBlock.y + 20; // Target is always entry port at y=20
    const dx = Math.max(60, Math.abs(tx - sx) * 0.5);
    return {
      sx,
      sy: fromY,
      c1x: sx + dx,
      c1y: fromY,
      c2x: tx - dx,
      c2y: ty,
      tx,
      ty
    };
  }

  getBlockEdgeMidpoint(edge: BlockEdge): { x: number; y: number } {
    const geometry = this.getBlockEdgeGeometry(edge);
    if (!geometry) return { x: 0, y: 0 };

    const t = 0.5;
    const mt = 1 - t;
    const x = (mt ** 3) * geometry.sx
      + 3 * (mt ** 2) * t * geometry.c1x
      + 3 * mt * (t ** 2) * geometry.c2x
      + (t ** 3) * geometry.tx;
    const y = (mt ** 3) * geometry.sy
      + 3 * (mt ** 2) * t * geometry.c1y
      + 3 * mt * (t ** 2) * geometry.c2y
      + (t ** 3) * geometry.ty;

    return { x, y };
  }

  getEdgeBranchLabel(edge: BlockEdge): string {
    const fromBlock = this.flowBlocks().find(b => b.id === edge.fromBlockId);
    if (!fromBlock) return '';
    return this.getBranchPortLabel(fromBlock, edge.fromPort);
  }

  getEdgeLabelWidth(label: string): number {
    return Math.max(52, Math.min(160, 20 + label.length * 7));
  }

  getBranchPortLabel(block: FlowBlock, port: string): string {
    if (!port || ['default', 'entry'].includes(port)) return '';
    if (port === 'jump') return 'Jump';
    const [itemId, branchKey] = port.split(':');
    if (!branchKey) return '';

    const item = block.items.find(i => i.id === itemId);
    if (!item) return this.formatBranchToken(branchKey);

    switch (item.type) {
      case 'buttonChoice': {
        const buttonIndex = Number(branchKey);
        return Number.isInteger(buttonIndex) ? this.truncateBranchLabel(item.buttons?.[buttonIndex]?.label || `Option ${buttonIndex + 1}`) : '';
      }
      case 'condition':
        return branchKey === 'true' ? 'True' : branchKey === 'false' ? 'False' : this.formatBranchToken(branchKey);
      case 'aiTriage':
      case 'smartRouter':
        return this.truncateBranchLabel(branchKey);
      case 'sentiment':
        return this.formatBranchToken(branchKey);
      default:
        return this.formatBranchToken(branchKey);
    }
  }

  getConnectingBranchLabel(): string {
    const connection = this.connectingFrom();
    if (!connection) return '';
    const fromBlock = this.flowBlocks().find(b => b.id === connection.blockId);
    if (!fromBlock) return '';
    return this.getBranchPortLabel(fromBlock, connection.port);
  }

  getConnectingSourceTitle(): string {
    const connection = this.connectingFrom();
    if (!connection) return 'this block';
    return this.flowBlocks().find(b => b.id === connection.blockId)?.title || 'this block';
  }

  getConnectionPreviewPath(): string {
    const sx = this.connectStartX();
    const sy = this.connectStartY();
    const tx = this.connectEndX();
    const ty = this.connectEndY();
    const dx = Math.max(50, Math.abs(tx - sx) * 0.5);
    return `M ${sx} ${sy} C ${sx + dx} ${sy}, ${tx - dx} ${ty}, ${tx} ${ty}`;
  }

  isConnectingSource(block: FlowBlock): boolean {
    return this.connectingFrom()?.blockId === block.id;
  }

  isConnectionTarget(block: FlowBlock): boolean {
    const connection = this.connectingFrom();
    return !!connection && connection.blockId !== block.id;
  }

  private formatBranchToken(value: string): string {
    const normalized = String(value || '').trim();
    if (!normalized) return '';
    const withSpaces = normalized
      .replace(/_/g, ' ')
      .replace(/([a-z])([A-Z])/g, '$1 $2');
    return this.truncateBranchLabel(withSpaces.replace(/\b\w/g, ch => ch.toUpperCase()));
  }

  private truncateBranchLabel(value: string): string {
    const trimmed = String(value || '').trim();
    if (trimmed.length <= 18) return trimmed;
    return `${trimmed.slice(0, 16)}…`;
  }

  onCanvasClick(e: MouseEvent): void {
    if ((e.target as HTMLElement).closest('.block-group, .edge-group')) return;
    this.selectedBlockId.set(null);
    this.selectedItemId.set(null);
    this.editingItemBlockId.set(null);
    this.selectedEdgeId.set(null);
    this.showAddItemMenu.set(null);
  }

  onCanvasMouseDown(e: MouseEvent): void {
    if ((e.target as HTMLElement).closest('.block-group')) return;
    this.isPanning = true;
    this.lastPanX = e.clientX;
    this.lastPanY = e.clientY;
  }

  onCanvasMouseMove(e: MouseEvent): void {
    if (this.isPanning) {
      const newPanX = this.panX() + (e.clientX - this.lastPanX);
      const newPanY = this.panY() + (e.clientY - this.lastPanY);

      // Clamp pan so canvas content doesn't disappear off edges
      const canvasEl = document.querySelector('.canvas-area');
      const canvasW = canvasEl?.clientWidth || 1200;
      const canvasH = canvasEl?.clientHeight || 700;

      this.panX.set(Math.min(canvasW * 0.8, Math.max(-7000 * this.zoom(), newPanX)));
      this.panY.set(Math.min(canvasH * 0.8, Math.max(-7000 * this.zoom(), newPanY)));

      this.lastPanX = e.clientX;
      this.lastPanY = e.clientY;
    }

    if (this.draggingBlockId) {
      const rect = (e.target as HTMLElement).closest('.canvas-area')?.getBoundingClientRect();
      if (!rect) return;

      const x = (e.clientX - rect.left - this.panX()) / this.zoom() - this.dragOffsetX;
      const y = (e.clientY - rect.top - this.panY()) / this.zoom() - this.dragOffsetY;

      // Clamp block position so it can't go fully off-canvas
      const clampedX = Math.max(0, x);
      const clampedY = Math.max(0, y);

      this.flowBlocks.set(
        this.flowBlocks().map(b =>
          b.id === this.draggingBlockId ? { ...b, x: clampedX, y: clampedY } : b
        )
      );
    }

    if (this.connectingFrom()) {
      const rect = (e.target as HTMLElement).closest('.canvas-area')?.getBoundingClientRect();
      if (!rect) return;
      this.connectEndX.set((e.clientX - rect.left - this.panX()) / this.zoom());
      this.connectEndY.set((e.clientY - rect.top - this.panY()) / this.zoom());
    }
  }

  onCanvasMouseUp(): void {
    this.isPanning = false;
    if (this.draggingBlockId) { this.draggingBlockId = null; this.pushHistory(); }
    if (this.connectingFrom()) {
      const endX = this.connectEndX();
      const endY = this.connectEndY();
      const targetBlock = this.flowBlocks().find(b => {
        const bh = this.getBlockHeight(b);
        return endX >= b.x - 10 && endX <= b.x + 290 && endY >= b.y - 10 && endY <= b.y + bh + 10;
      });
      if (targetBlock && targetBlock.id !== this.connectingFrom()!.blockId) {
        this.blockEdges.set([...this.blockEdges(), { id: `edge-${Date.now().toString(36)}`, fromBlockId: this.connectingFrom()!.blockId, fromPort: this.connectingFrom()!.port, toBlockId: targetBlock.id }]);
        this.pushHistory();
      }
      this.connectingFrom.set(null);
    }
  }

  onCanvasWheel(e: WheelEvent): void {
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.05 : 0.05;
    this.zoom.set(Math.max(0.3, Math.min(2, this.zoom() + delta)));
  }

  onBlockMouseDown(e: MouseEvent, block: FlowBlock): void {
    e.stopPropagation();
    this.selectedBlockId.set(block.id);
    this.draggingBlockId = block.id;
    const rect = (e.target as SVGElement).closest('.canvas-area')?.getBoundingClientRect();
    if (!rect) return;
    this.dragOffsetX = (e.clientX - rect.left - this.panX()) / this.zoom() - block.x;
    this.dragOffsetY = (e.clientY - rect.top - this.panY()) / this.zoom() - block.y;
  }

  onPortMouseDown(e: MouseEvent, block: FlowBlock, port: string): void {
    e.stopPropagation();
    this.connectingFrom.set({ blockId: block.id, port });
    const rect = (e.target as SVGElement).closest('.canvas-area')?.getBoundingClientRect();
    if (!rect) return;
    const x = (e.clientX - rect.left - this.panX()) / this.zoom();
    const y = (e.clientY - rect.top - this.panY()) / this.zoom();
    this.connectStartX.set(x);
    this.connectStartY.set(y);
    this.connectEndX.set(x);
    this.connectEndY.set(y);
  }

  selectEdge(edge: BlockEdge, e: MouseEvent): void {
    e.stopPropagation();
    this.selectedEdgeId.set(edge.id);
  }

  deleteSelectedEdge(edge: BlockEdge, e: MouseEvent): void {
    e.stopPropagation();
    this.blockEdges.set(this.blockEdges().filter(ed => ed.id !== edge.id));
    this.selectedEdgeId.set(null);
    this.pushHistory();
  }

  onDragStart(e: DragEvent, spec: BlockTypeSpec): void {
    e.dataTransfer?.setData('blockType', spec.type);
  }

  onDragOver(e: DragEvent): void {
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
  }

  onDrop(e: DragEvent): void {
    e.preventDefault();
    const type = e.dataTransfer?.getData('blockType') as BlockItemType;
    if (!type) return;
    const spec = BLOCK_TYPE_SPECS.find(s => s.type === type);
    if (!spec) return;
    const rect = (e.target as HTMLElement).closest('.canvas-area')?.getBoundingClientRect();
    if (!rect) return;
    const x = (e.clientX - rect.left - this.panX()) / this.zoom();
    const y = (e.clientY - rect.top - this.panY()) / this.zoom();
    const id = `block-${Date.now().toString(36)}`;
    this.flowBlocks.set([...this.flowBlocks(), { id, title: spec.label, x, y, accentColor: spec.color, items: [spec.defaultItem()] }]);
    this.selectedBlockId.set(id);
    this.pushHistory();
  }

  autoLayout(): void {
    const blocks = this.flowBlocks();
    const edges = this.blockEdges();
    if (blocks.length === 0) return;
    const levels = new Map<string, number>();
    const visited = new Set<string>();
    const queue: { id: string; level: number }[] = [{ id: 'start', level: 0 }];
    while (queue.length > 0) {
      const { id, level } = queue.shift()!;
      if (visited.has(id)) continue;
      visited.add(id);
      levels.set(id, level);
      for (const edge of edges.filter(e => e.fromBlockId === id)) {
        if (!visited.has(edge.toBlockId)) queue.push({ id: edge.toBlockId, level: level + 1 });
      }
    }
    const levelGroups = new Map<number, string[]>();
    for (const [id, level] of levels) {
      if (!levelGroups.has(level)) levelGroups.set(level, []);
      levelGroups.get(level)!.push(id);
    }
    this.flowBlocks.set(blocks.map(b => {
      const level = levels.get(b.id) || 0;
      const group = levelGroups.get(level) || [];
      const idx = group.indexOf(b.id);
      return { ...b, x: 100 + level * 340, y: 100 + idx * 180 };
    }));
    this.pushHistory();
    setTimeout(() => this.fitView(), 50);
    this.showToast('Auto layout applied', 'success', 'âŠž');
  }

  clearCanvas(): void {
    this.confirmAction.set({
      title: 'Clear Canvas',
      message: 'Are you sure you want to clear all blocks? This cannot be undone automatically, though you can use Ctrl+Z.',
      onConfirm: () => {
        this.flowBlocks.set([{ id: 'start', title: 'Start', ...this.getDefaultStartPosition(), accentColor: '#10b981', items: [{ id: genId(), type: 'textBubble' as BlockItemType, content: 'Flow started' }] }]);
        this.blockEdges.set([]);
        this.selectedBlockId.set(null);
        this.selectedItemId.set(null);
        this.pushHistory();
        this.showToast('Canvas cleared', 'info', '\uD83D\uDDD1');
      }
    });
  }

  fitView(): void {
    const blocks = this.flowBlocks();
    if (blocks.length === 0) { this.panX.set(60); this.panY.set(60); this.zoom.set(1); return; }

    // Use real canvas dimensions for accurate fit
    const canvasEl = document.querySelector('.canvas-area');
    const canvasW = canvasEl ? canvasEl.clientWidth : 1200;
    const canvasH = canvasEl ? canvasEl.clientHeight : 700;
    const padding = 80;

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const b of blocks) {
      minX = Math.min(minX, b.x); minY = Math.min(minY, b.y);
      maxX = Math.max(maxX, b.x + 280); maxY = Math.max(maxY, b.y + this.getBlockHeight(b));
    }
    const contentW = maxX - minX;
    const contentH = maxY - minY;
    // Fit to canvas, never exceed 1.0 zoom so blocks aren't giant
    const newZoom = Math.max(0.25, Math.min(1.0, Math.min(
      (canvasW - padding * 2) / (contentW || 1),
      (canvasH - padding * 2) / (contentH || 1)
    )));
    this.zoom.set(newZoom);
    // Center the content
    this.panX.set((canvasW - contentW * newZoom) / 2 - minX * newZoom);
    this.panY.set((canvasH - contentH * newZoom) / 2 - minY * newZoom);
  }

  updateFlowName(name: string): void {
    const flow = this.flowService.currentFlow();
    if (flow) this.flowService.currentFlow.set({ ...flow, name });
  }

  saveFlow(silent: boolean = false): void {
    const flow = this.flowService.currentFlow();
    if (!flow) return;
    if (!silent) this.saving.set(true);
    this.api.updateFlow(flow.id, { name: flow.name, flow_data: { blocks: this.flowBlocks(), edges: this.blockEdges() } }).subscribe({
      next: () => {
        this.flowService.isDirty.set(false);
        if (!silent) {
          this.saving.set(false);
          this.showToast('Flow saved', 'success', '\u2713');
        }
      },
      error: () => {
        if (!silent) {
          this.saving.set(false);
          this.showToast('Failed to save', 'error', '\u2715');
        } else {
          this.showToast('Auto-save failed', 'warning', '\u26A0');
        }
      },
    });
  }

  publishFlow(): void {
    const flow = this.flowService.currentFlow();
    if (!flow) return;
    this.api.publishFlow(flow.id).subscribe({
      next: () => this.showToast('Flow published!', 'success', '\uD83D\uDE80'),
      error: () => this.showToast('Publish failed', 'error', '\u2715'),
    });
  }

  openAiFlowModal(): void { this.showAiFlowModal.set(true); }
  closeAiFlowModal(): void { if (!this.aiGeneratingFlow()) this.showAiFlowModal.set(false); }

  async generateFlowWithAi(): Promise<void> {
    const description = this.aiFlowPrompt().trim();
    if (!description) { this.showToast('Please describe your chatbot first', 'warning', 'âš '); return; }
    this.aiGeneratingFlow.set(true);
    try {
      const payload = await firstValueFrom(this.api.generateFlowWithAi(description));
      console.log('AI Flow Generator Response:', payload);
      const rawText = String(payload?.response || '');
      console.log('Raw AI Response:', rawText);
      if (!rawText || !rawText.trim()) {
        this.showToast('AI returned an empty response. Try again or check Ollama is running.', 'error', 'âœ•');
        return;
      }
      const parsed = this.parseAiFlowResponse(rawText);
      console.log('Parsed AI Response:', parsed);
      const { blocks, edges } = this.normalizeAiFlowToBlocks(parsed);
      this.flowBlocks.set(blocks);
      this.blockEdges.set(edges);
      this.autoGenerateEdgesFromTargetBlockId();
      this.showAiFlowModal.set(false);
      this.pushHistory();
      setTimeout(() => this.fitView(), 50);
      this.showToast('AI flow generated', 'success', '\u2713');
    } catch (err: any) {
      console.error('AI Flow Generation Error:', err);
      const detail = err?.error?.detail;
      const message = typeof detail === 'string' && detail.trim()
        ? detail
        : (err?.message || 'Failed to generate flow. Check that Ollama is running at http://72.61.226.128:11434');
      this.showToast(message, 'error', '\u2715');
    } finally {
      this.aiGeneratingFlow.set(false);
    }
  }

  private parseAiFlowResponse(text: string): any {
    const trimmed = (text || '').trim();
    let jsonText = trimmed;
    if (trimmed.startsWith('```')) jsonText = trimmed.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/, '').trim();
    try { return JSON.parse(jsonText); } catch {
      const first = trimmed.indexOf('{'); const last = trimmed.lastIndexOf('}');
      if (first >= 0 && last > first) return JSON.parse(trimmed.slice(first, last + 1));
      throw new Error('Invalid JSON');
    }
  }

  private normalizeAiFlowToBlocks(spec: any): { blocks: FlowBlock[]; edges: BlockEdge[] } {
    const rawNodes = Array.isArray(spec?.nodes) ? spec.nodes : (Array.isArray(spec?.blocks) ? spec.blocks : []);
    const rawEdges = Array.isArray(spec?.edges) ? spec.edges : [];
    if (rawNodes.length === 0) throw new Error('No nodes returned');
    const now = Date.now().toString(36);
    const blocks: FlowBlock[] = [];
    const edges: BlockEdge[] = [];
    const idMap = new Map<string, string>();
    const blockById = new Map<string, FlowBlock>();
    const branchKinds = new Set(['choice', 'condition', 'triage', 'router', 'sentiment']);

    type NodeMeta = {
      kind: string;
      blockId: string;
      itemId?: string;
      buttons?: { id: string; label: string; targetBlockId?: string }[];
      buttonTargets?: Array<string | undefined>;
      buttonLabelToIdx?: Map<string, number>;
      buttonSlugToIdx?: Map<string, number>;
      categoryMap?: Map<string, string>;
      routeMap?: Map<string, string>;
    };

    const nodeMeta = new Map<string, NodeMeta>();
    const seenEdgeKeys = new Set<string>();
    const unresolvedBranchEdges: string[] = [];

    const slugify = (value: string): string => {
      const slug = String(value || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
      return slug || 'option';
    };
    const normalizeToken = (value: string): string => String(value || '').trim().toLowerCase();
    const stripKnownPrefix = (value: string): string => {
      const token = normalizeToken(value);
      if (!token.includes(':')) return token;
      const [prefix, ...rest] = token.split(':');
      if (['choice', 'route', 'triage', 'sentiment', 'condition'].includes(prefix)) return rest.join(':');
      return token;
    };
    const isBranchMeta = (meta?: NodeMeta): boolean => !!meta && branchKinds.has(meta.kind);
    const addEdge = (id: string, fromBlockId: string, fromPort: string, toBlockId: string): void => {
      if (!fromBlockId || !toBlockId || fromBlockId === toBlockId) return;
      if (!blockById.has(toBlockId)) return;
      const key = `${fromBlockId}|${fromPort}|${toBlockId}`;
      if (seenEdgeKeys.has(key)) return;
      seenEdgeKeys.add(key);
      edges.push({ id, fromBlockId, fromPort, toBlockId });
    };

    blocks.push({ id: 'start', title: 'Start', ...this.getDefaultStartPosition(), accentColor: '#10b981', items: [{ id: genId(), type: 'textBubble', content: 'Flow started' }] });
    blockById.set('start', blocks[0]);

    rawNodes.forEach((n: any, idx: number) => {
      const rawId = String(n.id || `node-${idx}`);
      const blockId = `block-${now}-${idx}`;
      idMap.set(rawId, blockId);
      const items: BlockItem[] = [];
      const type = String(n.type || '').toLowerCase();
      const meta: NodeMeta = { kind: 'default', blockId };

      if (type.includes('message') || type.includes('text') || type.includes('bubble')) {
        items.push({ id: genId(), type: 'textBubble', content: n.message || n.content || n.text || 'Hello!' });
      } else if (type.includes('choice') || type.includes('button') || type.includes('quick')) {
        const itemId = genId();
        const rawOptions = Array.isArray(n.buttons || n.options) ? (n.buttons || n.options) : [];
        const buttonLabelToIdx = new Map<string, number>();
        const buttonSlugToIdx = new Map<string, number>();
        const buttonTargets: Array<string | undefined> = [];
        const buttons = rawOptions.map((opt: any, optIdx: number) => {
          const label = typeof opt === 'string' ? opt : (opt.label || opt.text || `Option ${optIdx + 1}`);
          buttonLabelToIdx.set(normalizeToken(label), optIdx);
          buttonSlugToIdx.set(slugify(label), optIdx);
          const rawTarget = typeof opt === 'object' && opt ? (opt.targetBlockId || opt.target || opt.to || undefined) : undefined;
          buttonTargets[optIdx] = rawTarget ? String(rawTarget) : undefined;
          return { id: genId(), label };
        });
        items.push({ id: itemId, type: 'buttonChoice', buttons, variable: n.variable || 'choice_response' });
        meta.kind = 'choice';
        meta.itemId = itemId;
        meta.buttons = buttons;
        meta.buttonTargets = buttonTargets;
        meta.buttonLabelToIdx = buttonLabelToIdx;
        meta.buttonSlugToIdx = buttonSlugToIdx;
      } else if (type.includes('input') || type.includes('collect')) {
        items.push({ id: genId(), type: 'textInput', placeholder: n.placeholder || 'Type...', variable: n.variable || `input_${idx}` });
      } else if (type.includes('file') && type.includes('upload')) {
        items.push({ id: genId(), type: 'fileUpload', placeholder: n.placeholder || 'Upload a file to continue...', variable: n.variable || `file_${idx}`, fileAccept: n.accept || n.file_accept || n.fileAccept || '*/*', maxFileSizeMb: Number(n.max_size_mb ?? n.maxFileSizeMb ?? 5) || 5 });
      } else if (type.includes('condition')) {
        const itemId = genId();
        items.push({ id: itemId, type: 'condition', conditionVariable: n.variable || '', conditionOperator: n.operator || 'equals', conditionValue: n.value || '' });
        meta.kind = 'condition';
        meta.itemId = itemId;
      } else if ((type.includes('set') && type.includes('variable')) || type.includes('set_variable')) {
        items.push({ id: genId(), type: 'setVariable', variable: n.variable || 'my_variable', setValue: n.value || n.setValue || '' });
      } else if (type.includes('jump') || type.includes('goto')) {
        items.push({ id: genId(), type: 'jumpToBlock', targetBlockId: '' });
      } else if (type.includes('restart')) {
        items.push({ id: genId(), type: 'restart' });
      } else if (type.includes('webhook')) {
        items.push({ id: genId(), type: 'webhook', webhookUrl: n.url || '' });
      } else if (type.includes('email')) {
        items.push({ id: genId(), type: 'sendEmail', emailTo: n.to || '', emailSubject: n.subject || '', emailBody: n.body || '' });
      } else if (type.includes('whatsapp')) {
        items.push({ id: genId(), type: 'whatsapp', whatsappWebhookUrl: n.url || '', whatsappTemplate: n.template || '' });
      } else if (type.includes('sheet')) {
        items.push({ id: genId(), type: 'googleSheets', sheetUrl: n.url || '' });
      } else if (type.includes('ai_agent') || type.includes('ai agent') || (type.includes('ai') && type.includes('agent'))) {
        items.push({ id: genId(), type: 'aiAgent', systemPrompt: n.system_prompt || n.systemPrompt || 'You are a helpful AI assistant', model: n.model || 'qwen2.5', outputVariable: n.output_variable || n.outputVariable || 'ai_response', useRag: n.use_rag ?? n.useRag ?? false, maxTokens: n.max_tokens ?? n.maxTokens ?? 500 });
      } else if (type.includes('ai_triage') || type.includes('ai triage') || (type.includes('triage'))) {
        const itemId = genId();
        const categories = Array.isArray(n.categories) && n.categories.length ? n.categories.map((c: any) => String(c)) : ['urgent', 'normal', 'low'];
        const categoryMap = new Map<string, string>();
        categories.forEach((c: string) => categoryMap.set(normalizeToken(c), c));
        items.push({ id: itemId, type: 'aiTriage', inputVariable: n.input_variable || n.inputVariable || 'user_message', categories, outputVariable: n.output_variable || n.outputVariable || 'triage_result' });
        meta.kind = 'triage';
        meta.itemId = itemId;
        meta.categoryMap = categoryMap;
      } else if (type.includes('smart_router') || type.includes('smart router') || (type.includes('router'))) {
        const itemId = genId();
        const routes = Array.isArray(n.routes) && n.routes.length
          ? n.routes.map((r: any) => ({ label: String(r?.label || ''), description: String(r?.description || '') })).filter((r: any) => r.label)
          : [{ label: 'billing', description: 'user is asking about payment or invoice' }, { label: 'technical', description: 'user has a technical problem or bug' }];
        const routeMap = new Map<string, string>();
        routes.forEach((r: { label: string }) => routeMap.set(normalizeToken(r.label), r.label));
        items.push({ id: itemId, type: 'smartRouter', contextVariable: n.context_variable || n.contextVariable || 'user_message', routes, outputVariable: n.output_variable || n.outputVariable || 'route_result' });
        meta.kind = 'router';
        meta.itemId = itemId;
        meta.routeMap = routeMap;
      } else if (type.includes('sentiment')) {
        const itemId = genId();
        items.push({ id: itemId, type: 'sentiment', inputVariable: n.input_variable || n.inputVariable || 'user_message', outputVariable: n.output_variable || n.outputVariable || 'sentiment' });
        meta.kind = 'sentiment';
        meta.itemId = itemId;
      } else {
        items.push({ id: genId(), type: 'textBubble', content: n.message || n.content || n.label || 'Message' });
      }

      const block: FlowBlock = {
        id: blockId,
        title: n.label || n.title || this.getItemLabel(items[0]?.type || 'textBubble'),
        x: n.x || 300 + idx * 320,
        y: n.y || 200,
        accentColor: n.accentColor || BLOCK_ACCENT_COLORS[idx % BLOCK_ACCENT_COLORS.length],
        items,
      };
      blocks.push(block);
      blockById.set(blockId, block);
      nodeMeta.set(rawId, meta);
    });

    const mapBranchHandle = (rawSourceId: string, rawHandle: any): string | null => {
      const meta = nodeMeta.get(rawSourceId);
      if (!meta) return rawHandle ? String(rawHandle) : 'default';
      const token = rawHandle == null ? '' : String(rawHandle).trim();
      const normalized = stripKnownPrefix(token);
      const lower = normalizeToken(normalized);

      if (meta.kind === 'choice') {
        if (!token) return null;
        const itemId = meta.itemId!;
        if (token.startsWith(`${itemId}:`)) return token;
        if (/^\\d+$/.test(token)) return `${itemId}:${token}`;
        let idx = meta.buttonSlugToIdx?.get(lower);
        if (idx == null) idx = meta.buttonLabelToIdx?.get(lower);
        if (idx == null && token.toLowerCase().startsWith('choice:')) idx = meta.buttonSlugToIdx?.get(lower);
        return idx != null ? `${itemId}:${idx}` : null;
      }

      if (meta.kind === 'condition') {
        if (!token) return null;
        if (lower === 'true' || lower === 'false') return `${meta.itemId}:${lower}`;
        return null;
      }

      if (meta.kind === 'triage') {
        if (!token) return null;
        const label = meta.categoryMap?.get(lower) || meta.categoryMap?.get(normalizeToken(token));
        return label ? `${meta.itemId}:${label}` : null;
      }

      if (meta.kind === 'router') {
        if (!token) return null;
        const label = meta.routeMap?.get(lower) || meta.routeMap?.get(normalizeToken(token));
        return label ? `${meta.itemId}:${label}` : null;
      }

      if (meta.kind === 'sentiment') {
        if (!token) return null;
        if (['positive', 'neutral', 'negative'].includes(lower)) return `${meta.itemId}:${lower}`;
        return null;
      }

      return token || 'default';
    };

    rawEdges.forEach((e: any, idx: number) => {
      const rawSrc = String(e.source ?? e.fromBlockId ?? '');
      const rawTgt = String(e.target ?? e.toBlockId ?? '');
      if (!rawSrc || !rawTgt) return;

      const fromBlockId = rawSrc === 'start' ? 'start' : (idMap.get(rawSrc) || rawSrc);
      const toBlockId = idMap.get(rawTgt) || rawTgt;
      if (!blockById.has(fromBlockId) || !blockById.has(toBlockId)) return;

      const mappedPort = rawSrc === 'start'
        ? 'default'
        : mapBranchHandle(rawSrc, e.sourceHandle ?? e.fromPort);

      const meta = nodeMeta.get(rawSrc);
      if (mappedPort == null) {
        if (isBranchMeta(meta)) unresolvedBranchEdges.push(rawSrc);
        return;
      }

      addEdge(`edge-${now}-${idx + 1}`, fromBlockId, mappedPort, toBlockId);

      if (meta?.kind === 'choice' && meta.buttons && meta.itemId && mappedPort.startsWith(`${meta.itemId}:`)) {
        const idxToken = mappedPort.slice(meta.itemId.length + 1);
        const buttonIdx = Number.parseInt(idxToken, 10);
        if (Number.isFinite(buttonIdx) && buttonIdx >= 0 && buttonIdx < meta.buttons.length) {
          meta.buttons[buttonIdx].targetBlockId = toBlockId;
        }
      }
    });

    for (const [rawId, meta] of nodeMeta.entries()) {
      if (meta.kind !== 'choice' || !meta.itemId || !meta.buttonTargets) continue;
      const fromBlockId = meta.blockId;
      meta.buttonTargets.forEach((rawTarget, idx) => {
        if (!rawTarget) return;
        const toBlockId = idMap.get(rawTarget) || rawTarget;
        if (!blockById.has(toBlockId)) return;
        const port = `${meta.itemId}:${idx}`;
        addEdge(`edge-${now}-target-${rawId}-${idx}`, fromBlockId, port, toBlockId);
        if (meta.buttons && meta.buttons[idx]) meta.buttons[idx].targetBlockId = toBlockId;
      });
    }

    if (unresolvedBranchEdges.length > 0) {
      const unique = [...new Set(unresolvedBranchEdges)].slice(0, 5).join(', ');
      throw new Error(`AI flow has branching nodes without valid sourceHandle: ${unique}`);
    }

    const hasBranchingNodes = [...nodeMeta.values()].some(m => branchKinds.has(m.kind));

    if (!edges.some(e => e.fromBlockId === 'start') && blocks.length > 1) {
      addEdge(`edge-${now}-start`, 'start', 'default', blocks[1].id);
    }

    if (edges.length <= 1) {
      if (hasBranchingNodes) {
        throw new Error('AI flow is missing valid branch edges. Please regenerate with explicit sourceHandle for each branch.');
      }
      for (let i = 1; i < blocks.length - 1; i++) {
        addEdge(`edge-${now}-linear-${i}`, blocks[i].id, 'default', blocks[i + 1].id);
      }
    }

    return { blocks, edges };
  }

  showToast(message: string, type: Toast['type'] = 'info', icon = 'â„¹'): void {
    const id = ++this.toastId;
    this.toasts.update(t => [...t, { id, message, type, icon }]);
    setTimeout(() => this.toasts.update(t => t.filter(x => x.id !== id)), 3000);
  }

  @HostListener('document:keydown', ['$event'])
  onKeyDown(e: KeyboardEvent): void {
    const target = e.target as HTMLElement;
    const isInput = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable;
    if (isInput) return;
    if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); this.saveFlow(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); this.undo(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key === 'y') { e.preventDefault(); this.redo(); return; }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      const selBlock = this.selectedBlockId();
      if (selBlock && selBlock !== 'start') { const block = this.flowBlocks().find(b => b.id === selBlock); if (block) this.deleteBlock(block); return; }
      const selEdge = this.selectedEdgeId();
      if (selEdge) { this.blockEdges.set(this.blockEdges().filter(e => e.id !== selEdge)); this.selectedEdgeId.set(null); this.pushHistory(); }
    }
    if (e.key === 'Escape') {
      this.selectedBlockId.set(null); this.selectedItemId.set(null); this.editingItemBlockId.set(null);
      this.selectedEdgeId.set(null); this.showAddItemMenu.set(null); this.showAiFlowModal.set(false);
    }
  }

  isEmoji(str: string | null | undefined): boolean {
    if (!str) return false;
    // Simple check: emojis are usually short and don't contain slashes/dots
    return str.length < 8 && !str.includes('/') && !str.includes('.');
  }

  /* ─── Empty State ─── */
  isCanvasEmpty(): boolean {
    const blocks = this.flowBlocks();
    // Canvas considered empty when only Start block with its single default textBubble exists
    if (blocks.length === 1 && blocks[0].id === 'start' && blocks[0].items.length <= 1) return true;
    return blocks.length === 0;
  }

  /* ─── Validation ─── */
  hasBlockError(blockId: string): boolean {
    return this.errorBlockIds().has(blockId);
  }

  hasBlockingErrors(): boolean {
    return this.validationErrors().some(e => e.level === 'error');
  }

  validateFlow(): { blockId: string; message: string; level: 'error' | 'warning' }[] {
    const blocks = this.flowBlocks();
    const edges = this.blockEdges();
    const errors: { blockId: string; message: string; level: 'error' | 'warning' }[] = [];
    const blocksWithIncoming = new Set(edges.map(e => e.toBlockId));
    const blocksWithOutgoing = new Set(edges.map(e => e.fromBlockId));

    for (const block of blocks) {
      // Check: non-start blocks should have at least one incoming connection
      if (block.id !== 'start' && !blocksWithIncoming.has(block.id)) {
        errors.push({ blockId: block.id, message: `Block "${block.title}" is not connected to anything (no incoming connection)`, level: 'error' });
      }

      for (const item of block.items) {
        // Empty text bubbles
        if (item.type === 'textBubble' && !item.content?.trim()) {
          errors.push({ blockId: block.id, message: `Block "${block.title}" has an empty Text Message`, level: 'error' });
        }
        // Webhook with no URL
        if (item.type === 'webhook' && !item.webhookUrl?.trim()) {
          errors.push({ blockId: block.id, message: `Block "${block.title}" has a Webhook with no URL`, level: 'error' });
        }
        // Send Email with no recipient
        if (item.type === 'sendEmail' && !item.emailTo?.trim()) {
          errors.push({ blockId: block.id, message: `Block "${block.title}" has a Send Email with no recipient`, level: 'warning' });
        }
        // Input blocks without a variable name
        if (['textInput', 'emailInput', 'phoneInput', 'numberInput', 'datePicker', 'rating', 'fileUpload'].includes(item.type) && !item.variable?.trim()) {
          errors.push({ blockId: block.id, message: `Block "${block.title}" has an input with no variable name`, level: 'warning' });
        }
        // Condition with no variable
        if (item.type === 'condition' && !item.conditionVariable?.trim()) {
          errors.push({ blockId: block.id, message: `Block "${block.title}" has a Condition with no variable selected`, level: 'warning' });
        }
      }

      // Check: blocks (except terminus blocks) should have outgoing
      const hasNoOutgoing = !blocksWithOutgoing.has(block.id);
      const isTerminus = block.items.some(i => i.type === 'restart');
      if (hasNoOutgoing && !isTerminus && block.items.length > 0) {
        errors.push({ blockId: block.id, message: `Block "${block.title}" has no outgoing connection (dead end)`, level: 'warning' });
      }
    }

    return errors;
  }

  validateAndPublish(): void {
    const errors = this.validateFlow();
    const errorIds = new Set(errors.map(e => e.blockId));
    this.validationErrors.set(errors);
    this.errorBlockIds.set(errorIds);

    if (errors.length === 0) {
      this.publishFlow();
    } else {
      this.showValidation.set(true);
      const hasErrors = errors.some(e => e.level === 'error');
      this.showToast(
        hasErrors ? `${errors.length} issues found — fix before publishing` : `${errors.length} warnings — review before publishing`,
        hasErrors ? 'error' : 'warning',
        hasErrors ? '\u26A0' : '\u26A0\uFE0F'
      );
    }
  }

  forcePublish(): void {
    this.showValidation.set(false);
    this.publishFlow();
  }

  deleteBlockById(id: string): void {
    const block = this.flowBlocks().find(b => b.id === id);
    if (block && block.id !== 'start') {
      this.deleteBlock(block);
      // Auto-refresh validation list to reflect changes in the banner
      setTimeout(() => {
        const errors = this.validateFlow();
        this.validationErrors.set(errors);
        this.errorBlockIds.set(new Set(errors.map(e => e.blockId)));
        if (errors.length === 0) this.showValidation.set(false);
      }, 50);
    }
  }

  addWebhookHeader(item: BlockItem): void {
    if (!item.webhookHeaders) item.webhookHeaders = [];
    item.webhookHeaders.push({ id: genId(), key: '', value: '' });
    this.pushHistory();
  }

  removeWebhookHeader(item: BlockItem, idx: number): void {
    if (!item.webhookHeaders) return;
    item.webhookHeaders.splice(idx, 1);
    this.pushHistory();
  }
}