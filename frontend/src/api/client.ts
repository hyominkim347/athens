import axios from "axios";
import type { Crew, Execution, FlowJSON, ToolInfo } from "../types/flow";

const api = axios.create({ baseURL: "/api" });

export const crewsApi = {
  list: () => api.get<Crew[]>("/crews").then((r) => r.data),
  get: (id: string) => api.get<Crew>(`/crews/${id}`).then((r) => r.data),
  create: (data: { name: string; description?: string }) =>
    api.post<Crew>("/crews", data).then((r) => r.data),
  update: (id: string, data: { flow_json?: FlowJSON; name?: string; process_type?: string }) =>
    api.put<Crew>(`/crews/${id}`, data).then((r) => r.data),
  delete: (id: string) => api.delete(`/crews/${id}`),
};

export const executionsApi = {
  execute: (crewId: string, inputs: Record<string, unknown> = {}) =>
    api.post<Execution>(`/crews/${crewId}/execute`, { inputs }).then((r) => r.data),
  get: (id: string) => api.get<Execution>(`/executions/${id}`).then((r) => r.data),
  list: (crewId: string) => api.get<Execution[]>(`/crews/${crewId}/executions`).then((r) => r.data),
};

export const toolsApi = {
  catalog: () => api.get<ToolInfo[]>("/tools/catalog").then((r) => r.data),
};
