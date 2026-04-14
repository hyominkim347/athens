from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, Field


class FlowNode(BaseModel):
    id: str
    type: str
    position: dict
    data: dict


class FlowEdge(BaseModel):
    id: str
    source: str
    target: str


class FlowJSON(BaseModel):
    nodes: list[FlowNode] = []
    edges: list[FlowEdge] = []


class CrewCreate(BaseModel):
    name: str
    description: str = ""
    process_type: str = "sequential"
    flow_json: FlowJSON = Field(default_factory=FlowJSON)


class CrewUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    process_type: str | None = None
    flow_json: FlowJSON | None = None
    status: str | None = None


class CrewResponse(BaseModel):
    id: uuid.UUID
    org_id: uuid.UUID
    name: str
    description: str
    version: int
    process_type: str
    flow_json: FlowJSON
    status: str
    created_at: datetime
    updated_at: datetime


class ExecutionCreate(BaseModel):
    inputs: dict = {}


class ExecutionResponse(BaseModel):
    id: uuid.UUID
    crew_id: uuid.UUID
    status: str
    inputs: dict
    outputs: dict | None
    logs: list
    token_usage: int
    error: str | None
    started_at: datetime
    finished_at: datetime | None


class ToolInfo(BaseModel):
    type: str
    name: str
    description: str
    category: str
