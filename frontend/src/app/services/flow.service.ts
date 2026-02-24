import { Injectable, signal, computed } from '@angular/core';
import type { Flow, FlowNode, FlowEdge } from '../models/types';

interface HistorySnapshot {
    nodes: FlowNode[];
    edges: FlowEdge[];
}

@Injectable({ providedIn: 'root' })
export class FlowService {
    currentFlow = signal<Flow | null>(null);
    nodes = signal<FlowNode[]>([]);
    edges = signal<FlowEdge[]>([]);
    selectedNodeId = signal<string | null>(null);
    selectedNodeIds = signal<Set<string>>(new Set());
    isDirty = signal(false);

    /* ─── Undo / Redo ─── */
    private undoStack: HistorySnapshot[] = [];
    private redoStack: HistorySnapshot[] = [];
    private maxHistory = 50;
    canUndo = signal(false);
    canRedo = signal(false);

    private pushHistory(): void {
        this.undoStack.push({
            nodes: JSON.parse(JSON.stringify(this.nodes())),
            edges: JSON.parse(JSON.stringify(this.edges())),
        });
        if (this.undoStack.length > this.maxHistory) this.undoStack.shift();
        this.redoStack = [];
        this.canUndo.set(this.undoStack.length > 0);
        this.canRedo.set(false);
    }

    undo(): void {
        if (this.undoStack.length === 0) return;
        this.redoStack.push({
            nodes: JSON.parse(JSON.stringify(this.nodes())),
            edges: JSON.parse(JSON.stringify(this.edges())),
        });
        const snapshot = this.undoStack.pop()!;
        this.nodes.set(snapshot.nodes);
        this.edges.set(snapshot.edges);
        this.canUndo.set(this.undoStack.length > 0);
        this.canRedo.set(this.redoStack.length > 0);
        this.isDirty.set(true);
    }

    redo(): void {
        if (this.redoStack.length === 0) return;
        this.undoStack.push({
            nodes: JSON.parse(JSON.stringify(this.nodes())),
            edges: JSON.parse(JSON.stringify(this.edges())),
        });
        const snapshot = this.redoStack.pop()!;
        this.nodes.set(snapshot.nodes);
        this.edges.set(snapshot.edges);
        this.canUndo.set(this.undoStack.length > 0);
        this.canRedo.set(this.redoStack.length > 0);
        this.isDirty.set(true);
    }

    /* ─── Clipboard ─── */
    clipboard = signal<{ nodes: FlowNode[]; edges: FlowEdge[] } | null>(null);

    copySelected(): void {
        const ids = this.selectedNodeIds();
        if (ids.size === 0 && this.selectedNodeId()) {
            ids.add(this.selectedNodeId()!);
        }
        if (ids.size === 0) return;
        const copiedNodes = this.nodes().filter(n => ids.has(n.id));
        const copiedEdges = this.edges().filter(e => ids.has(e.source) && ids.has(e.target));
        this.clipboard.set({ nodes: JSON.parse(JSON.stringify(copiedNodes)), edges: JSON.parse(JSON.stringify(copiedEdges)) });
    }

    pasteClipboard(): void {
        const clip = this.clipboard();
        if (!clip || clip.nodes.length === 0) return;
        this.pushHistory();

        const idMap: Record<string, string> = {};
        const offset = 40;
        const newNodes: FlowNode[] = clip.nodes.map(n => {
            const newId = `${n.type}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
            idMap[n.id] = newId;
            return { ...n, id: newId, position: { x: n.position.x + offset, y: n.position.y + offset } };
        });
        const newEdges: FlowEdge[] = clip.edges.map(e => ({
            ...e,
            id: `e-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
            source: idMap[e.source] || e.source,
            target: idMap[e.target] || e.target,
        }));

        this.nodes.update(n => [...n, ...newNodes]);
        this.edges.update(e => [...e, ...newEdges]);
        this.isDirty.set(true);

        // Select the pasted nodes
        this.selectedNodeIds.set(new Set(newNodes.map(n => n.id)));
        this.selectedNodeId.set(newNodes[0]?.id || null);
    }

    /* ─── Multi-select ─── */
    toggleNodeSelection(nodeId: string, additive: boolean): void {
        const current = new Set(this.selectedNodeIds());
        if (additive) {
            if (current.has(nodeId)) current.delete(nodeId);
            else current.add(nodeId);
        } else {
            current.clear();
            current.add(nodeId);
        }
        this.selectedNodeIds.set(current);
        this.selectedNodeId.set(nodeId);
    }

    selectNodesInRect(x1: number, y1: number, x2: number, y2: number): void {
        const minX = Math.min(x1, x2), maxX = Math.max(x1, x2);
        const minY = Math.min(y1, y2), maxY = Math.max(y1, y2);
        const selected = new Set<string>();
        for (const n of this.nodes()) {
            const nx = n.position.x + 90; // center
            const ny = n.position.y + 30;
            if (nx >= minX && nx <= maxX && ny >= minY && ny <= maxY) {
                selected.add(n.id);
            }
        }
        this.selectedNodeIds.set(selected);
        if (selected.size === 1) this.selectedNodeId.set([...selected][0]);
    }

    clearSelection(): void {
        this.selectedNodeIds.set(new Set());
        this.selectedNodeId.set(null);
    }

    /* ─── Version History (localStorage) ─── */
    saveVersion(label: string): void {
        const flow = this.currentFlow();
        if (!flow) return;
        const key = `vsnap-versions-${flow.id}`;
        const existing = JSON.parse(localStorage.getItem(key) || '[]');
        existing.push({
            label,
            timestamp: new Date().toISOString(),
            nodes: JSON.parse(JSON.stringify(this.nodes())),
            edges: JSON.parse(JSON.stringify(this.edges())),
        });
        if (existing.length > 20) existing.shift();
        localStorage.setItem(key, JSON.stringify(existing));
    }

    getVersions(): Array<{ label: string; timestamp: string; nodes: FlowNode[]; edges: FlowEdge[] }> {
        const flow = this.currentFlow();
        if (!flow) return [];
        return JSON.parse(localStorage.getItem(`vsnap-versions-${flow.id}`) || '[]');
    }

    restoreVersion(version: { nodes: FlowNode[]; edges: FlowEdge[] }): void {
        this.pushHistory();
        this.nodes.set(version.nodes);
        this.edges.set(version.edges);
        this.isDirty.set(true);
    }

    /* ─── Flow Validation ─── */
    validate(): Array<{ type: 'error' | 'warning'; message: string; nodeId?: string }> {
        const issues: Array<{ type: 'error' | 'warning'; message: string; nodeId?: string }> = [];
        const nodes = this.nodes();
        const edges = this.edges();

        // Must have a start node
        const startNodes = nodes.filter(n => n.type === 'startNode');
        if (startNodes.length === 0) issues.push({ type: 'error', message: 'No Start node found. Every flow needs a Start node.' });
        if (startNodes.length > 1) issues.push({ type: 'warning', message: 'Multiple Start nodes found. Only the first will be used.' });

        // Must have an end node
        const endNodes = nodes.filter(n => n.type === 'endNode');
        if (endNodes.length === 0) issues.push({ type: 'warning', message: 'No End node found. Flow may never complete.' });

        // Check disconnected nodes
        const connectedIds = new Set<string>();
        for (const e of edges) {
            connectedIds.add(e.source);
            connectedIds.add(e.target);
        }
        for (const n of nodes) {
            if (n.type === 'startNode' && !edges.some(e => e.source === n.id)) {
                issues.push({ type: 'error', message: `Start node has no outgoing connection.`, nodeId: n.id });
            }
            if (n.type !== 'startNode' && n.type !== 'endNode' && !connectedIds.has(n.id)) {
                issues.push({ type: 'warning', message: `"${n.data['label'] || n.type}" is disconnected.`, nodeId: n.id });
            }
        }

        // Check empty prompts
        for (const n of nodes) {
            if (n.type === 'messageNode' && !n.data['message']?.trim()) {
                issues.push({ type: 'warning', message: `Message node has empty text.`, nodeId: n.id });
            }
            if (n.type === 'aiAgentNode' && !n.data['systemPrompt']?.trim()) {
                issues.push({ type: 'warning', message: `AI Agent has no system prompt.`, nodeId: n.id });
            }
            if (n.type === 'conditionNode' && !n.data['variable']?.trim()) {
                issues.push({ type: 'warning', message: `Condition node has no variable set.`, nodeId: n.id });
            }
        }

        return issues;
    }

    /* ─── Core Methods (with history) ─── */

    setCurrentFlow(flow: Flow | null): void {
        this.currentFlow.set(flow);
        this.nodes.set((flow?.flow_data?.nodes || []) as FlowNode[]);
        this.edges.set((flow?.flow_data?.edges || []) as FlowEdge[]);
        this.isDirty.set(false);
        this.selectedNodeId.set(null);
        this.selectedNodeIds.set(new Set());
        this.undoStack = [];
        this.redoStack = [];
        this.canUndo.set(false);
        this.canRedo.set(false);
    }

    setNodes(nodes: FlowNode[]): void {
        this.pushHistory();
        this.nodes.set(nodes);
        this.isDirty.set(true);
    }

    setEdges(edges: FlowEdge[]): void {
        this.pushHistory();
        this.edges.set(edges);
        this.isDirty.set(true);
    }

    addNode(node: FlowNode): void {
        this.pushHistory();
        this.nodes.update(n => [...n, node]);
        this.isDirty.set(true);
    }

    addEdge(edge: FlowEdge): void {
        this.pushHistory();
        this.edges.update(e => [...e, edge]);
        this.isDirty.set(true);
    }

    removeNode(nodeId: string): void {
        this.pushHistory();
        this.nodes.update(n => n.filter(x => x.id !== nodeId));
        this.edges.update(e => e.filter(x => x.source !== nodeId && x.target !== nodeId));
        this.isDirty.set(true);
    }

    removeSelectedNodes(): void {
        const ids = this.selectedNodeIds();
        if (ids.size === 0) return;
        this.pushHistory();
        this.nodes.update(n => n.filter(x => !ids.has(x.id)));
        this.edges.update(e => e.filter(x => !ids.has(x.source) && !ids.has(x.target)));
        this.clearSelection();
        this.isDirty.set(true);
    }

    updateNodePosition(nodeId: string, x: number, y: number): void {
        this.nodes.update(n =>
            n.map(node => node.id === nodeId ? { ...node, position: { x, y } } : node)
        );
        this.isDirty.set(true);
    }

    /** Move all selected nodes by a delta (for multi-select drag) */
    moveSelectedNodes(dx: number, dy: number): void {
        const ids = this.selectedNodeIds();
        if (ids.size === 0) return;
        this.nodes.update(n =>
            n.map(node => ids.has(node.id)
                ? { ...node, position: { x: node.position.x + dx, y: node.position.y + dy } }
                : node
            )
        );
        this.isDirty.set(true);
    }

    updateNodeData(nodeId: string, data: Record<string, unknown>): void {
        this.nodes.update(n =>
            n.map(node => node.id === nodeId ? { ...node, data: { ...node.data, ...data } } : node)
        );
        this.isDirty.set(true);
    }

    setSelectedNodeId(id: string | null): void {
        this.selectedNodeId.set(id);
    }

    /* ─── Import / Export ─── */
    exportFlow(): string {
        const flow = this.currentFlow();
        const data = {
            name: flow?.name || 'Untitled Flow',
            description: flow?.description || '',
            flow_data: { nodes: this.nodes(), edges: this.edges() },
            exported_at: new Date().toISOString(),
            version: '1.0',
        };
        return JSON.stringify(data, null, 2);
    }

    importFlow(json: string): boolean {
        try {
            const data = JSON.parse(json);
            if (!data.flow_data?.nodes || !data.flow_data?.edges) return false;
            this.pushHistory();
            this.nodes.set(data.flow_data.nodes);
            this.edges.set(data.flow_data.edges);
            this.isDirty.set(true);
            return true;
        } catch {
            return false;
        }
    }
}
