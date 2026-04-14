import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ToolCatalog } from "../ToolCatalog";
import { useFlowStore } from "../../../../stores/flowStore";
import type { Node } from "@xyflow/react";
import type { FlowNodeData } from "../../../../types/flow";

vi.mock("../../../../api/client", () => ({
  toolsApi: {
    catalog: () =>
      Promise.resolve([
        { type: "SerperDevTool", name: "웹 검색", description: "Search", category: "Search" },
        { type: "FileReadTool", name: "파일 읽기", description: "Read files", category: "File" },
      ]),
  },
}));

describe("ToolCatalog", () => {
  beforeEach(() => {
    useFlowStore.setState({
      nodes: [
        {
          id: "a1",
          type: "agent",
          position: { x: 0, y: 0 },
          data: { role: "Researcher", tools: [] },
        },
      ] as Node<FlowNodeData>[],
      edges: [],
      selectedNodeId: "a1",
    });
  });

  it("adds tool.type (not tool.name) when clicked", async () => {
    render(<ToolCatalog />);
    const toolItem = await screen.findByText("웹 검색");
    fireEvent.click(toolItem);
    const node = useFlowStore.getState().nodes[0];
    const tools = node.data.tools as string[];
    expect(tools).toContain("SerperDevTool");
    expect(tools).not.toContain("웹 검색");
  });

  it("removes tool.type when clicking active tool", async () => {
    useFlowStore.setState({
      nodes: [
        {
          id: "a1",
          type: "agent",
          position: { x: 0, y: 0 },
          data: { role: "Researcher", tools: ["SerperDevTool"] },
        },
      ] as Node<FlowNodeData>[],
      selectedNodeId: "a1",
    });
    render(<ToolCatalog />);
    const toolItem = await screen.findByText("웹 검색");
    fireEvent.click(toolItem);
    const node = useFlowStore.getState().nodes[0];
    const tools = node.data.tools as string[];
    expect(tools).not.toContain("SerperDevTool");
  });
});
