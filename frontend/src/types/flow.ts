export interface FlowNodeData extends Record<string, unknown> {
  role?: string;
  goal?: string;
  backstory?: string;
  llm?: string;
  description?: string;
  expected_output?: string;
  label?: string;
  tools?: string[];
  context?: string[];
  condition?: string;
  router_type?: "rule" | "llm";
  max_iter?: number;
  max_rpm?: number;
  allow_delegation?: boolean;
  verbose?: boolean;
  knowledge_sources?: string[];
}

export interface FlowJSON {
  nodes: Array<{
    id: string;
    type: string;
    position: { x: number; y: number };
    data: FlowNodeData;
  }>;
  edges: Array<{
    id: string;
    source: string;
    target: string;
  }>;
}

export interface Crew {
  id: string;
  org_id: string;
  name: string;
  description: string;
  version: number;
  process_type: string;
  flow_json: FlowJSON;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface Execution {
  id: string;
  crew_id: string;
  status: string;
  inputs: Record<string, unknown>;
  outputs: Record<string, unknown> | null;
  logs: unknown[];
  token_usage: number;
  error: string | null;
  started_at: string;
  finished_at: string | null;
}

export interface ToolInfo {
  type: string;
  name: string;
  description: string;
  category: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  actions?: NodeAction[];
  createdAt: string;
}

export interface NodeAction {
  action: "create_agent" | "create_task" | "update_node" | "delete_node";
  node_type?: "agent" | "task";
  node_id?: string;
  data?: Record<string, unknown>;
}
