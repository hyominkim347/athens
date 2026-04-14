from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException

from app.models.schemas import ExecutionCreate, ExecutionResponse
from app.services.execution_service import ExecutionService
from app.dependencies import get_execution_service

router = APIRouter(prefix="/api", tags=["executions"])


@router.post("/crews/{crew_id}/execute", response_model=ExecutionResponse, status_code=201)
def execute_crew(crew_id: uuid.UUID, data: ExecutionCreate, service: ExecutionService = Depends(get_execution_service)):
    return service.execute_crew(crew_id, data.inputs)


@router.get("/executions/{execution_id}", response_model=ExecutionResponse)
def get_execution(execution_id: uuid.UUID, service: ExecutionService = Depends(get_execution_service)):
    execution = service.get_execution(execution_id)
    if not execution:
        raise HTTPException(status_code=404, detail="Execution not found")
    return execution


@router.get("/crews/{crew_id}/executions", response_model=list[ExecutionResponse])
def list_executions(crew_id: uuid.UUID, service: ExecutionService = Depends(get_execution_service)):
    return service.list_executions(crew_id)
