from __future__ import annotations

import logging
from typing import Any

from app.core.converter import FlowConverter
from app.models.schemas import FlowJSON

logger = logging.getLogger(__name__)


class FlowRunner:
    """Executes a flow graph that may contain router nodes for conditional branching.

    If no router nodes exist, delegates to a single crew.kickoff().
    If routers exist, executes task groups between routers, evaluating
    conditions to choose the next path.
    """

    def __init__(self, flow: FlowJSON, process_type: str = "sequential", manager_llm: str | None = None) -> None:
        self.flow = flow
        self.process_type = process_type
        self.manager_llm = manager_llm

    def has_routers(self) -> bool:
        return any(n.type == "router" for n in self.flow.nodes)

    def run(self, inputs: dict | None = None) -> dict[str, Any]:
        """Execute the flow. Returns dict with result and usage."""
        if not self.has_routers():
            return self._run_simple(inputs)
        return self._run_with_routers(inputs)

    def _run_simple(self, inputs: dict | None = None) -> dict[str, Any]:
        """No routers — just convert and kick off."""
        converter = FlowConverter(self.flow)
        crew = converter.to_crew(self.process_type, self.manager_llm)
        result = crew.kickoff(inputs=inputs or {})
        usage = {}
        if hasattr(crew, 'usage_metrics') and crew.usage_metrics:
            metrics = crew.usage_metrics
            usage = {
                "total_tokens": getattr(metrics, 'total_tokens', 0),
                "prompt_tokens": getattr(metrics, 'prompt_tokens', 0),
                "completion_tokens": getattr(metrics, 'completion_tokens', 0),
                "successful_requests": getattr(metrics, 'successful_requests', 0),
            }
        return {"result": str(result), "usage": usage}

    def _run_with_routers(self, inputs: dict | None = None) -> dict[str, Any]:
        """Execute flow with router nodes for conditional branching.

        Strategy: Build a DAG of task groups separated by router nodes.
        Execute groups sequentially, evaluate router conditions between groups.
        """
        nodes_by_id = {n.id: n for n in self.flow.nodes}
        edge_map: dict[str, list[dict]] = {}
        for edge in self.flow.edges:
            edge_map.setdefault(edge.source, []).append({
                "target": edge.target,
                "sourceHandle": getattr(edge, 'sourceHandle', None),
            })

        # Find entry nodes (no incoming edges)
        targets = {e.target for e in self.flow.edges}
        entry_nodes = [n for n in self.flow.nodes if n.id not in targets and n.type != "router"]

        if not entry_nodes:
            entry_nodes = [n for n in self.flow.nodes if n.type == "agent"][:1]

        last_result = ""
        total_usage: dict[str, int] = {}
        visited: set[str] = set()
        max_iterations = 20  # Prevent infinite loops

        current_ids = [n.id for n in entry_nodes]
        iteration = 0

        while current_ids and iteration < max_iterations:
            iteration += 1

            # Collect agent and task nodes in this group (BFS until router)
            group_agent_ids: list[str] = []
            group_task_ids: list[str] = []
            router_id: str | None = None
            queue = list(current_ids)
            seen: set[str] = set()

            while queue:
                nid = queue.pop(0)
                if nid in seen or nid in visited:
                    continue
                seen.add(nid)
                node = nodes_by_id.get(nid)
                if not node:
                    continue

                if node.type == "router":
                    router_id = nid
                    continue  # Stop at router, don't traverse further
                elif node.type == "agent":
                    group_agent_ids.append(nid)
                    visited.add(nid)
                elif node.type == "task":
                    group_task_ids.append(nid)
                    visited.add(nid)

                # Follow edges to next nodes
                for edge_info in edge_map.get(nid, []):
                    target = edge_info["target"]
                    if target not in seen:
                        queue.append(target)

            # Execute this group if we have agents and tasks
            if group_agent_ids and group_task_ids:
                group_nodes = [nodes_by_id[nid] for nid in group_agent_ids + group_task_ids]
                group_edges = [e for e in self.flow.edges
                               if e.source in set(group_agent_ids + group_task_ids)
                               and e.target in set(group_agent_ids + group_task_ids)]
                group_flow = FlowJSON(nodes=group_nodes, edges=group_edges)

                converter = FlowConverter(group_flow)
                crew = converter.to_crew(self.process_type, self.manager_llm)
                result = crew.kickoff(inputs=inputs or {})
                last_result = str(result)

                if hasattr(crew, 'usage_metrics') and crew.usage_metrics:
                    metrics = crew.usage_metrics
                    for key in ['total_tokens', 'prompt_tokens', 'completion_tokens', 'successful_requests']:
                        total_usage[key] = total_usage.get(key, 0) + getattr(metrics, key, 0)

            # Evaluate router and choose next path
            if router_id:
                visited.add(router_id)
                router_node = nodes_by_id[router_id]
                condition = router_node.data.get("condition", "")
                router_type = router_node.data.get("router_type", "rule")

                if router_type == "rule":
                    condition_met = self._evaluate_rule(condition, last_result)
                else:
                    condition_met = True  # LLM routing not implemented yet — default true

                # Follow the appropriate edge
                router_edges = edge_map.get(router_id, [])
                next_ids = []
                for edge_info in router_edges:
                    handle = edge_info.get("sourceHandle")
                    if handle == "true" and condition_met:
                        next_ids.append(edge_info["target"])
                    elif handle == "false" and not condition_met:
                        next_ids.append(edge_info["target"])
                    elif handle is None:
                        next_ids.append(edge_info["target"])

                current_ids = next_ids
            else:
                current_ids = []  # No more routers, done

        return {"result": last_result, "usage": total_usage}

    @staticmethod
    def _evaluate_rule(condition: str, result: str) -> bool:
        """Evaluate a simple rule condition against the result string."""
        if not condition.strip():
            return True
        try:
            # Simple safe evaluation with only 'result' in scope
            return bool(eval(condition, {"__builtins__": {}}, {"result": result}))
        except Exception:
            logger.warning("Failed to evaluate condition: %s", condition)
            return True  # Default to true on failure
