from __future__ import annotations

import logging
from typing import Any

logger = logging.getLogger(__name__)


def _make_registry() -> list[dict[str, Any]]:
    """Build tool registry. Imports are inside the function so missing
    optional deps don't crash the entire module."""
    from crewai_tools import (
        FileReadTool,
        FileWriterTool,
        ScrapeWebsiteTool,
        SerperDevTool,
    )

    return [
        {
            "type": "SerperDevTool",
            "name": "웹 검색",
            "description": "Search the web using Serper API",
            "category": "Search",
            "factory": lambda: SerperDevTool(),
        },
        {
            "type": "FileReadTool",
            "name": "파일 읽기",
            "description": "Read content from a file",
            "category": "File",
            "factory": lambda: FileReadTool(),
        },
        {
            "type": "FileWriterTool",
            "name": "파일 쓰기",
            "description": "Write content to a file",
            "category": "File",
            "factory": lambda: FileWriterTool(),
        },
        {
            "type": "ScrapeWebsiteTool",
            "name": "웹 스크래핑",
            "description": "Scrape content from a website URL",
            "category": "Search",
            "factory": lambda: ScrapeWebsiteTool(),
        },
    ]


TOOL_REGISTRY = _make_registry()

_FACTORY_MAP: dict[str, Any] = {entry["type"]: entry["factory"] for entry in TOOL_REGISTRY}


def get_catalog() -> list[dict[str, str]]:
    """Return tool metadata for the catalog API (no factory exposed)."""
    return [
        {
            "type": entry["type"],
            "name": entry["name"],
            "description": entry["description"],
            "category": entry["category"],
        }
        for entry in TOOL_REGISTRY
    ]


def create_tool(tool_type: str, cache: dict | None = None) -> Any | None:
    """Instantiate a tool by type string. Returns None for unknown types.

    If cache dict is provided, reuses existing instances for the same type.
    """
    if cache is not None and tool_type in cache:
        return cache[tool_type]

    factory = _FACTORY_MAP.get(tool_type)
    if factory is None:
        logger.warning("Unknown tool type: %s — skipping", tool_type)
        return None

    try:
        tool = factory()
    except Exception:
        logger.warning("Failed to create tool %s — skipping", tool_type, exc_info=True)
        return None

    if cache is not None:
        cache[tool_type] = tool
    return tool


def get_available_tool_types() -> list[str]:
    """Return list of available tool type strings (for system prompt injection)."""
    return [f"{e['type']} ({e['name']})" for e in TOOL_REGISTRY]
