import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { PropertiesPanel } from "../PropertiesPanel";
import { useFlowStore } from "../../../../stores/flowStore";
import type { Node } from "@xyflow/react";
import type { FlowNodeData } from "../../../../types/flow";

describe("PropertiesPanel", () => {
  it("shows assigned tools for agent node", () => {
    useFlowStore.setState({
      nodes: [
        {
          id: "a1",
          type: "agent",
          position: { x: 0, y: 0 },
          data: { role: "Researcher", goal: "Find", backstory: "Expert", tools: ["SerperDevTool", "FileReadTool"] },
        },
      ] as Node<FlowNodeData>[],
      selectedNodeId: "a1",
    });
    render(<PropertiesPanel />);
    expect(screen.getByText("SerperDevTool")).toBeTruthy();
    expect(screen.getByText("FileReadTool")).toBeTruthy();
  });

  it("shows advanced settings section for agent node", () => {
    useFlowStore.setState({
      nodes: [
        {
          id: "a1",
          type: "agent",
          position: { x: 0, y: 0 },
          data: { role: "Researcher", goal: "Find", backstory: "Expert" },
        },
      ] as Node<FlowNodeData>[],
      selectedNodeId: "a1",
    });
    render(<PropertiesPanel />);
    expect(screen.getByText("고급 설정")).toBeTruthy();
  });

  it("shows Gemini models in LLM dropdown", () => {
    useFlowStore.setState({
      nodes: [
        {
          id: "a1",
          type: "agent",
          position: { x: 0, y: 0 },
          data: { role: "R", goal: "G", backstory: "B" },
        },
      ] as Node<FlowNodeData>[],
      selectedNodeId: "a1",
    });
    render(<PropertiesPanel />);
    const select = screen.getByDisplayValue("GPT-4o") as HTMLSelectElement;
    const options = Array.from(select.options).map(o => o.value);
    expect(options).toContain("gemini/gemini-2.0-flash");
    expect(options).toContain("anthropic/claude-sonnet-4-20250514");
  });

  it("shows no tools section when agent has no tools", () => {
    useFlowStore.setState({
      nodes: [
        {
          id: "a1",
          type: "agent",
          position: { x: 0, y: 0 },
          data: { role: "Researcher", goal: "Find", backstory: "Expert" },
        },
      ] as Node<FlowNodeData>[],
      selectedNodeId: "a1",
    });
    render(<PropertiesPanel />);
    expect(screen.queryByText("할당된 도구")).toBeNull();
  });
});
