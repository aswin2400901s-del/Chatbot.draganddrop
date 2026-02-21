import { Component, inject, signal, computed, HostListener, ElementRef, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FlowService } from '../../services/flow.service';
import { UiService } from '../../services/ui.service';
import { ApiService } from '../../services/api.service';
import { ChatSandboxComponent } from '../chat-sandbox/chat-sandbox.component';
import type { FlowNode, FlowEdge, NodeType } from '../../models/types';

interface NodeDef {
  type: NodeType;
  label: string;
  cat: string;
  color: string;
  icon: string;
  desc: string;
}

const NODE_DEFS: NodeDef[] = [
  { type: 'startNode', label: 'Start', cat: 'general', color: '#10b981', icon: '▶', desc: 'Flow entry point' },
  { type: 'messageNode', label: 'Send Message', cat: 'general', color: '#6366f1', icon: '💬', desc: 'Bot sends a message' },
  { type: 'quickRepliesNode', label: 'Quick Replies', cat: 'general', color: '#3b82f6', icon: '⊞', desc: 'Offer choice buttons' },
  { type: 'userInputNode', label: 'User Input', cat: 'general', color: '#f59e0b', icon: '✎', desc: 'Wait for user text' },
  { type: 'conditionNode', label: 'Condition', cat: 'general', color: '#ef4444', icon: '◇', desc: 'Branch by logic' },
  { type: 'aiAgentNode', label: 'AI Agent', cat: 'ai', color: '#a855f7', icon: '🤖', desc: 'Call LLM with prompt' },
  { type: 'aiTriageNode', label: 'AI Triage', cat: 'ai', color: '#ec4899', icon: '🏥', desc: 'Classify urgency' },
  { type: 'bookingNode', label: 'Booking', cat: 'general', color: '#14b8a6', icon: '📅', desc: 'Schedule appointment' },
  { type: 'smartRouterNode', label: 'Smart Router', cat: 'ai', color: '#f97316', icon: '🔀', desc: 'AI-powered routing' },
  { type: 'databaseRecordNode', label: 'Save Record', cat: 'general', color: '#06b6d4', icon: '💾', desc: 'Store to database' },
  { type: 'apiWebhookNode', label: 'API / Webhook', cat: 'general', color: '#84cc16', icon: '🔗', desc: 'External HTTP call' },
  { type: 'endNode', label: 'End', cat: 'general', color: '#64748b', icon: '⏹', desc: 'End conversation' },
];

const CATEGORIES: Record<string, { label: string; color: string }> = {
  general: { label: 'General', color: '#6366f1' },
  ai: { label: 'AI / NLP', color: '#a855f7' },
};

@Component({
  selector: 'app-editor',
  standalone: true,
  imports: [CommonModule, FormsModule, ChatSandboxComponent],
  template: `
    @if (!flowService.currentFlow()) {
      <!-- No flow selected -->
      <div class="no-flow">
        <div class="no-flow-icon">✦</div>
        <h2 class="no-flow-title">No Flow Selected</h2>
        <p class="no-flow-text">Select a flow from the dashboard or create a new one</p>
        <button class="back-btn" (click)="ui.setActiveView('dashboard')">← Back to Dashboard</button>
      </div>
    } @else {
      <div class="editor-layout">
        <!-- Titlebar -->
        <div class="titlebar">
          <button class="back-arrow" (click)="ui.setActiveView('dashboard')">←</button>
          <input
            type="text"
            class="flow-title-input"
            [ngModel]="flowService.currentFlow()?.name"
            (ngModelChange)="updateFlowName($event)" />
          <div class="titlebar-actions">
            <button class="title-btn" (click)="sandboxOpen.set(!sandboxOpen())" [class.active]="sandboxOpen()">
              {{ sandboxOpen() ? '✕ Close Test' : '🧪 Test' }}
            </button>
            @if (flowService.isDirty()) {
              <span class="dirty-badge">Unsaved</span>
            }
            <button class="title-btn" (click)="saveFlow()" [disabled]="saving()">
              {{ saving() ? 'Saving...' : '💾 Save' }}
            </button>
            <button class="title-btn publish" (click)="publishFlow()">🚀 Publish</button>
          </div>
        </div>

        <div class="editor-body">
          <!-- Node Palette -->
          <div class="palette" [class.collapsed]="!paletteOpen()">
            <div class="palette-header">
              <span class="palette-title">Nodes</span>
              <button class="palette-toggle" (click)="paletteOpen.set(!paletteOpen())">
                {{ paletteOpen() ? '◂' : '▸' }}
              </button>
            </div>
            @if (paletteOpen()) {
              <div class="palette-search">
                <input type="text" [(ngModel)]="nodeSearch" placeholder="Search nodes..." class="search-sm" />
              </div>
              <div class="palette-list">
                @for (cat of categoryKeys; track cat) {
                  <div class="cat-group">
                    <div class="cat-label" [style.color]="categories[cat].color">{{ categories[cat].label }}</div>
                    @for (node of getNodesByCategory(cat); track node.type) {
                      <div
                        class="palette-node"
                        draggable="true"
                        (dragstart)="onDragStart($event, node)"
                        (click)="addNodeToCanvas(node)">
                        <span class="node-icon" [style.color]="node.color">{{ node.icon }}</span>
                        <div class="node-info">
                          <div class="node-label">{{ node.label }}</div>
                          <div class="node-desc">{{ node.desc }}</div>
                        </div>
                      </div>
                    }
                  </div>
                }
              </div>
            }
          </div>

          <!-- Canvas -->
          <div
            class="canvas-area flow-canvas"
            #canvasArea
            (click)="onCanvasClick($event)"
            (dragover)="onDragOver($event)"
            (drop)="onDrop($event)"
            (mousedown)="onCanvasMouseDown($event)"
            (mousemove)="onCanvasMouseMove($event)"
            (mouseup)="onCanvasMouseUp()"
            (wheel)="onCanvasWheel($event)">

            <svg
              class="canvas-svg"
              [style.transform]="'translate(' + panX() + 'px,' + panY() + 'px) scale(' + zoom() + ')'"
              [attr.width]="5000"
              [attr.height]="5000">

              <!-- Edges -->
              @for (edge of flowService.edges(); track edge.id) {
                <g class="edge-group" (click)="selectEdge(edge, $event)">
                  <path
                    [attr.d]="getEdgePath(edge)"
                    class="flow-edge"
                    [class.selected]="selectedEdgeId() === edge.id" />
                  
                  @if (selectedEdgeId() === edge.id) {
                    <g (click)="deleteSelectedEdge(edge, $event)">
                      <circle [attr.cx]="getEdgeMidpoint(edge).x" [attr.cy]="getEdgeMidpoint(edge).y" r="10" fill="#ef4444" />
                      <text [attr.x]="getEdgeMidpoint(edge).x - 4" [attr.y]="getEdgeMidpoint(edge).y + 4" fill="white" font-size="12" font-weight="bold">×</text>
                    </g>
                  }
                </g>
              }

              <!-- Nodes -->
              @for (node of flowService.nodes(); track node.id) {
                <g
                  class="node-group"
                  [attr.transform]="'translate(' + node.position.x + ',' + node.position.y + ')'"
                  (mousedown)="onNodeMouseDown($event, node)">

                  <!-- Node Box -->
                  <rect
                    width="180"
                    height="60"
                    rx="12"
                    [attr.fill]="flowService.selectedNodeId() === node.id ? '#1a1a2e' : '#12121f'"
                    [attr.stroke]="getNodeColor(node.type)"
                    [attr.stroke-opacity]="flowService.selectedNodeId() === node.id ? 0.8 : 0.3"
                    stroke-width="1.5" />

                  <!-- Accent Line -->
                  <rect
                    x="0" y="0" width="180" height="4" rx="12"
                    [attr.fill]="getNodeColor(node.type)" />

                  <!-- Icon & Label -->
                  <text x="14" y="32" [attr.fill]="getNodeColor(node.type)" font-size="16">
                    {{ getNodeIcon(node.type) }}
                  </text>
                  <text x="38" y="30" fill="#e2e8f0" font-size="12" font-weight="600" font-family="Outfit">
                    {{ getNodeLabel(node.type) }}
                  </text>
                  <text x="38" y="46" fill="#64748b" font-size="10" font-family="Outfit">
                    {{ node.type }}
                  </text>

                  <!-- Input Handle (left) -->
                  @if (node.type !== 'startNode') {
                    <circle
                      cx="0" cy="30" r="5"
                      class="flow-handle"
                      fill="#6366f1"
                      stroke="#080810"
                      stroke-width="2"
                      (mousedown)="onHandleMouseDown($event, node, 'target')" />
                  }

                  <!-- Output Handle (right) -->
                  @if (node.type !== 'endNode') {
                    <circle
                      cx="180" cy="30" r="5"
                      class="flow-handle"
                      fill="#6366f1"
                      stroke="#080810"
                      stroke-width="2"
                      (mousedown)="onHandleMouseDown($event, node, 'source')" />
                  }
                </g>
              }

              <!-- Connection In Progress -->
              @if (connectingFrom()) {
                <line
                  [attr.x1]="connectStartX()"
                  [attr.y1]="connectStartY()"
                  [attr.x2]="connectEndX()"
                  [attr.y2]="connectEndY()"
                  stroke="#6366f1"
                  stroke-width="2"
                  stroke-dasharray="6 4"
                  opacity="0.6" />
              }
            </svg>

            <!-- Zoom Controls -->
            <div class="zoom-controls">
              <button (click)="zoom.set(Math.min(zoom() + 0.1, 2))">+</button>
              <span class="zoom-label">{{ (zoom() * 100).toFixed(0) }}%</span>
              <button (click)="zoom.set(Math.max(zoom() - 0.1, 0.3))">−</button>
              <button (click)="fitView()">⊡</button>
            </div>
          </div>

          <!-- Properties Panel -->
          <div class="properties" [class.open]="!!selectedNode()">
            <div class="prop-header">
              <span class="prop-title">Node Configuration</span>
              <button class="prop-close" (click)="flowService.selectedNodeId.set(null)">×</button>
            </div>
            @if (selectedNode(); as node) {
              <div class="prop-content">
                <div class="prop-info">
                  <span class="prop-icon" [style.color]="getNodeColor(node.type)">{{ getNodeIcon(node.type) }}</span>
                  <div>
                    <div class="prop-type">{{ getNodeLabel(node.type) }}</div>
                    <div class="prop-id">ID: {{ node.id }}</div>
                  </div>
                </div>

                <!-- Node Specific Controls -->
                <div class="prop-fields">
                  <!-- Start Node -->
                  @if (node.type === 'startNode') {
                    <div class="hint-box">This is where the conversation begins.</div>
                  }

                  <!-- Message / End Nodes -->
                  @if (node.type === 'messageNode' || node.type === 'endNode') {
                    <div class="field">
                      <label>Message Text</label>
                      <textarea
                        [ngModel]="node.data['message']"
                        (ngModelChange)="updateNodeData('message', $event)"
                        placeholder="Hello! How can I help?"></textarea>
                    </div>
                  }

                  <!-- Quick Replies -->
                  @if (node.type === 'quickRepliesNode') {
                    <div class="field">
                      <label>Prompt Text</label>
                      <textarea [ngModel]="node.data['message']" (ngModelChange)="updateNodeData('message', $event)"></textarea>
                    </div>
                    <div class="field">
                      <label>Buttons</label>
                      <div class="btn-list">
                        @for (btn of node.data['buttons'] || []; track $index) {
                          <div class="btn-item">
                            <input type="text" [ngModel]="btn" (ngModelChange)="updateQuickReplyButton($index, $event)" />
                            <button (click)="removeQuickReplyButton($index)">×</button>
                          </div>
                        }
                        <button class="add-btn" (click)="addQuickReplyButton()">+ Add Button</button>
                      </div>
                    </div>
                  }

                  <!-- User Input -->
                  @if (node.type === 'userInputNode') {
                    <div class="field">
                      <label>Placeholder</label>
                      <input type="text" [ngModel]="node.data['placeholder']" (ngModelChange)="updateNodeData('placeholder', $event)" />
                    </div>
                    <div class="field">
                      <label>Save to Variable</label>
                      <input type="text" [ngModel]="node.data['variable']" (ngModelChange)="updateNodeData('variable', $event)" placeholder="e.g. user_name" />
                    </div>
                  }

                  <!-- Condition -->
                  @if (node.type === 'conditionNode') {
                    <div class="field">
                      <label>Variable</label>
                      <input type="text" [ngModel]="node.data['variable']" (ngModelChange)="updateNodeData('variable', $event)" />
                    </div>
                    <div class="field">
                      <label>Operator</label>
                      <select [ngModel]="node.data['operator'] || 'equals'" (ngModelChange)="updateNodeData('operator', $event)">
                        <option value="equals">Equals</option>
                        <option value="contains">Contains</option>
                        <option value="not_equals">Not Equals</option>
                        <option value="greater_than">Greater Than</option>
                        <option value="less_than">Less Than</option>
                      </select>
                    </div>
                    <div class="field">
                      <label>Value</label>
                      <input type="text" [ngModel]="node.data['value']" (ngModelChange)="updateNodeData('value', $event)" />
                    </div>
                  }

                  <!-- AI Agent -->
                  @if (node.type === 'aiAgentNode') {
                    <div class="field">
                      <label>System Prompt</label>
                      <textarea [ngModel]="node.data['systemPrompt']" (ngModelChange)="updateNodeData('systemPrompt', $event)" rows="5"></textarea>
                    </div>
                    <div class="flex-row">
                      <label class="check-label">
                        <input type="checkbox" [ngModel]="node.data['useRag']" (ngModelChange)="updateNodeData('useRag', $event)" />
                        Use Knowledge Base (RAG)
                      </label>
                    </div>
                    <div class="field">
                      <label>Output Variable</label>
                      <input type="text" [ngModel]="node.data['outputVariable']" (ngModelChange)="updateNodeData('outputVariable', $event)" />
                    </div>
                  }

                  <!-- API Webhook -->
                  @if (node.type === 'apiWebhookNode') {
                    <div class="field">
                      <label>Endpoint URL</label>
                      <input type="text" [ngModel]="node.data['url']" (ngModelChange)="updateNodeData('url', $event)" />
                    </div>
                    <div class="field">
                      <label>Method</label>
                      <select [ngModel]="node.data['method'] || 'GET'" (ngModelChange)="updateNodeData('method', $event)">
                        <option value="GET">GET</option>
                        <option value="POST">POST</option>
                      </select>
                    </div>
                  }
                </div>

                <div class="prop-footer">
                  <button class="footer-btn" (click)="duplicateSelectedNode()">⧉ Duplicate</button>
                  <button class="footer-btn danger" (click)="deleteSelectedNode()">✕ Delete Node</button>
                </div>
              </div>
            }
          </div>

          <!-- Chat Sandbox -->
          <div class="sandbox-panel" [class.open]="sandboxOpen()">
            <button class="sandbox-toggle" (click)="sandboxOpen.set(!sandboxOpen())">
              {{ sandboxOpen() ? '▸' : '◂' }} Test
            </button>
            @if (sandboxOpen()) {
              <app-chat-sandbox />
            }
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    .no-flow {
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      height: 100%; background: #080810; color: #64748b;
    }
    .no-flow-icon { font-size: 64px; color: #6366f1; opacity: 0.4; margin-bottom: 16px; }
    .no-flow-title { font-size: 24px; font-weight: 800; color: #f1f5f9; margin-bottom: 8px; }
    .no-flow-text { font-size: 14px; margin-bottom: 24px; }
    .back-btn {
      padding: 12px 24px; background: #6366f1; border: none; border-radius: 14px;
      color: white; font-family: 'Outfit'; font-weight: 700; font-size: 14px; cursor: pointer;
    }
    .back-btn:hover { background: #4f46e5; }

    .editor-layout { display: flex; flex-direction: column; height: 100%; background: #080810; }

    .titlebar {
      display: flex; align-items: center; gap: 12px;
      padding: 10px 16px; border-bottom: 1px solid #1e1e35; background: #0e0e1a;
    }
    .back-arrow {
      padding: 6px 12px; background: none; border: 1px solid #1e1e35; border-radius: 8px;
      color: #94a3b8; cursor: pointer; font-size: 16px; transition: all 0.2s;
    }
    .back-arrow:hover { border-color: #6366f155; color: #e2e8f0; }
    .flow-title-input {
      flex: 1; background: none; border: none; color: #f1f5f9;
      font-family: 'Outfit'; font-size: 16px; font-weight: 700; outline: none;
    }
    .titlebar-actions { display: flex; align-items: center; gap: 8px; }
    .dirty-badge {
      font-size: 11px; padding: 3px 10px; background: rgba(245,158,11,0.15);
      color: #f59e0b; border-radius: 6px; font-weight: 600;
    }
    .title-btn {
      padding: 8px 16px; background: #12121f; border: 1px solid #1e1e35; border-radius: 10px;
      color: #94a3b8; font-family: 'Outfit'; font-size: 12px; font-weight: 600; cursor: pointer;
      transition: all 0.2s;
    }
    .title-btn:hover { border-color: #6366f155; color: #e2e8f0; }
    .title-btn.publish { background: rgba(99,102,241,0.1); color: #6366f1; border-color: rgba(99,102,241,0.3); }
    .title-btn.publish:hover { background: #6366f1; color: white; }
    .title-btn:disabled { opacity: 0.5; cursor: not-allowed; }

    .editor-body { display: flex; flex: 1; overflow: hidden; }

    /* Palette */
    .palette {
      width: 256px; border-right: 1px solid #1e1e35; background: #0e0e1a;
      display: flex; flex-direction: column; overflow: hidden; transition: width 0.3s;
    }
    .palette.collapsed { width: 44px; }
    .palette-header {
      display: flex; align-items: center; justify-content: space-between;
      padding: 14px 12px; border-bottom: 1px solid #1e1e35;
    }
    .palette-title { font-size: 13px; font-weight: 700; color: #f1f5f9; }
    .palette-toggle {
      background: none; border: none; color: #64748b; cursor: pointer; font-size: 14px;
    }
    .palette-search { padding: 8px 10px; }
    .search-sm {
      width: 100%; padding: 8px 12px; background: #12121f; border: 1px solid #1e1e35;
      border-radius: 10px; color: #e2e8f0; font-family: 'Outfit'; font-size: 12px; outline: none;
    }
    .search-sm:focus { border-color: #6366f1; }
    .search-sm::placeholder { color: #475569; }

    .palette-list { flex: 1; overflow-y: auto; padding: 4px 8px; }
    .cat-group { margin-bottom: 16px; }
    .cat-label {
      font-size: 10px; font-weight: 800; letter-spacing: 1px;
      text-transform: uppercase; padding: 4px 8px; margin-bottom: 4px;
    }
    .palette-node {
      display: flex; align-items: center; gap: 10px;
      padding: 8px 10px; border-radius: 10px; cursor: grab;
      transition: background 0.15s;
    }
    .palette-node:hover { background: #12121f; }
    .palette-node:active { cursor: grabbing; }
    .node-icon { font-size: 18px; flex-shrink: 0; width: 24px; text-align: center; }
    .node-info { overflow: hidden; }
    .node-label { font-size: 12px; font-weight: 600; color: #e2e8f0; }
    .node-desc { font-size: 10px; color: #64748b; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

    /* Canvas */
    .canvas-area {
      flex: 1; position: relative; overflow: hidden; cursor: grab; user-select: none;
    }
    .canvas-area:active { cursor: grabbing; }
    .canvas-svg {
      position: absolute; top: 0; left: 0; transform-origin: 0 0;
    }
    .node-group { cursor: pointer; }
    .node-group:hover rect:first-child { filter: brightness(1.1); }
    .edge-group { cursor: pointer; }

    .zoom-controls {
      position: absolute; bottom: 16px; left: 16px;
      display: flex; align-items: center; gap: 4px;
      background: #0e0e1a; border: 1px solid #1e1e35; border-radius: 10px;
      padding: 4px 8px;
    }
    .zoom-controls button {
      padding: 4px 10px; background: none; border: 1px solid #1e1e35; border-radius: 6px;
      color: #94a3b8; cursor: pointer; font-size: 14px; font-family: 'JetBrains Mono';
      transition: all 0.15s;
    }
    .zoom-controls button:hover { background: #12121f; color: #e2e8f0; }
    .zoom-label { font-size: 11px; color: #64748b; font-family: 'JetBrains Mono'; min-width: 38px; text-align: center; }

    /* Properties Panel */
    .properties {
      width: 0; transition: width 0.3s; background: #0e0e1a; border-left: 1px solid #1e1e35;
      display: flex; flex-direction: column; overflow: hidden;
    }
    .properties.open { width: 320px; }
    .prop-header {
      padding: 16px; border-bottom: 1px solid #1e1e35; display: flex;
      align-items: center; justify-content: space-between;
    }
    .prop-title { font-size: 13px; font-weight: 700; color: #f1f5f9; }
    .prop-close { background: none; border: none; color: #64748b; font-size: 20px; cursor: pointer; }
    .prop-content { flex: 1; overflow-y: auto; padding: 20px; }
    .prop-info { display: flex; align-items: center; gap: 12px; margin-bottom: 24px; }
    .prop-icon { font-size: 24px; }
    .prop-type { font-size: 15px; font-weight: 700; color: #e2e8f0; }
    .prop-id { font-size: 10px; color: #64748b; font-family: 'JetBrains Mono'; }

    .prop-fields { display: flex; flex-direction: column; gap: 20px; }
    .field { display: flex; flex-direction: column; gap: 8px; }
    .field label { font-size: 11px; font-weight: 700; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.5px; }
    .field input, .field textarea, .field select {
      padding: 10px 12px; background: #12121f; border: 1px solid #1e1e35;
      border-radius: 8px; color: #e2e8f0; font-family: 'Outfit'; font-size: 13px; outline: none;
    }
    .field input:focus, .field textarea:focus { border-color: #6366f1; }
    .hint-box { padding: 12px; background: rgba(99,102,241,0.05); border: 1px dashed rgba(99,102,241,0.2); border-radius: 10px; font-size: 12px; color: #94a3b8; }

    .btn-list { display: flex; flex-direction: column; gap: 8px; }
    .btn-item { display: flex; gap: 6px; }
    .btn-item input { flex: 1; }
    .btn-item button {
      padding: 0 10px; background: rgba(239,68,68,0.1); border: 1px solid rgba(239,68,68,0.2);
      border-radius: 6px; color: #ef4444; cursor: pointer;
    }
    .add-btn {
      padding: 8px; background: none; border: 1px dashed #1e1e35; border-radius: 8px;
      color: #6366f1; font-size: 11px; font-weight: 700; cursor: pointer;
    }
    .flex-row { display: flex; align-items: center; gap: 8px; }
    .check-label { display: flex; align-items: center; gap: 8px; font-size: 13px; color: #e2e8f0; cursor: pointer; }

    .prop-footer {
      padding: 16px 20px; border-top: 1px solid #1e1e35; display: flex; gap: 10px;
      background: rgba(8,8,16,0.3);
    }
    .footer-btn {
      flex: 1; padding: 10px; background: #12121f; border: 1px solid #1e1e35;
      border-radius: 10px; color: #94a3b8; font-size: 12px; font-weight: 600;
      cursor: pointer; transition: all 0.2s; font-family: 'Outfit';
    }
    .footer-btn:hover { border-color: #6366f155; color: #e2e8f0; }
    .footer-btn.danger:hover { background: rgba(239,68,68,0.05); border-color: #ef444433; color: #ef4444; }

    .title-btn.active { background: #6366f1; color: white; border-color: #6366f1; }

    /* Sandbox panel */
    .sandbox-panel {
      width: 0; transition: width 0.3s; position: relative; overflow: hidden;
      background: #0e0e1a; border-left: 1px solid #1e1e35;
    }
    .sandbox-panel.open { width: 360px; }
    .sandbox-toggle {
      position: absolute; left: -32px; top: 50%; transform: translateY(-50%);
      writing-mode: vertical-rl; text-orientation: mixed;
      padding: 12px 6px; background: #0e0e1a; border: 1px solid #1e1e35;
      border-radius: 8px 0 0 8px; color: #64748b; cursor: pointer;
      font-size: 12px; font-family: 'Outfit'; z-index: 10;
      box-shadow: -4px 0 10px rgba(0,0,0,0.2);
    }
    .sandbox-toggle:hover { color: #94a3b8; background: #12121f; }

    app-chat-sandbox { display: block; height: 100%; }
  `],
})
export class EditorComponent {
  flowService = inject(FlowService);
  ui = inject(UiService);
  private api = inject(ApiService);

  paletteOpen = signal(true);
  sandboxOpen = signal(true);
  nodeSearch = '';
  saving = signal(false);

  /* Canvas state */
  zoom = signal(1);
  panX = signal(0);
  panY = signal(0);
  Math = Math;

  /* Properties Panel */
  selectedNode = computed(() => {
    const id = this.flowService.selectedNodeId();
    return this.flowService.nodes().find(n => n.id === id) || null;
  });

  updateNodeData(key: string, value: any): void {
    const node = this.selectedNode();
    if (node) {
      this.flowService.updateNodeData(node.id, { [key]: value });
    }
  }

  addQuickReplyButton(): void {
    const node = this.selectedNode();
    if (!node) return;
    const buttons = node.data['buttons'] || [];
    this.updateNodeData('buttons', [...buttons, 'New Button']);
  }

  removeQuickReplyButton(index: number): void {
    const node = this.selectedNode();
    if (!node) return;
    const buttons = [...(node.data['buttons'] || [])];
    buttons.splice(index, 1);
    this.updateNodeData('buttons', buttons);
  }

  updateQuickReplyButton(index: number, val: string): void {
    const node = this.selectedNode();
    if (!node) return;
    const buttons = [...(node.data['buttons'] || [])];
    buttons[index] = val;
    this.updateNodeData('buttons', buttons);
  }

  /* Drag state */
  private draggingNodeId: string | null = null;
  private dragOffsetX = 0;
  private dragOffsetY = 0;
  private isPanning = false;
  private lastPanX = 0;
  private lastPanY = 0;

  /* Connecting state */
  connectingFrom = signal<FlowNode | null>(null);
  connectingType = signal<'source' | 'target'>('source');
  connectStartX = signal(0);
  connectStartY = signal(0);
  connectEndX = signal(0);
  connectEndY = signal(0);

  selectedEdgeId = signal<string | null>(null);

  categories = CATEGORIES;
  categoryKeys = Object.keys(CATEGORIES);

  getNodesByCategory(cat: string): NodeDef[] {
    const q = this.nodeSearch.toLowerCase();
    return NODE_DEFS.filter(n =>
      n.cat === cat && (!q || n.label.toLowerCase().includes(q) || n.desc.toLowerCase().includes(q))
    );
  }

  getNodeColor(type: string): string {
    return NODE_DEFS.find(n => n.type === type)?.color || '#6366f1';
  }
  getNodeIcon(type: string): string {
    return NODE_DEFS.find(n => n.type === type)?.icon || '⬡';
  }
  getNodeLabel(type: string): string {
    return NODE_DEFS.find(n => n.type === type)?.label || type;
  }

  getEdgePath(edge: FlowEdge): string {
    const sourceNode = this.flowService.nodes().find(n => n.id === edge.source);
    const targetNode = this.flowService.nodes().find(n => n.id === edge.target);
    if (!sourceNode || !targetNode) return '';

    const sx = sourceNode.position.x + 180;
    const sy = sourceNode.position.y + 30;
    const tx = targetNode.position.x;
    const ty = targetNode.position.y + 30;
    const dx = Math.abs(tx - sx) * 0.5;
    return `M ${sx} ${sy} C ${sx + dx} ${sy}, ${tx - dx} ${ty}, ${tx} ${ty}`;
  }

  getEdgeMidpoint(edge: FlowEdge): { x: number; y: number } {
    const sourceNode = this.flowService.nodes().find(n => n.id === edge.source);
    const targetNode = this.flowService.nodes().find(n => n.id === edge.target);
    if (!sourceNode || !targetNode) return { x: 0, y: 0 };

    const sx = sourceNode.position.x + 180;
    const sy = sourceNode.position.y + 30;
    const tx = targetNode.position.x;
    const ty = targetNode.position.y + 30;

    return { x: (sx + tx) / 2, y: (sy + ty) / 2 };
  }

  deleteSelectedEdge(edge: FlowEdge, e: MouseEvent): void {
    e.stopPropagation();
    this.flowService.setEdges(this.flowService.edges().filter(ed => ed.id !== edge.id));
    this.selectedEdgeId.set(null);
  }

  /* Palette Drag */
  onDragStart(e: DragEvent, node: NodeDef): void {
    e.dataTransfer?.setData('nodeType', node.type);
  }

  onDragOver(e: DragEvent): void {
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
  }

  onDrop(e: DragEvent): void {
    e.preventDefault();
    const type = e.dataTransfer?.getData('nodeType') as NodeType;
    if (!type) return;
    const rect = (e.target as HTMLElement).closest('.canvas-area')?.getBoundingClientRect();
    if (!rect) return;
    const x = (e.clientX - rect.left - this.panX()) / this.zoom();
    const y = (e.clientY - rect.top - this.panY()) / this.zoom();
    this.addNodeAtPosition(type, x, y);
  }

  deleteSelectedNode(): void {
    const id = this.flowService.selectedNodeId();
    if (id) {
      this.flowService.removeNode(id);
      this.flowService.setSelectedNodeId(null);
    }
  }

  duplicateSelectedNode(): void {
    const node = this.selectedNode();
    if (!node) return;
    const id = `${node.type}-${Date.now().toString(36)}`;
    const newNode: FlowNode = {
      ...JSON.parse(JSON.stringify(node)),
      id,
      position: { x: node.position.x + 40, y: node.position.y + 40 }
    };
    this.flowService.addNode(newNode);
    this.flowService.setSelectedNodeId(id);
  }

  addNodeToCanvas(def: NodeDef): void {
    const nodes = this.flowService.nodes();
    const x = 100 + (nodes.length % 4) * 220;
    const y = 100 + Math.floor(nodes.length / 4) * 100;
    this.addNodeAtPosition(def.type, x, y);
  }

  private addNodeAtPosition(type: NodeType, x: number, y: number): void {
    const id = `${type}-${Date.now().toString(36)}`;
    const node: FlowNode = { id, type, position: { x, y }, data: {} };
    this.flowService.addNode(node);
    this.flowService.setSelectedNodeId(id);
  }

  /* Canvas Interaction */
  onCanvasClick(e: MouseEvent): void {
    if ((e.target as HTMLElement).closest('.node-group, .edge-group')) return;
    this.flowService.setSelectedNodeId(null);
    this.selectedEdgeId.set(null);
  }

  onCanvasMouseDown(e: MouseEvent): void {
    if ((e.target as HTMLElement).closest('.node-group, .flow-handle')) return;
    this.isPanning = true;
    this.lastPanX = e.clientX;
    this.lastPanY = e.clientY;
  }

  onCanvasMouseMove(e: MouseEvent): void {
    if (this.isPanning) {
      this.panX.update(v => v + (e.clientX - this.lastPanX));
      this.panY.update(v => v + (e.clientY - this.lastPanY));
      this.lastPanX = e.clientX;
      this.lastPanY = e.clientY;
    }

    if (this.draggingNodeId) {
      const rect = (e.target as HTMLElement).closest('.canvas-area')?.getBoundingClientRect();
      if (!rect) return;
      const x = (e.clientX - rect.left - this.panX()) / this.zoom() - this.dragOffsetX;
      const y = (e.clientY - rect.top - this.panY()) / this.zoom() - this.dragOffsetY;
      this.flowService.updateNodePosition(this.draggingNodeId, x, y);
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
    this.draggingNodeId = null;

    if (this.connectingFrom()) {
      /* Try to find a target node near the drop point */
      const endX = this.connectEndX();
      const endY = this.connectEndY();
      const targetNode = this.flowService.nodes().find(n => {
        const nx = n.position.x;
        const ny = n.position.y;
        return endX >= nx - 15 && endX <= nx + 195 && endY >= ny - 15 && endY <= ny + 75;
      });
      if (targetNode && targetNode.id !== this.connectingFrom()!.id) {
        const edge: FlowEdge = {
          id: `e-${Date.now().toString(36)}`,
          source: this.connectingType() === 'source' ? this.connectingFrom()!.id : targetNode.id,
          target: this.connectingType() === 'source' ? targetNode.id : this.connectingFrom()!.id,
        };
        this.flowService.addEdge(edge);
      }
      this.connectingFrom.set(null);
    }
  }

  onCanvasWheel(e: WheelEvent): void {
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.05 : 0.05;
    this.zoom.set(Math.max(0.3, Math.min(2, this.zoom() + delta)));
  }

  /* Node Interaction */
  onNodeMouseDown(e: MouseEvent, node: FlowNode): void {
    e.stopPropagation();
    this.flowService.setSelectedNodeId(node.id);
    this.draggingNodeId = node.id;

    const rect = (e.target as SVGElement).closest('.canvas-area')?.getBoundingClientRect();
    if (!rect) return;
    this.dragOffsetX = (e.clientX - rect.left - this.panX()) / this.zoom() - node.position.x;
    this.dragOffsetY = (e.clientY - rect.top - this.panY()) / this.zoom() - node.position.y;
  }

  onHandleMouseDown(e: MouseEvent, node: FlowNode, handleType: 'source' | 'target'): void {
    e.stopPropagation();
    this.connectingFrom.set(node);
    this.connectingType.set(handleType);

    const x = handleType === 'source' ? node.position.x + 180 : node.position.x;
    const y = node.position.y + 30;
    this.connectStartX.set(x);
    this.connectStartY.set(y);
    this.connectEndX.set(x);
    this.connectEndY.set(y);
  }

  selectEdge(edge: FlowEdge, e: MouseEvent): void {
    e.stopPropagation();
    this.selectedEdgeId.set(edge.id);
  }

  @HostListener('document:keydown', ['$event'])
  onKeyDown(e: KeyboardEvent): void {
    const target = e.target as HTMLElement;
    if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
      return;
    }

    if (e.key === 'Delete' || e.key === 'Backspace') {
      const selNode = this.flowService.selectedNodeId();
      if (selNode) {
        this.flowService.removeNode(selNode);
        return;
      }
      const selEdge = this.selectedEdgeId();
      if (selEdge) {
        this.flowService.setEdges(this.flowService.edges().filter(e => e.id !== selEdge));
        this.selectedEdgeId.set(null);
      }
    }
  }

  fitView(): void {
    this.panX.set(40);
    this.panY.set(40);
    this.zoom.set(1);
  }

  updateFlowName(name: string): void {
    const flow = this.flowService.currentFlow();
    if (flow) this.flowService.currentFlow.set({ ...flow, name });
  }

  saveFlow(): void {
    const flow = this.flowService.currentFlow();
    if (!flow) return;
    this.saving.set(true);
    this.api.updateFlow(flow.id, {
      name: flow.name,
      flow_data: { nodes: this.flowService.nodes(), edges: this.flowService.edges() },
    }).subscribe({
      next: () => { this.flowService.isDirty.set(false); this.saving.set(false); },
      error: () => this.saving.set(false),
    });
  }

  publishFlow(): void {
    const flow = this.flowService.currentFlow();
    if (!flow) return;
    this.api.publishFlow(flow.id).subscribe({
      next: (updated: any) => this.flowService.currentFlow.set(updated),
    });
  }
}
