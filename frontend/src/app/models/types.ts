/* ─── VSNAP.AI Type Definitions ─── */

export interface User {
    id: string;
    email: string;
    full_name: string | null;
    is_active: boolean;
    is_superuser: boolean;
    created_at: string;
}

export interface Token {
    access_token: string;
    token_type: string;
    user: User;
}

export interface Flow {
    id: string;
    user_id: string;
    name: string;
    description: string | null;
    flow_data: FlowData;
    is_published: boolean;
    publish_token: string | null;
    template_category: string | null;
    is_template: boolean;
    thumbnail_color: string | null;
    created_at: string;
    updated_at: string;
}

export interface FlowData {
    nodes: FlowNode[];
    edges: FlowEdge[];
}

export interface FlowNode {
    id: string;
    type: string;
    position: { x: number; y: number };
    data: Record<string, any>;
}

export interface FlowEdge {
    id: string;
    source: string;
    target: string;
    sourceHandle?: string;
    targetHandle?: string;
    label?: string;
}

export interface ChatMessage {
    id: string;
    role: 'bot' | 'user' | 'input_prompt' | 'system';
    content: string;
    buttons?: string[];
    timestamp: Date;
}

export interface ExecuteResponse {
    session_id: string;
    messages: Array<{
        type: 'bot' | 'user' | 'input_prompt';
        content: string;
        buttons?: string[];
    }>;
    variables: Record<string, unknown>;
    is_complete: boolean;
    current_node_id: string | null;
}

export interface AnalyticsSummary {
    total_conversations: number;
    completed_conversations: number;
    completion_rate: number;
    avg_messages: number;
    conversations_by_day: Array<{ date: string; count: number }>;
    top_flows: Array<{ flow_id: string; name: string; count: number }>;
}

export interface RAGDocument {
    id: string;
    filename: string;
    chunk_count: number;
    collection_name: string;
    created_at: string;
}

export type ViewType = 'dashboard' | 'editor' | 'analytics' | 'rag' | 'templates' | 'docs' | 'variables';

export type NodeType =
    | 'startNode' | 'messageNode' | 'quickRepliesNode' | 'userInputNode'
    | 'conditionNode' | 'aiAgentNode' | 'aiTriageNode' | 'bookingNode'
    | 'smartRouterNode' | 'databaseRecordNode' | 'apiWebhookNode' | 'endNode';
