from __future__ import annotations

import logging

from crewai import Agent, Crew, Process, Task

from app.models.schemas import FlowJSON
from app.tools import create_tool

logger = logging.getLogger(__name__)


class FlowConverter:
    """Converts a FlowJSON (GUI node graph) into CrewAI objects."""

    def __init__(self, flow: FlowJSON) -> None:
        self.flow = flow

    def to_crew(self, process_type: str = "sequential", manager_llm: str | None = None) -> Crew:
        agent_nodes = [n for n in self.flow.nodes if n.type == "agent"]
        task_nodes = [n for n in self.flow.nodes if n.type == "task"]

        if not agent_nodes or not task_nodes:
            raise ValueError("Flow must contain at least one agent and one task")

        tool_cache: dict = {}

        agents: dict[str, Agent] = {}
        for node in agent_nodes:
            tool_types = node.data.get("tools", [])
            tools = []
            for tool_type in tool_types:
                tool = create_tool(tool_type, cache=tool_cache)
                if tool is not None:
                    tools.append(tool)

            # Knowledge sources
            knowledge_source_paths = node.data.get("knowledge_sources", [])
            knowledge_sources = []
            for path in knowledge_source_paths:
                ks = self._load_knowledge_source(str(path))
                if ks:
                    knowledge_sources.append(ks)

            agents[node.id] = Agent(
                role=node.data["role"],
                goal=node.data["goal"],
                backstory=node.data["backstory"],
                llm=node.data.get("llm", "gpt-4o"),
                tools=tools,
                max_iter=node.data.get("max_iter", 25),
                allow_delegation=node.data.get("allow_delegation", False),
                verbose=node.data.get("verbose", False),
                **({"max_rpm": node.data["max_rpm"]} if node.data.get("max_rpm") else {}),
                **({"knowledge_sources": knowledge_sources} if knowledge_sources else {}),
            )

        edge_map: dict[str, list[str]] = {}
        for edge in self.flow.edges:
            edge_map.setdefault(edge.source, []).append(edge.target)

        task_agent_map: dict[str, Agent] = {}
        for agent_id, agent in agents.items():
            for target_id in edge_map.get(agent_id, []):
                if target_id in {n.id for n in task_nodes}:
                    task_agent_map[target_id] = agent

        # Build tasks in order of appearance, then resolve context
        task_map: dict[str, Task] = {}
        for node in task_nodes:
            task = Task(
                description=node.data["description"],
                expected_output=node.data["expected_output"],
                agent=task_agent_map.get(node.id),
            )
            task_map[node.id] = task

        # Resolve context references
        for node in task_nodes:
            context_ids = node.data.get("context", [])
            if context_ids:
                context_tasks = [task_map[cid] for cid in context_ids if cid in task_map]
                if context_tasks:
                    task_map[node.id].context = context_tasks

        tasks = [task_map[n.id] for n in task_nodes]

        process = Process.hierarchical if process_type == "hierarchical" else Process.sequential
        crew_kwargs: dict = {
            "agents": list(agents.values()),
            "tasks": tasks,
            "process": process,
            "verbose": False,
        }
        if process == Process.hierarchical and manager_llm:
            crew_kwargs["manager_llm"] = manager_llm
        return Crew(**crew_kwargs)

    @staticmethod
    def _load_knowledge_source(file_path: str):
        """Load a CrewAI knowledge source from a file path."""
        try:
            ext = file_path.rsplit(".", 1)[-1].lower()
            if ext in ("txt", "md"):
                from crewai.knowledge.source.text_file_knowledge_source import TextFileKnowledgeSource
                return TextFileKnowledgeSource(file_paths=[file_path])
            elif ext == "pdf":
                from crewai.knowledge.source.pdf_knowledge_source import PDFKnowledgeSource
                return PDFKnowledgeSource(file_paths=[file_path])
            elif ext == "csv":
                from crewai.knowledge.source.csv_knowledge_source import CSVKnowledgeSource
                return CSVKnowledgeSource(file_paths=[file_path])
            else:
                logger.warning("Unsupported knowledge file type: %s", ext)
                return None
        except Exception:
            logger.warning("Failed to load knowledge source: %s", file_path, exc_info=True)
            return None
