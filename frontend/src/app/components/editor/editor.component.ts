import { Component, inject, signal, computed, HostListener, ElementRef, ViewChild, OnDestroy, effect, OnInit, AfterViewChecked } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FlowService } from '../../services/flow.service';
import { UiService } from '../../services/ui.service';
import { ApiService } from '../../services/api.service';
import { ChatSandboxComponent } from '../chat-sandbox/chat-sandbox.component';
import type { FlowNode, FlowEdge, NodeType } from '../../models/types';

interface Toast {
  id: number;
  message: string;
  type: 'success' | 'error' | 'info' | 'warning';
  icon: string;
}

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
  { type: 'aiTriageNode', label: 'AI Triage', cat: 'ai', color: '#ec4899', icon: '📋', desc: 'Classify urgency' },
  { type: 'bookingNode', label: 'Booking', cat: 'general', color: '#14b8a6', icon: '📅', desc: 'Schedule appointment' },
  { type: 'smartRouterNode', label: 'Smart Router', cat: 'ai', color: '#f97316', icon: '🔀', desc: 'AI-powered routing' },
  { type: 'databaseRecordNode', label: 'Save Record', cat: 'general', color: '#06b6d4', icon: '💾', desc: 'Store to database' },
  { type: 'apiWebhookNode', label: 'API / Webhook', cat: 'general', color: '#84cc16', icon: '🔗', desc: 'External HTTP call' },
  { type: 'endNode', label: 'End', cat: 'general', color: '#64748b', icon: '⏹', desc: 'End conversation' },
  { type: 'sentimentNode', label: 'Sentiment', cat: 'ai', color: '#e879f9', icon: '😊', desc: 'Detect user mood' },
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
      <div class="editor-layout" [class.fullscreen-mode]="ui.fullscreen()">
        <!-- Titlebar -->
        <div class="titlebar">
          <button class="title-btn icon-btn" (click)="ui.setActiveView('dashboard')" title="Back to Dashboard">🏠</button>
          
          <div class="tb-divider"></div>
          
          <button 
            class="title-btn" 
            (click)="ui.setSidebarOpen(!ui.sidebarOpen())" 
            [class.active-toggle]="ui.sidebarOpen()"
            [title]="ui.sidebarOpen() ? 'Hide App Sidebar' : 'Show App Sidebar'">
            {{ ui.sidebarOpen() ? '« Close Nav' : '» Open Nav' }}
          </button>
          
          <button 
            class="title-btn" 
            (click)="paletteOpen.set(!paletteOpen())" 
            [class.active-toggle]="paletteOpen()"
            [title]="paletteOpen() ? 'Hide Node Palette' : 'Show Node Palette'">
            {{ paletteOpen() ? '▦ Nodes' : '⬡ Nodes' }}
          </button>

          <input
            type="text"
            class="flow-title-input"
            [ngModel]="flowService.currentFlow()?.name"
            (ngModelChange)="updateFlowName($event)" />

          <div class="titlebar-actions">
            <button 
              class="title-btn" 
              (click)="showPropertiesPanel.set(!showPropertiesPanel())" 
              [class.active-toggle]="showPropertiesPanel()"
              [title]="showPropertiesPanel() ? 'Hide Properties' : 'Show Properties'">
              {{ showPropertiesPanel() ? '⚙ Props' : '⚑ Props' }}
            </button>
            
            <span class="tb-divider"></span>
            
            <button class="title-btn icon-btn" (click)="flowService.undo()" [disabled]="!flowService.canUndo()" title="Undo (Ctrl+Z)">↩</button>
            <button class="title-btn icon-btn" (click)="flowService.redo()" [disabled]="!flowService.canRedo()" title="Redo (Ctrl+Y)">↪</button>
            
            <span class="tb-divider"></span>
            
            <button class="title-btn" (click)="validateFlow()" title="Validate Flow">✓ Validate</button>
            <button class="title-btn" (click)="saveFlow()" [disabled]="saving()">
              {{ saving() ? 'Saving...' : '💾 Save' }}
            </button>
            <button class="title-btn" (click)="quickTest()" title="Quick Test Flow">⚡ Quick Test</button>
            <button class="title-btn publish" (click)="publishFlow()">🚀 Publish</button>
            
            <button class="title-btn icon-btn" (click)="showShortcuts.set(true)" title="Keyboard Shortcuts (?)">⌨</button>
            <button class="title-btn icon-btn" (click)="ui.toggleFullscreen()" [title]="ui.fullscreen() ? 'Exit Fullscreen' : 'Enter Fullscreen (Ctrl+Alt+F)'">
              {{ ui.fullscreen() ? '❐' : '⛶' }}
            </button>
          </div>
        </div>

        <div class="editor-body">
          @if (wizardOpen()) {
            <div class="wizard-overlay" role="dialog" aria-modal="true">
              <div class="wizard-card wizard-large">
                <div class="wizard-header">
                  <div class="wizard-title">🤖 Bot Builder Wizard</div>
                  <div class="wizard-sub">Choose a template and customize - ready in seconds!</div>
                </div>

                <div class="wizard-main">
                  <div class="wizard-body">
                  <!-- Bot Preset Selection -->
                  <div class="field">
                    <label>Select Bot Template</label>
                    <div class="preset-grid">
                      <div 
                        class="preset-card"
                        [class.selected]="wizardPreset() === 'ecommerce'"
                        (click)="wizardPreset.set('ecommerce')">
                        <div class="preset-icon">🛒</div>
                        <div class="preset-name">E-commerce Support</div>
                        <div class="preset-desc">Order tracking, returns, refunds</div>
                      </div>

                      <div 
                        class="preset-card"
                        [class.selected]="wizardPreset() === 'banking'"
                        (click)="wizardPreset.set('banking')">
                        <div class="preset-icon">🏦</div>
                        <div class="preset-name">Banking Assistant</div>
                        <div class="preset-desc">Account inquiries, transfers, loans</div>
                      </div>

                      <div 
                        class="preset-card"
                        [class.selected]="wizardPreset() === 'support'"
                        (click)="wizardPreset.set('support')">
                        <div class="preset-icon">🎟️</div>
                        <div class="preset-name">Support Ticket Bot</div>
                        <div class="preset-desc">Issue classification, routing</div>
                      </div>

                      <div 
                        class="preset-card"
                        [class.selected]="wizardPreset() === 'healthcare'"
                        (click)="wizardPreset.set('healthcare')">
                        <div class="preset-icon">⚕️</div>
                        <div class="preset-name">Healthcare Bot</div>
                        <div class="preset-desc">Appointments, doctor search</div>
                      </div>

                      <div 
                        class="preset-card"
                        [class.selected]="wizardPreset() === 'education'"
                        (click)="wizardPreset.set('education')">
                        <div class="preset-icon">🎓</div>
                        <div class="preset-name">Education Assistant</div>
                        <div class="preset-desc">Course rec, doubt clearing</div>
                      </div>
                    </div>
                  </div>

                  <!-- Bot Customization -->
                  <div class="field">
                    <label>Bot Name</label>
                    <input
                      type="text"
                      [ngModel]="wizardBotName()"
                      (ngModelChange)="wizardBotName.set($event)"
                      placeholder="e.g. Customer Support Bot" />
                  </div>

                  <div class="field">
                    <label>Initial Greeting</label>
                    <textarea
                      rows="2"
                      [ngModel]="wizardGreeting()"
                      (ngModelChange)="wizardGreeting.set($event)"
                      placeholder="e.g. Hello! How can I help you today?"></textarea>
                  </div>

                  <!-- Knowledge Base Section -->
                  <div class="kb-section">
                    <div class="kb-header">
                      <label class="check-label">
                        <input
                          type="checkbox"
                          [checked]="wizardUseRag()"
                          (change)="onWizardUseRagChange($event)" />
                        <strong>Add Knowledge Base (RAG)</strong>
                      </label>
                      <span class="kb-hint">Attach documents or URLs for contextual responses</span>
                    </div>

                    @if (wizardUseRag()) {
                      <div class="kb-inputs">
                        <div class="field">
                          <label>Knowledge Source URL</label>
                          <input
                            type="url"
                            [ngModel]="wizardKbUrl()"
                            (ngModelChange)="wizardKbUrl.set($event)"
                            placeholder="https://example.com/docs or https://example.com/sitemap.xml" />
                          <div class="hint-text">Will crawl and index all content from this source</div>
                        </div>

                        <div class="field">
                          <label>Or Upload Documents</label>
                          <div class="file-upload">
                            <input 
                              type="file" 
                              multiple
                              accept=".pdf,.txt,.doc,.docx"
                              (change)="onKbFilesSelected($event)"
                              #kbFileInput />
                            <button class="upload-btn" (click)="kbFileInput.click()">
                              📁 Choose Files (PDF, TXT, DOC)
                            </button>
                            @if (wizardKbFiles().length > 0) {
                              <div class="file-list">
                                @for (file of wizardKbFiles(); track file.name) {
                                  <div class="file-item">
                                    <span>📄 {{ file.name }}</span>
                                    <button (click)="removeKbFile(file.name)" class="remove-btn">×</button>
                                  </div>
                                }
                              </div>
                            }
                          </div>
                        </div>
                      </div>
                    }
                  </div>
                </div>

                <div class="wizard-footer">
                  <button class="footer-btn wide" (click)="generateWizardFlow()">
                    ✓ Create Bot
                  </button>
                  <button class="footer-btn secondary wide" (click)="wizardOpen.set(false)">
                    ⚙ Advanced Editor
                  </button>
                </div>
                </div>
              </div>
            </div>
          }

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
            (wheel)="onCanvasWheel($event)"
            (contextmenu)="onContextMenu($event)">

            <svg
              class="canvas-svg"
              [style.transform]="'translate(' + panX() + 'px,' + panY() + 'px) scale(' + zoom() + ')'"
              [attr.width]="5000"
              [attr.height]="5000">

              <!-- Grid Pattern -->
              <defs>
                <pattern id="grid-dots" width="24" height="24" patternUnits="userSpaceOnUse">
                  <circle cx="12" cy="12" r="1" fill="#1e1e35" />
                </pattern>
                <!-- Animated flow marker -->
                <marker id="flow-dot" viewBox="0 0 6 6" refX="3" refY="3" markerWidth="6" markerHeight="6">
                  <circle cx="3" cy="3" r="2.5" fill="#6366f1" />
                </marker>
              </defs>
              <rect width="5000" height="5000" fill="url(#grid-dots)" />

              <!-- Edges -->
              @for (edge of flowService.edges(); track edge.id) {
                <g class="edge-group" (click)="selectEdge(edge, $event)">
                  <!-- Main edge path -->
                  <path
                    [attr.d]="getEdgePath(edge)"
                    class="flow-edge"
                    [class.selected]="selectedEdgeId() === edge.id"
                    [class.invalid-edge]="isEdgeInvalid(edge)" />
                  <!-- Animated flow dot -->
                  @if (!isEdgeInvalid(edge)) {
                    <circle r="3" fill="#6366f1" opacity="0.8" class="flow-dot">
                      <animateMotion dur="2s" repeatCount="indefinite" [attr.path]="getEdgePath(edge)" />
                    </circle>
                  }
                  <!-- Edge label -->
                  @if (edge.sourceHandle && edge.sourceHandle !== 'default') {
                    <text
                      [attr.x]="getEdgeMidpoint(edge).x"
                      [attr.y]="getEdgeMidpoint(edge).y - 8"
                      fill="#64748b" font-size="9" font-weight="700" text-anchor="middle"
                      font-family="'JetBrains Mono', monospace"
                      class="edge-label-text">{{ edge.sourceHandle.toUpperCase() }}</text>
                  }
                  @if (selectedEdgeId() === edge.id) {
                    <g (click)="deleteSelectedEdge(edge, $event)" class="edge-delete-btn">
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
                  [class.node-selected]="flowService.selectedNodeIds().has(node.id)"
                  [attr.transform]="'translate(' + node.position.x + ',' + node.position.y + ')'"
                  (mousedown)="onNodeMouseDown($event, node)"
                  (dblclick)="onNodeDoubleClick($event, node)"
                  (mouseenter)="hoveredNodeId.set(node.id)"
                  (mouseleave)="hoveredNodeId.set(null)"
                  [class.node-search-match]="isNodeSearchMatch(node.id)"
                  [class.node-search-dim]="isNodeSearchDimmed(node.id)"
                  [class.node-has-error]="hasNodeError(node.id)"
                  [class.node-has-warning]="hasNodeWarning(node.id)">

                  <!-- Glow effect for selected -->
                  @if (flowService.selectedNodeId() === node.id) {
                    <rect width="180" height="60" rx="12" fill="none" [attr.stroke]="getNodeColor(node.type)" stroke-width="2" opacity="0.4" class="node-glow" />
                  }

                  <!-- Node Box -->
                  <rect
                    width="180"
                    height="60"
                    rx="12"
                    [attr.fill]="flowService.selectedNodeId() === node.id ? '#1a1a2e' : '#12121f'"
                    [attr.stroke]="getNodeColor(node.type)"
                    [attr.stroke-opacity]="flowService.selectedNodeId() === node.id ? 0.9 : 0.3"
                    stroke-width="1.5"
                    class="node-rect" />

                  <!-- Gradient Accent Bar -->
                  <defs>
                    <linearGradient [attr.id]="'grad-' + node.id" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" [attr.stop-color]="getNodeColor(node.type)" stop-opacity="1" />
                      <stop offset="100%" [attr.stop-color]="getNodeColor(node.type)" stop-opacity="0.3" />
                    </linearGradient>
                  </defs>
                  <rect x="0" y="0" width="180" height="4" rx="12" [attr.fill]="'url(#grad-' + node.id + ')'" />

                  <!-- Icon & Label -->
                  <text x="14" y="32" [attr.fill]="getNodeColor(node.type)" font-size="16">
                    {{ getNodeIcon(node.type) }}
                  </text>
                  <text x="38" y="30" fill="#e2e8f0" font-size="12" font-weight="600" font-family="Outfit">
                    {{ getNodeLabel(node.type) }}
                  </text>
                  <text x="38" y="46" fill="#64748b" font-size="10" font-family="Outfit">
                    {{ getNodeSubtitle(node) }}
                  </text>

                  <!-- Input Handle (left) -->
                  @if (node.type !== 'startNode') {
                    <circle
                      cx="0" cy="30" r="5"
                      class="flow-handle"
                      fill="#6366f1"
                      stroke="#080810" stroke-width="2"
                      (mousedown)="onHandleMouseDown($event, node, 'target')" />
                  }

                  <!-- Output Handle (right) -->
                  @if (node.type !== 'endNode') {
                    @if (node.type === 'conditionNode') {
                      <g (mousedown)="onHandleMouseDown($event, node, 'source', 'true')">
                        <circle cx="180" cy="20" r="5" class="flow-handle" fill="#10b981" stroke="#080810" stroke-width="2" />
                        <text x="170" y="23" fill="#10b981" font-size="8" font-weight="bold" text-anchor="end">TRUE</text>
                      </g>
                      <g (mousedown)="onHandleMouseDown($event, node, 'source', 'false')">
                        <circle cx="180" cy="40" r="5" class="flow-handle" fill="#ef4444" stroke="#080810" stroke-width="2" />
                        <text x="170" y="43" fill="#ef4444" font-size="8" font-weight="bold" text-anchor="end">FALSE</text>
                      </g>
                    } @else if (node.type === 'sentimentNode') {
                      <g (mousedown)="onHandleMouseDown($event, node, 'source', 'positive')">
                        <circle cx="180" cy="15" r="5" class="flow-handle" fill="#10b981" stroke="#080810" stroke-width="2" />
                      </g>
                      <g (mousedown)="onHandleMouseDown($event, node, 'source', 'neutral')">
                        <circle cx="180" cy="30" r="5" class="flow-handle" fill="#64748b" stroke="#080810" stroke-width="2" />
                      </g>
                      <g (mousedown)="onHandleMouseDown($event, node, 'source', 'negative')">
                        <circle cx="180" cy="45" r="5" class="flow-handle" fill="#ef4444" stroke="#080810" stroke-width="2" />
                      </g>
                    } @else {
                      <circle
                        cx="180" cy="30" r="5"
                        class="flow-handle"
                        fill="#6366f1"
                        stroke="#080810" stroke-width="2"
                        (mousedown)="onHandleMouseDown($event, node, 'source')" />
                    }
                  }

                  <!-- Validation Error Indicator -->
                  @if (hasNodeError(node.id)) {
                    <circle cx="180" cy="0" r="8" fill="#ef4444" stroke="#080810" stroke-width="2" />
                    <text x="178" y="4" fill="white" font-size="10" font-weight="bold" pointer-events="none">!</text>
                  } @else if (hasNodeWarning(node.id)) {
                    <circle cx="180" cy="0" r="8" fill="#f59e0b" stroke="#080810" stroke-width="2" />
                    <text x="178" y="4" fill="white" font-size="10" font-weight="bold" pointer-events="none">!</text>
                  }

                  <!-- Node Comment Bubble -->
                  @if (node.data['comment'] && showComments()) {
                    <foreignObject x="0" y="-35" width="180" height="30">
                      <div class="node-comment" (click)="editComment(node, $event)">
                        {{ node.data['comment'] }}
                      </div>
                    </foreignObject>
                  }

                  <!-- Hover Tooltip -->
                  @if (hoveredNodeId() === node.id && flowService.selectedNodeId() !== node.id) {
                    <g class="node-tooltip">
                      <rect x="0" y="66" width="180" height="22" rx="6" fill="#1a1a2e" stroke="#2a2a45" stroke-width="1" />
                      <text x="90" y="81" fill="#94a3b8" font-size="9" text-anchor="middle" font-family="'JetBrains Mono', monospace">
                        {{ getNodeTooltip(node) }}
                      </text>
                    </g>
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
              <span class="zoom-sep"></span>
              <button (click)="snapToGrid.set(!snapToGrid())" [class.active-toggle]="snapToGrid()" title="Snap to Grid">⊞</button>
            </div>

            <!-- Box selection rectangle -->
            @if (boxSelecting()) {
              <div class="box-select-rect" [style.left.px]="boxRect().x" [style.top.px]="boxRect().y" [style.width.px]="boxRect().w" [style.height.px]="boxRect().h"></div>
            }

            <!-- Mini-map with viewport indicator -->
            <div class="mini-map">
              <svg [attr.viewBox]="miniMapViewBox()" preserveAspectRatio="xMidYMid meet">
                @for (node of flowService.nodes(); track node.id) {
                  <rect [attr.x]="node.position.x" [attr.y]="node.position.y" width="180" height="60" rx="4" [attr.fill]="getNodeColor(node.type)" opacity="0.6" />
                }
                @for (edge of flowService.edges(); track edge.id) {
                  <path [attr.d]="getEdgePath(edge)" stroke="#6366f1" stroke-width="3" fill="none" opacity="0.3" />
                }
                <!-- Viewport rectangle -->
                <rect
                  [attr.x]="-panX() / zoom()"
                  [attr.y]="-panY() / zoom()"
                  [attr.width]="1200 / zoom()"
                  [attr.height]="700 / zoom()"
                  fill="rgba(99,102,241,0.06)" stroke="#6366f1" stroke-width="4" rx="4" />
              </svg>
            </div>

            <!-- Context Menu -->
            @if (contextMenu().visible) {
              <div class="context-menu" [style.left.px]="contextMenu().x" [style.top.px]="contextMenu().y">
                @if (contextMenu().nodeId) {
                  <button class="ctx-item" (click)="ctxDuplicate()">⧉ Duplicate</button>
                  <button class="ctx-item" (click)="ctxCopy()">📋 Copy</button>
                  <div class="ctx-sep"></div>
                  <button class="ctx-item danger" (click)="ctxDelete()">✕ Delete</button>
                } @else {
                  <button class="ctx-item" (click)="ctxPaste()">📋 Paste</button>
                  <button class="ctx-item" (click)="ctxSelectAll()">⊞ Select All</button>
                  <div class="ctx-sep"></div>
                  <button class="ctx-item" (click)="ctxFitView()">⊡ Fit View</button>
                  <button class="ctx-item" (click)="ctxToggleGrid()">{{ snapToGrid() ? '⊟ Grid Off' : '⊞ Grid On' }}</button>
                }
              </div>
            }

            <!-- Toast Notifications -->
            <div class="toast-container">
              @for (toast of toasts(); track toast.id) {
                <div class="toast" [class]="'toast-' + toast.type">
                  <span class="toast-icon">{{ toast.icon }}</span>
                  <span class="toast-msg">{{ toast.message }}</span>
                </div>
              }
            </div>

            <!-- Validation Panel -->
            @if (validationResults().length > 0) {
              <div class="validation-panel">
                <div class="val-header">
                  <span>⚠ Validation ({{ validationResults().length }})</span>
                  <button (click)="validationResults.set([])">×</button>
                </div>
                @for (issue of validationResults(); track $index) {
                  <div class="val-item" [class.val-error]="issue.type === 'error'" (click)="issue.nodeId && flowService.setSelectedNodeId(issue.nodeId)">
                    {{ issue.type === 'error' ? '❌' : '⚠️' }} {{ issue.message }}
                  </div>
                }
              </div>
            }

            <!-- Version History Panel -->
            @if (showVersions()) {
              <div class="version-panel">
                <div class="val-header">
                  <span>🏷 Version History</span>
                  <button (click)="showVersions.set(false)">×</button>
                </div>
                @for (ver of flowService.getVersions(); track ver.timestamp) {
                  <div class="ver-item" (click)="flowService.restoreVersion(ver); showVersions.set(false)">
                    <span class="ver-label">{{ ver.label }}</span>
                    <span class="ver-time">{{ ver.timestamp | date:'short' }}</span>
                  </div>
                }
                @if (flowService.getVersions().length === 0) {
                  <div class="ver-empty">No versions saved yet</div>
                }
              </div>
            }
          </div>

          <!-- Properties Panel -->
          <div class="properties" [class.open]="showPropertiesPanel() && !!selectedNode()">
            <div class="prop-header">
              <span class="prop-title">Node Configuration</span>
              <button class="prop-close" (click)="showPropertiesPanel.set(false)">×</button>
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

                  <!-- AI Triage -->
                  @if (node.type === 'aiTriageNode') {
                    <div class="hint-box">Automatically classifies user requests by urgency and category using AI.</div>
                    <div class="field">
                      <label>Node Label</label>
                      <input type="text" [ngModel]="node.data['label']" (ngModelChange)="updateNodeData('label', $event)" placeholder="AI Assessment" />
                    </div>
                  }

                  <!-- Smart Router -->
                  @if (node.type === 'smartRouterNode') {
                    <div class="hint-box">Routes requests to the best department based on triage results.</div>
                    <div class="field">
                      <label>Node Label</label>
                      <input type="text" [ngModel]="node.data['label']" (ngModelChange)="updateNodeData('label', $event)" placeholder="Smart Route" />
                    </div>
                  }

                  <!-- Booking -->
                  @if (node.type === 'bookingNode') {
                    <div class="hint-box">Shows available time slots and lets users pick one.</div>
                    <div class="field">
                      <label>Node Label</label>
                      <input type="text" [ngModel]="node.data['label']" (ngModelChange)="updateNodeData('label', $event)" placeholder="Book Appointment" />
                    </div>
                  }

                  <!-- Database Record -->
                  @if (node.type === 'databaseRecordNode') {
                    <div class="hint-box">Fetches or saves a record from the database.</div>
                    <div class="field">
                      <label>Node Label</label>
                      <input type="text" [ngModel]="node.data['label']" (ngModelChange)="updateNodeData('label', $event)" placeholder="Fetch User Data" />
                    </div>
                  }

                  <!-- Sentiment Node -->
                  @if (node.type === 'sentimentNode') {
                    <div class="hint-box">Analyzes user message sentiment. Routes by positive, negative, or neutral.</div>
                    <div class="field">
                      <label>Node Label</label>
                      <input type="text" [ngModel]="node.data['label']" (ngModelChange)="updateNodeData('label', $event)" placeholder="Mood Check" />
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

        <!-- Keyboard Shortcuts Modal -->
        @if (showShortcuts()) {
          <div class="modal-overlay" (click)="showShortcuts.set(false)">
            <div class="modal-card" (click)="$event.stopPropagation()">
              <div class="modal-header">
                <span>⌨ Keyboard Shortcuts</span>
                <button (click)="showShortcuts.set(false)">×</button>
              </div>
              <div class="modal-body">
                <div class="shortcut-row"><kbd>Ctrl+S</kbd><span>Save flow</span></div>
                <div class="shortcut-row"><kbd>Ctrl+Shift+S</kbd><span>Publish flow</span></div>
                <div class="shortcut-row"><kbd>Ctrl+K</kbd><span>Command palette</span></div>
                <div class="shortcut-row"><kbd>Ctrl+F</kbd><span>Find node</span></div>
                <div class="shortcut-row"><kbd>Ctrl+D</kbd><span>Duplicate node</span></div>
                <div class="shortcut-row"><kbd>Ctrl+A</kbd><span>Select all nodes</span></div>
                <div class="shortcut-row"><kbd>Ctrl+Z / Y</kbd><span>Undo / Redo</span></div>
                <div class="shortcut-row"><kbd>Ctrl+C / V</kbd><span>Copy / Paste</span></div>
                <div class="shortcut-row"><kbd>Escape</kbd><span>Deselect / Close panels</span></div>
                <div class="shortcut-row"><kbd>Delete</kbd><span>Delete selected</span></div>
                <div class="shortcut-row"><kbd>Shift+Click</kbd><span>Multi-select nodes</span></div>
                <div class="shortcut-row"><kbd>?</kbd><span>Show this help</span></div>
              </div>
            </div>
          </div>
        }

        <!-- Command Palette -->
        @if (showCommandPalette()) {
          <div class="modal-overlay cmd-overlay" (click)="showCommandPalette.set(false)">
            <div class="cmd-palette" (click)="$event.stopPropagation()">
              <div class="cmd-input-wrap">
                <span class="cmd-icon">⌘</span>
                <input
                  class="cmd-input"
                  placeholder="Type a command..."
                  [(ngModel)]="cmdSearch"
                  (keydown.escape)="showCommandPalette.set(false)"
                  autofocus />
              </div>
              <div class="cmd-list">
                @for (cmd of getFilteredCommands(); track cmd.label) {
                  <button class="cmd-item" (click)="runCommand(cmd.action)">
                    <span class="cmd-item-icon">{{ cmd.icon }}</span>
                    <span class="cmd-item-label">{{ cmd.label }}</span>
                    <kbd class="cmd-item-kbd">{{ cmd.shortcut }}</kbd>
                  </button>
                }
              </div>
            </div>
          </div>
        }

        <!-- Node Search -->
        @if (showNodeSearch()) {
          <div class="node-search-bar">
            <span class="search-icon">🔍</span>
            <input
              class="search-input"
              placeholder="Search nodes by name, type, or content..."
              [(ngModel)]="nodeSearchQuery"
              (keydown.escape)="showNodeSearch.set(false)"
              (ngModelChange)="onNodeSearchChange($event)"
              autofocus />
            <span class="search-count">{{ getSearchResults().length }} found</span>
            <button class="search-close" (click)="showNodeSearch.set(false)">×</button>
          </div>
        }

        <!-- Context Menu -->
        @if (contextMenu().visible) {
          <div class="ctx-menu" [style.left.px]="contextMenu().x" [style.top.px]="contextMenu().y" (click)="$event.stopPropagation()">
            @if (contextMenu().nodeId) {
              <button class="ctx-item" (click)="editCommentFromCtx()">💬 Add/Edit Comment</button>
              <button class="ctx-item" (click)="duplicateSelectedNode(); contextMenu.set({visible:false, x:0, y:0, nodeId:null})">⧉ Duplicate</button>
              <div class="ctx-sep"></div>
              <button class="ctx-item danger" (click)="deleteSelectedNode(); contextMenu.set({visible:false, x:0, y:0, nodeId:null})">✕ Delete</button>
            } @else {
              <button class="ctx-item" (click)="fitView(); contextMenu.set({visible:false, x:0, y:0, nodeId:null})">⊡ Fit View</button>
              <button class="ctx-item" (click)="saveFlow(); contextMenu.set({visible:false, x:0, y:0, nodeId:null})">💾 Save Flow</button>
            }
          </div>
        }

        <!-- Comment Edit Modal -->
        @if (editingComment()) {
          <div class="modal-overlay" (click)="editingComment.set(null)">
            <div class="modal-card comment-card" (click)="$event.stopPropagation()">
              <div class="modal-header">
                <span>💬 Edit Node Comment</span>
                <button (click)="editingComment.set(null)">×</button>
              </div>
              <div class="modal-body">
                <textarea
                  class="comment-textarea"
                  [(ngModel)]="commentText"
                  placeholder="Annotate this node..."
                  autofocus></textarea>
                <div class="modal-footer">
                  <button class="title-btn" (click)="editingComment.set(null)">Cancel</button>
                  <button class="title-btn publish" (click)="saveComment()">Save Comment</button>
                </div>
              </div>
            </div>
          </div>
        }
      </div>
    }
  `,
  styleUrl: './editor.component.css',
})
export class EditorComponent implements OnInit, AfterViewChecked, OnDestroy {
  flowService = inject(FlowService);
  ui = inject(UiService);
  private api = inject(ApiService);

  @ViewChild(ChatSandboxComponent) chatSandbox?: ChatSandboxComponent;
  paletteOpen = signal(true);
  sandboxOpen = signal(true);
  nodeSearch = '';
  saving = signal(false);

  /* ─── Wizard Mode (enhanced with real-world templates) ─── */
  wizardOpen = signal(false);
  wizardPreset = signal<'ecommerce' | 'banking' | 'support' | 'healthcare' | 'education'>('ecommerce');
  wizardBotName = signal('Customer Bot');
  wizardGreeting = signal("Hello! How can I assist you today?");
  wizardUseRag = signal(false);
  wizardKbUrl = signal('');
  wizardKbFiles = signal<{ name: string; file: File }[]>([]);
  
  onWizardUseRagChange(event: Event) {
    const input = event.target as HTMLInputElement;
    this.wizardUseRag.set(input.checked);
  }

  onKbFilesSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files) {
      const newFiles = Array.from(input.files).map(file => ({ name: file.name, file }));
      this.wizardKbFiles.update(existing => [...existing, ...newFiles]);
    }
  }

  removeKbFile(fileName: string) {
    this.wizardKbFiles.update(files => files.filter(f => f.name !== fileName));
  }

  /* Canvas state */
  zoom = signal(1);
  panX = signal(0);
  panY = signal(0);
  Math = Math;

  /* Phase 1 signals */
  showShortcuts = signal(false);
  showVersions = signal(false);
  snapToGrid = signal(false);
  validationResults = signal<Array<{ type: 'error' | 'warning'; message: string; nodeId?: string }>>([]);
  showValidation = signal(false);
  boxSelecting = signal(false);
  private boxStart = { x: 0, y: 0 };
  boxRect = signal({ x: 0, y: 0, w: 0, h: 0 });

  /* Phase 2 signals */
  hoveredNodeId = signal<string | null>(null);
  toasts = signal<Toast[]>([]);
  autoSaveCountdown = signal(0);
  contextMenu = signal<{ visible: boolean; x: number; y: number; nodeId: string | null }>({ visible: false, x: 0, y: 0, nodeId: null });
  private autoSaveTimer: any = null;
  private countdownTimer: any = null;
  private toastId = 0;

  /* Phase 3 signals */
  showCommandPalette = signal(false);
  showNodeSearch = signal(false);
  cmdSearch = '';
  nodeSearchQuery = '';
  showComments = signal(true);
  editingComment = signal<string | null>(null);
  commentText = '';
  showPropertiesPanel = signal(false);

  /* Auto-save effect */
  private autoSaveEffect = effect(() => {
    const dirty = this.flowService.isDirty();
    if (dirty) {
      this.scheduleAutoSave();
    }
  });

  /* Validation effect */
  private validationEffect = effect(() => {
    // Run validation whenever nodes or edges change
    this.flowService.nodes();
    this.flowService.edges();
    const results = this.flowService.validate();
    this.validationResults.set(results);
  });


  ngOnInit(): void {
    // Initial view fitting
    setTimeout(() => this.fitView(), 100);

    // If this is a brand-new flow (no nodes/edges), start in wizard mode.
    // This keeps the builder simple for non-technical users.
    const isEmptyFlow = this.flowService.nodes().length === 0 && this.flowService.edges().length === 0;
    this.wizardOpen.set(isEmptyFlow);
    this.paletteOpen.set(!isEmptyFlow);

    // Auto-save on editor open to ensure backend is in sync
    const flow = this.flowService.currentFlow();
    if (flow?.id) {
      this.api.updateFlow(flow.id, {
        name: flow.name,
        flow_data: { nodes: this.flowService.nodes(), edges: this.flowService.edges() },
      }).subscribe({
        next: () => this.flowService.isDirty.set(false),
        error: () => { /* silent fail — user can manually save */ },
      });
    }
  }


  ngAfterViewChecked(): void {
    // Required by interface
  }

  ngOnDestroy(): void {
    clearTimeout(this.autoSaveTimer);
    clearInterval(this.countdownTimer);
  }

  private scheduleAutoSave(): void {
    clearTimeout(this.autoSaveTimer);
    clearInterval(this.countdownTimer);
    this.autoSaveCountdown.set(120);
    this.countdownTimer = setInterval(() => {
      this.autoSaveCountdown.update(v => Math.max(0, v - 1));
    }, 1000);
    this.autoSaveTimer = setTimeout(() => {
      clearInterval(this.countdownTimer);
      this.autoSaveCountdown.set(0);
      if (this.flowService.isDirty()) {
        this.saveFlow();
        this.showToast('Flow auto-saved', 'success', '✓');
      }
    }, 120000);
  }

  showToast(message: string, type: Toast['type'] = 'info', icon = 'ℹ'): void {
    const id = ++this.toastId;
    this.toasts.update(t => [...t, { id, message, type, icon }]);
    setTimeout(() => {
      this.toasts.update(t => t.filter(x => x.id !== id));
    }, 3000);
  }

  quickTest(): void {
    this.sandboxOpen.set(true);
    // Use timeout to ensure sandbox is rendered and @ViewChild is populated
    setTimeout(() => {
      if (this.chatSandbox) {
        this.chatSandbox.resetChat();
        this.showToast('Test session reset', 'info', '⚡');
      }
    }, 50);
  }

  generateWizardFlow(): void {
    const t = Date.now().toString(36);
    const preset = this.wizardPreset();
    const greeting = this.wizardGreeting() || 'How can I help you?';
    let nodes: FlowNode[] = [];
    let edges: FlowEdge[] = [];

    // Helper to create unique IDs
    const getId = (prefix: string) => `${prefix}-${t}`;

    // Load flows based on selected preset
    if (preset === 'ecommerce') {
      nodes = this.createEcommerceFlow(t, greeting);
    } else if (preset === 'banking') {
      nodes = this.createBankingFlow(t, greeting);
    } else if (preset === 'support') {
      nodes = this.createSupportFlow(t, greeting);
    } else if (preset === 'healthcare') {
      nodes = this.createHealthcareFlow(t, greeting);
    } else if (preset === 'education') {
      nodes = this.createEducationFlow(t, greeting);
    }

    // Create edges automatically from node sequence
    for (let i = 0; i < nodes.length - 1; i++) {
      edges.push({
        id: `e-${t}-${i}`,
        source: nodes[i].id,
        target: nodes[i + 1].id,
      });
    }

    this.flowService.setNodes(nodes);
    this.flowService.setEdges(edges);
    this.flowService.setSelectedNodeId(nodes[0]?.id || '');

    this.chatSandbox?.resetChat();
    this.wizardOpen.set(false);
    this.paletteOpen.set(true);

    this.showToast(`${this.wizardBotName()} created successfully`, 'success', '✓');
  }

  private createEcommerceFlow(t: string, greeting: string): FlowNode[] {
    const useRag = this.wizardUseRag();
    return [
      { id: `start-${t}`, type: 'startNode', position: { x: 100, y: 200 }, data: {} },
      { id: `greet-${t}`, type: 'messageNode', position: { x: 300, y: 200 }, data: { message: greeting } },
      { id: `menu-${t}`, type: 'quickRepliesNode', position: { x: 500, y: 200 }, data: { message: 'What can I help you with?', buttons: ['Track Order', 'Return/Refund', 'Payment Issue', 'Product Info'] } },
      { id: `track-${t}`, type: 'userInputNode', position: { x: 700, y: 80 }, data: { placeholder: 'Enter your order ID', variable: 'order_id' } },
      { id: `return-${t}`, type: 'userInputNode', position: { x: 700, y: 200 }, data: { placeholder: 'Enter order ID for return', variable: 'return_order_id' } },
      { id: `payment-${t}`, type: 'userInputNode', position: { x: 700, y: 320 }, data: { placeholder: 'Describe your payment issue', variable: 'payment_issue' } },
      { id: `product-${t}`, type: 'userInputNode', position: { x: 700, y: 440 }, data: { placeholder: 'What product are you looking for?', variable: 'product_search' } },
      { id: `ai-${t}`, type: 'aiAgentNode', position: { x: 900, y: 200 }, data: { systemPrompt: 'You are an e-commerce support specialist. Help customers with order tracking, returns, refunds, and product inquiries. Be helpful and resolve issues quickly.', outputVariable: 'ai_response', useRag } },
      { id: `end-${t}`, type: 'endNode', position: { x: 1100, y: 200 }, data: { message: 'Thank you for shopping with us!' } },
    ];
  }

  private createBankingFlow(t: string, greeting: string): FlowNode[] {
    const useRag = this.wizardUseRag();
    return [
      { id: `start-${t}`, type: 'startNode', position: { x: 100, y: 200 }, data: {} },
      { id: `greet-${t}`, type: 'messageNode', position: { x: 300, y: 200 }, data: { message: greeting } },
      { id: `menu-${t}`, type: 'quickRepliesNode', position: { x: 500, y: 200 }, data: { message: 'Select a service:', buttons: ['Account Inquiry', 'Fund Transfer', 'Loan Application', 'Card Services'] } },
      { id: `input-${t}`, type: 'userInputNode', position: { x: 700, y: 200 }, data: { placeholder: 'Tell me your requirement', variable: 'customer_request' } },
      { id: `verify-${t}`, type: 'conditionNode', position: { x: 900, y: 200 }, data: { variable: 'customer_request', operator: 'contains', value: 'transfer' } },
      { id: `ai-${t}`, type: 'aiAgentNode', position: { x: 1100, y: 200 }, data: { systemPrompt: 'You are a banking assistant. Help with account inquiries, fund transfers (NEFT/RTGS), loan applications, card services, and complaint registration. Ensure security and compliance. Ask for necessary verification.', outputVariable: 'response', useRag } },
      { id: `confirm-${t}`, type: 'messageNode', position: { x: 1300, y: 200 }, data: { message: 'Is there anything else I can help with?' } },
      { id: `end-${t}`, type: 'endNode', position: { x: 1500, y: 200 }, data: { message: 'Thank you for banking with us!' } },
    ];
  }

  private createSupportFlow(t: string, greeting: string): FlowNode[] {
    const useRag = this.wizardUseRag();
    return [
      { id: `start-${t}`, type: 'startNode', position: { x: 100, y: 200 }, data: {} },
      { id: `greet-${t}`, type: 'messageNode', position: { x: 300, y: 200 }, data: { message: greeting } },
      { id: `category-${t}`, type: 'quickRepliesNode', position: { x: 500, y: 200 }, data: { message: 'Select issue category:', buttons: ['Technical', 'Billing', 'Account', 'General'] } },
      { id: `describe-${t}`, type: 'userInputNode', position: { x: 700, y: 200 }, data: { placeholder: 'Describe your issue', variable: 'issue_description' } },
      { id: `triage-${t}`, type: 'aiTriageNode', position: { x: 900, y: 200 }, data: { label: 'Triage & Classify' } },
      { id: `ai-${t}`, type: 'aiAgentNode', position: { x: 1100, y: 200 }, data: { systemPrompt: 'You are a support ticket handler. Classify issues, provide solutions from knowledge base, and create tickets for escalation. Be empathetic and solution-focused.', outputVariable: 'support_response', useRag } },
      { id: `feedback-${t}`, type: 'messageNode', position: { x: 1300, y: 200 }, data: { message: 'Thank you for contacting support. We will get back to you shortly!' } },
      { id: `end-${t}`, type: 'endNode', position: { x: 1500, y: 200 }, data: { message: '' } },
    ];
  }

  private createHealthcareFlow(t: string, greeting: string): FlowNode[] {
    const useRag = this.wizardUseRag();
    return [
      { id: `start-${t}`, type: 'startNode', position: { x: 100, y: 200 }, data: {} },
      { id: `greet-${t}`, type: 'messageNode', position: { x: 300, y: 200 }, data: { message: greeting } },
      { id: `choice-${t}`, type: 'quickRepliesNode', position: { x: 500, y: 200 }, data: { message: 'What do you need?', buttons: ['Symptoms', 'Find Doctor', 'Book Appointment', 'Check Results'] } },
      { id: `symptoms-${t}`, type: 'userInputNode', position: { x: 700, y: 100 }, data: { placeholder: 'Describe your symptoms', variable: 'symptoms' } },
      { id: `doctor-${t}`, type: 'userInputNode', position: { x: 700, y: 220 }, data: { placeholder: 'Specialization needed', variable: 'doctor_specialty' } },
      { id: `name-${t}`, type: 'userInputNode', position: { x: 700, y: 340 }, data: { placeholder: 'Your name', variable: 'patient_name' } },
      { id: `search-${t}`, type: 'aiAgentNode', position: { x: 900, y: 200 }, data: { systemPrompt: 'You are a healthcare assistant. Help with symptom screening (preliminary only), doctor recommendations based on specialization, appointment scheduling, and medical records. Ensure patient privacy.', outputVariable: 'healthcare_response', useRag } },
      { id: `book-${t}`, type: 'bookingNode', position: { x: 1100, y: 200 }, data: { label: 'Schedule Appointment' } },
      { id: `confirm-${t}`, type: 'messageNode', position: { x: 1300, y: 200 }, data: { message: 'Your appointment has been confirmed. You will receive a reminder 24 hours before.' } },
      { id: `end-${t}`, type: 'endNode', position: { x: 1500, y: 200 }, data: { message: '' } },
    ];
  }

  private createEducationFlow(t: string, greeting: string): FlowNode[] {
    const useRag = this.wizardUseRag();
    return [
      { id: `start-${t}`, type: 'startNode', position: { x: 100, y: 200 }, data: {} },
      { id: `greet-${t}`, type: 'messageNode', position: { x: 300, y: 200 }, data: { message: greeting } },
      { id: `goal-${t}`, type: 'userInputNode', position: { x: 500, y: 200 }, data: { placeholder: 'What do you want to learn?', variable: 'learning_goal' } },
      { id: `level-${t}`, type: 'quickRepliesNode', position: { x: 700, y: 200 }, data: { message: 'Your current level?', buttons: ['Beginner', 'Intermediate', 'Advanced'] } },
      { id: `duration-${t}`, type: 'userInputNode', position: { x: 900, y: 200 }, data: { placeholder: 'How much time can you dedicate? (hours/week)', variable: 'available_hours' } },
      { id: `ai-recommend-${t}`, type: 'aiAgentNode', position: { x: 1100, y: 200 }, data: { systemPrompt: 'You are an education advisor. Recommend courses, learning paths, and resources based on learning goals, experience level, and time availability. Create structured 4-week learning plans. Reference your knowledge base for available courses.', outputVariable: 'course_recommendation', useRag } },
      { id: `enroll-${t}`, type: 'messageNode', position: { x: 1300, y: 200 }, data: { message: 'Click the link below to enroll in the recommended course' } },
      { id: `end-${t}`, type: 'endNode', position: { x: 1500, y: 200 }, data: { message: 'Good luck with your learning journey!' } },
    ];
  }

  miniMapViewBox = computed(() => {
    const nodes = this.flowService.nodes();
    if (nodes.length === 0) return '0 0 800 600';
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const n of nodes) {
      minX = Math.min(minX, n.position.x);
      minY = Math.min(minY, n.position.y);
      maxX = Math.max(maxX, n.position.x + 180);
      maxY = Math.max(maxY, n.position.y + 60);
    }
    const pad = 40;
    return `${minX - pad} ${minY - pad} ${maxX - minX + pad * 2} ${maxY - minY + pad * 2}`;
  });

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
  connectingHandle = signal<string>('default');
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
  getNodeTooltip(node: FlowNode): string {
    const d = node.data;
    if (node.type === 'messageNode' && d['message']) return d['message'].slice(0, 30) + (d['message'].length > 30 ? '…' : '');
    if (node.type === 'conditionNode') return `if ${d['variable'] || '?'} ${d['operator'] || '='} ${d['value'] || '?'}`;
    if (node.type === 'userInputNode') return `→ $${d['variable'] || 'input'}`;
    if (node.type === 'aiAgentNode') return `LLM → $${d['outputVariable'] || 'ai_response'}`;
    if (node.type === 'apiWebhookNode') return `${d['method'] || 'GET'} ${(d['url'] || '/api').slice(0, 20)}`;
    return `${this.getNodeLabel(node.type)} node`;
  }
  getNodeSubtitle(node: FlowNode): string {
    const d = node.data;
    if (node.type === 'conditionNode') {
      const v = d['variable'] || '?';
      const op = d['operator'] || 'equals';
      const val = d['value'] || '?';
      return `${v} ${op} ${val}`;
    }
    if (node.type === 'userInputNode' && d['variable']) return `→ ${d['variable']}`;
    if (node.type === 'messageNode' && d['message']) return d['message'].slice(0, 25) + (d['message'].length > 25 ? '…' : '');
    if (d['label']) return d['label'];
    return node.type;
  }

  getEdgePath(edge: FlowEdge): string {
    const sourceNode = this.flowService.nodes().find(n => n.id === edge.source);
    const targetNode = this.flowService.nodes().find(n => n.id === edge.target);
    if (!sourceNode || !targetNode) return '';

    let sy = sourceNode.position.y + 30;
    if (sourceNode.type === 'conditionNode') {
      sy = sourceNode.position.y + (edge.sourceHandle === 'true' ? 20 : 40);
    }
    const sx = sourceNode.position.x + 180;
    const tx = targetNode.position.x;
    const ty = targetNode.position.y + 30;
    const dx = Math.abs(tx - sx) * 0.5;
    return `M ${sx} ${sy} C ${sx + dx} ${sy}, ${tx - dx} ${ty}, ${tx} ${ty}`;
  }

  getEdgeMidpoint(edge: FlowEdge): { x: number; y: number } {
    const sourceNode = this.flowService.nodes().find(n => n.id === edge.source);
    const targetNode = this.flowService.nodes().find(n => n.id === edge.target);
    if (!sourceNode || !targetNode) return { x: 0, y: 0 };

    let sy = sourceNode.position.y + 30;
    if (sourceNode.type === 'conditionNode') {
      sy = sourceNode.position.y + (edge.sourceHandle === 'true' ? 20 : 40);
    }
    const sx = sourceNode.position.x + 180;
    const tx = targetNode.position.x;
    const ty = targetNode.position.y + 30;

    return { x: (sx + tx) / 2, y: (sy + ty) / 2 };
  }

  isEdgeInvalid(edge: FlowEdge): boolean {
    const nodes = this.flowService.nodes();
    const sourceExists = nodes.some(n => n.id === edge.source);
    const targetExists = nodes.some(n => n.id === edge.target);
    return !sourceExists || !targetExists;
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
    this.showPropertiesPanel.set(false);
    this.contextMenu.set({ visible: false, x: 0, y: 0, nodeId: null });
  }

  /* Context Menu */
  onContextMenu(e: MouseEvent): void {
    e.preventDefault();
    const nodeEl = (e.target as HTMLElement).closest('.node-group');
    const canvasRect = (e.target as HTMLElement).closest('.canvas-area')?.getBoundingClientRect();
    if (!canvasRect) return;
    const x = e.clientX - canvasRect.left;
    const y = e.clientY - canvasRect.top;
    if (nodeEl) {
      // Find the specific node ID from the element
      const nodes = this.flowService.nodes();
      const node = nodes.find(n => {
        const nx = n.position.x;
        const ny = n.position.y;
        // transform coordinates to canvas space
        const cx = (x - this.panX()) / this.zoom();
        const cy = (y - this.panY()) / this.zoom();
        return cx >= nx && cx <= nx + 180 && cy >= ny && cy <= ny + 60;
      });
      const nodeId = node?.id || this.flowService.selectedNodeId();
      this.contextMenu.set({ visible: true, x, y, nodeId });
    } else {
      this.contextMenu.set({ visible: true, x, y, nodeId: null });
    }
  }

  editCommentFromCtx(): void {
    const nodeId = this.contextMenu().nodeId;
    if (nodeId) {
      const node = this.flowService.nodes().find(n => n.id === nodeId);
      if (node) {
        this.editingComment.set(nodeId);
        this.commentText = node.data['comment'] || '';
      }
    }
    this.contextMenu.set({ visible: false, x: 0, y: 0, nodeId: null });
  }

  constructor() {
    // Listen for fullscreen changes to update UI state
    document.addEventListener('fullscreenchange', () => {
      this.ui.fullscreen.set(!!document.fullscreenElement);
    });
    document.addEventListener('webkitfullscreenchange', () => {
      this.ui.fullscreen.set(!!(document as any).webkitFullscreenElement);
    });
  }

  ctxDuplicate(): void {
    this.duplicateSelectedNode();
    this.contextMenu.set({ visible: false, x: 0, y: 0, nodeId: null });
  }
  ctxCopy(): void {
    this.flowService.copySelected();
    this.showToast('Node copied', 'info', '📋');
    this.contextMenu.set({ visible: false, x: 0, y: 0, nodeId: null });
  }
  ctxDelete(): void {
    this.deleteSelectedNode();
    this.showToast('Node deleted', 'warning', '🗑');
    this.contextMenu.set({ visible: false, x: 0, y: 0, nodeId: null });
  }
  ctxPaste(): void {
    this.flowService.pasteClipboard();
    this.showToast('Nodes pasted', 'info', '📋');
    this.contextMenu.set({ visible: false, x: 0, y: 0, nodeId: null });
  }
  ctxSelectAll(): void {
    this.flowService.nodes().forEach(n => this.flowService.toggleNodeSelection(n.id, true));
    this.contextMenu.set({ visible: false, x: 0, y: 0, nodeId: null });
  }
  ctxFitView(): void {
    this.fitView();
    this.contextMenu.set({ visible: false, x: 0, y: 0, nodeId: null });
  }
  ctxToggleGrid(): void {
    this.snapToGrid.set(!this.snapToGrid());
    this.contextMenu.set({ visible: false, x: 0, y: 0, nodeId: null });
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
          sourceHandle: this.connectingType() === 'source' ? this.connectingHandle() : 'default'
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

  onNodeDoubleClick(e: MouseEvent, node: FlowNode): void {
    e.stopPropagation();
    this.flowService.setSelectedNodeId(node.id);
    this.showPropertiesPanel.set(true);
  }

  onHandleMouseDown(e: MouseEvent, node: FlowNode, handleType: 'source' | 'target', handleId: string = 'default'): void {
    e.stopPropagation();
    this.connectingFrom.set(node);
    this.connectingType.set(handleType);
    this.connectingHandle.set(handleId);

    const x = handleType === 'source' ? node.position.x + 180 : node.position.x;
    let y = node.position.y + 30;
    if (node.type === 'conditionNode' && handleType === 'source') {
      y = node.position.y + (handleId === 'true' ? 20 : 40);
    }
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
    const isInput = target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      target.tagName === 'SELECT' ||
      target.isContentEditable;

    // Ctrl+K: Command Palette (always works)
    if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
      e.preventDefault();
      this.showCommandPalette.update(v => !v);
      this.showNodeSearch.set(false);
      return;
    }

    // Ctrl+F: Node Search (always works)
    if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
      e.preventDefault();
      this.showNodeSearch.update(v => !v);
      this.showCommandPalette.set(false);
      return;
    }

    // Ctrl+Alt+F or F11 (manual toggle): Fullscreen
    if (((e.ctrlKey || e.metaKey) && e.altKey && e.key === 'f') || e.key === 'F11') {
      if (e.key === 'F11') return; // Let browser handle native F11, we listen for change
      e.preventDefault();
      this.ui.toggleFullscreen();
      return;
    }

    if (isInput) return;

    // Ctrl+S: Save
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key === 's') {
      e.preventDefault();
      this.saveFlow();
      return;
    }

    // Ctrl+Shift+S: Publish
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'S') {
      e.preventDefault();
      this.publishFlow();
      return;
    }

    // Ctrl+D: Duplicate selected node
    if ((e.ctrlKey || e.metaKey) && e.key === 'd') {
      e.preventDefault();
      this.duplicateSelectedNode();
      return;
    }

    // Ctrl+A: Select all nodes
    if ((e.ctrlKey || e.metaKey) && e.key === 'a') {
      e.preventDefault();
      this.flowService.nodes().forEach(n => this.flowService.toggleNodeSelection(n.id, true));
      return;
    }

    // Escape: Deselect / close panels
    if (e.key === 'Escape') {
      if (this.showCommandPalette()) { this.showCommandPalette.set(false); return; }
      if (this.showNodeSearch()) { this.showNodeSearch.set(false); return; }
      if (this.showShortcuts()) { this.showShortcuts.set(false); return; }
      if (this.contextMenu().visible) { this.contextMenu.set({ visible: false, x: 0, y: 0, nodeId: null }); return; }
      this.flowService.setSelectedNodeId(null);
      this.flowService.clearSelection();
      this.selectedEdgeId.set(null);
      return;
    }

    // ?: Show shortcuts
    if (e.key === '?') {
      this.showShortcuts.update(v => !v);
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
    const nodes = this.flowService.nodes();
    if (nodes.length === 0) {
      this.panX.set(40);
      this.panY.set(40);
      this.zoom.set(1);
      return;
    }
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const n of nodes) {
      minX = Math.min(minX, n.position.x);
      minY = Math.min(minY, n.position.y);
      maxX = Math.max(maxX, n.position.x + 180);
      maxY = Math.max(maxY, n.position.y + 60);
    }
    const contentW = maxX - minX + 100;
    const contentH = maxY - minY + 100;
    const viewW = 1200;
    const viewH = 700;
    const newZoom = Math.max(0.3, Math.min(1.5, Math.min(viewW / contentW, viewH / contentH)));
    this.zoom.set(newZoom);
    this.panX.set(-minX * newZoom + 50);
    this.panY.set(-minY * newZoom + 50);
  }

  updateFlowName(name: string): void {
    const flow = this.flowService.currentFlow();
    if (flow) this.flowService.currentFlow.set({ ...flow, name });
  }

  saveFlow(): void {
    const flow = this.flowService.currentFlow();
    if (!flow) return;
    this.saving.set(true);
    clearTimeout(this.autoSaveTimer);
    clearInterval(this.countdownTimer);
    this.autoSaveCountdown.set(0);
    this.api.updateFlow(flow.id, {
      name: flow.name,
      flow_data: { nodes: this.flowService.nodes(), edges: this.flowService.edges() },
    }).subscribe({
      next: () => {
        this.flowService.isDirty.set(false);
        this.saving.set(false);
        this.showToast('Flow saved successfully', 'success', '✓');
      },
      error: () => {
        this.saving.set(false);
        this.showToast('Failed to save flow', 'error', '✕');
      },
    });
  }

  publishFlow(): void {
    const flow = this.flowService.currentFlow();
    if (!flow) return;
    this.api.publishFlow(flow.id).subscribe({
      next: (updated: any) => {
        this.flowService.currentFlow.set(updated);
        this.showToast('Flow published!', 'success', '🚀');
      },
      error: () => this.showToast('Publish failed', 'error', '✕'),
    });
  }

  get canvasRef(): { nativeElement: HTMLElement } | null {
    const el = document.querySelector('.canvas-area');
    return el ? { nativeElement: el as HTMLElement } : null;
  }

  validateFlow(): void {
    const results = this.flowService.validate();
    this.validationResults.set(results);
    this.showValidation.set(true);
    if (results.length === 0) {
      this.showToast('Flow is valid!', 'success', '✓');
    } else {
      this.showToast(`${results.length} issue(s) found`, 'warning', '⚠');
    }
  }

  exportFlow(): void {
    const json = this.flowService.exportFlow();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const flow = this.flowService.currentFlow();
    a.download = `${flow?.name || 'flow'}.json`;
    a.click();
    URL.revokeObjectURL(url);
    this.showToast('Flow exported', 'success', '📥');
  }

  importFlow(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const json = reader.result as string;
      const success = this.flowService.importFlow(json);
      if (success) {
        this.showToast('Flow imported successfully', 'success', '📤');
      } else {
        this.showToast('Invalid flow file', 'error', '✕');
      }
    };
    reader.readAsText(file);
    (event.target as HTMLInputElement).value = '';
  }

  saveVersion(): void {
    const label = `v${Date.now().toString(36)}`;
    this.flowService.saveVersion(label);
    this.showToast(`Version "${label}" saved`, 'info', '🏷');
  }

  /* ─── Command Palette ─── */
  private readonly commands = [
    { icon: '💾', label: 'Save Flow', shortcut: 'Ctrl+S', action: 'save' },
    { icon: '🚀', label: 'Publish Flow', shortcut: 'Ctrl+Shift+S', action: 'publish' },
    { icon: '✅', label: 'Validate Flow', shortcut: 'V', action: 'validate' },
    { icon: '📥', label: 'Export JSON', shortcut: '', action: 'export' },
    { icon: '📤', label: 'Import JSON', shortcut: '', action: 'import' },
    { icon: '⧉', label: 'Duplicate Node', shortcut: 'Ctrl+D', action: 'duplicate' },
    { icon: '↩', label: 'Undo', shortcut: 'Ctrl+Z', action: 'undo' },
    { icon: '↪', label: 'Redo', shortcut: 'Ctrl+Y', action: 'redo' },
    { icon: '⛶', label: 'Toggle Fullscreen', shortcut: 'Ctrl+Alt+F', action: 'fullscreen' },
    { icon: '🔍', label: 'Find Node', shortcut: 'Ctrl+F', action: 'find' },
    { icon: '⊞', label: 'Fit View', shortcut: '', action: 'fit' },
    { icon: '☐', label: 'Select All Nodes', shortcut: 'Ctrl+A', action: 'selectAll' },
    { icon: '⌨', label: 'Keyboard Shortcuts', shortcut: '?', action: 'shortcuts' },
    { icon: '🏷', label: 'Save Version', shortcut: '', action: 'version' },
    { icon: '🧪', label: 'Toggle Test Panel', shortcut: '', action: 'test' },
  ];

  getFilteredCommands(): { icon: string; label: string; shortcut: string; action: string }[] {
    const q = this.cmdSearch.toLowerCase().trim();
    if (!q) return this.commands;
    return this.commands.filter(c => c.label.toLowerCase().includes(q));
  }

  runCommand(action: string): void {
    this.showCommandPalette.set(false);
    this.cmdSearch = '';
    switch (action) {
      case 'save': this.saveFlow(); break;
      case 'publish': this.publishFlow(); break;
      case 'validate': this.showValidation.set(true); break;
      case 'export': this.exportFlow(); break;
      case 'import': document.querySelector<HTMLInputElement>('#importTrigger')?.click(); break;
      case 'duplicate': this.duplicateSelectedNode(); break;
      case 'undo': this.flowService.undo(); break;
      case 'redo': this.flowService.redo(); break;
      case 'fullscreen': this.ui.toggleFullscreen(); break;
      case 'find': this.showNodeSearch.set(true); break;
      case 'fit': this.fitView(); break;
      case 'selectAll': this.flowService.nodes().forEach(n => this.flowService.toggleNodeSelection(n.id, true)); break;
      case 'shortcuts': this.showShortcuts.set(true); break;
      case 'version': this.saveVersion(); break;
      case 'test': this.sandboxOpen.update(v => !v); break;
    }
  }

  /* ─── Node Search ─── */
  getSearchResults(): FlowNode[] {
    const q = this.nodeSearchQuery.toLowerCase().trim();
    if (!q) return [];
    return this.flowService.nodes().filter(n => {
      const label = (n.data['label'] || n.data['message'] || '').toLowerCase();
      const type = n.type.toLowerCase();
      return label.includes(q) || type.includes(q);
    });
  }

  onNodeSearchChange(_q: string): void {
    const results = this.getSearchResults();
    if (results.length === 1) {
      this.jumpToNode(results[0]);
    }
  }

  jumpToNode(node: FlowNode): void {
    this.flowService.setSelectedNodeId(node.id);
    const canvasW = this.canvasRef?.nativeElement?.clientWidth || 800;
    const canvasH = this.canvasRef?.nativeElement?.clientHeight || 600;
    this.panX.set(-node.position.x * this.zoom() + canvasW / 2 - 100);
    this.panY.set(-node.position.y * this.zoom() + canvasH / 2 - 40);
    this.showToast(`Jumped to "${node.data['label'] || node.type}"`, 'info', '📍');
  }

  isNodeSearchMatch(nodeId: string): boolean {
    if (!this.showNodeSearch() || !this.nodeSearchQuery.trim()) return false;
    return this.getSearchResults().some(n => n.id === nodeId);
  }

  isNodeSearchDimmed(nodeId: string): boolean {
    if (!this.showNodeSearch() || !this.nodeSearchQuery.trim()) return false;
    return !this.getSearchResults().some(n => n.id === nodeId);
  }

  hasNodeError(nodeId: string): boolean {
    return this.validationResults().some(r => r.nodeId === nodeId && r.type === 'error');
  }

  hasNodeWarning(nodeId: string): boolean {
    return this.validationResults().some(r => r.nodeId === nodeId && r.type === 'warning');
  }

  editComment(node: FlowNode, e: Event): void {
    e.stopPropagation();
    this.editingComment.set(node.id);
    this.commentText = node.data['comment'] || '';
  }

  saveComment(): void {
    const nodeId = this.editingComment();
    if (nodeId) {
      this.flowService.updateNodeData(nodeId, { comment: this.commentText });
      this.editingComment.set(null);
      this.commentText = '';
      this.showToast('Comment saved', 'success', '💬');
    }
  }
}
