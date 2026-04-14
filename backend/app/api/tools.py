from __future__ import annotations

from fastapi import APIRouter

from app.models.schemas import ToolInfo
from app.tools import get_catalog

router = APIRouter(prefix="/api/tools", tags=["tools"])


@router.get("/catalog", response_model=list[ToolInfo])
def get_tool_catalog():
    return get_catalog()
