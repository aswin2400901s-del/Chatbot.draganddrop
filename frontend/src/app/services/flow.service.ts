import { Injectable, signal } from '@angular/core';
import type { Flow, FlowNode, FlowEdge } from '../models/types';

@Injectable({ providedIn: 'root' })
export class FlowService {
    currentFlow = signal<Flow | null>(null);
    nodes = signal<FlowNode[]>([]);
    edges = signal<FlowEdge[]>([]);
    selectedNodeId = signal<string | null>(null);
    isDirty = signal(false);

    setCurrentFlow(flow: Flow | null): void {
        this.currentFlow.set(flow);
        this.nodes.set((flow?.flow_data?.nodes || []) as FlowNode[]);
        this.edges.set((flow?.flow_data?.edges || []) as FlowEdge[]);
        this.isDirty.set(false);
        this.selectedNodeId.set(null);
    }

    setNodes(nodes: FlowNode[]): void {
        this.nodes.set(nodes);
        this.isDirty.set(true);
    }

    setEdges(edges: FlowEdge[]): void {
        this.edges.set(edges);
        this.isDirty.set(true);
    }

    addNode(node: FlowNode): void {
        this.nodes.update(n => [...n, node]);
        this.isDirty.set(true);
    }

    addEdge(edge: FlowEdge): void {
        this.edges.update(e => [...e, edge]);
        this.isDirty.set(true);
    }

    removeNode(nodeId: string): void {
        this.nodes.update(n => n.filter(x => x.id !== nodeId));
        this.edges.update(e => e.filter(x => x.source !== nodeId && x.target !== nodeId));
        this.isDirty.set(true);
    }

    updateNodePosition(nodeId: string, x: number, y: number): void {
        this.nodes.update(n =>
            n.map(node => node.id === nodeId ? { ...node, position: { x, y } } : node)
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
}
