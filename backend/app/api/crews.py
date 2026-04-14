from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException

from app.models.schemas import CrewCreate, CrewResponse, CrewUpdate
from app.services.crew_service import CrewService
from app.dependencies import get_crew_service

router = APIRouter(prefix="/api/crews", tags=["crews"])

DEFAULT_ORG_ID = uuid.UUID("00000000-0000-0000-0000-000000000001")


@router.get("", response_model=list[CrewResponse])
def list_crews(service: CrewService = Depends(get_crew_service)):
    return service.list_crews(DEFAULT_ORG_ID)


@router.post("", response_model=CrewResponse, status_code=201)
def create_crew(data: CrewCreate, service: CrewService = Depends(get_crew_service)):
    return service.create_crew(DEFAULT_ORG_ID, data)


@router.get("/{crew_id}", response_model=CrewResponse)
def get_crew(crew_id: uuid.UUID, service: CrewService = Depends(get_crew_service)):
    crew = service.get_crew(crew_id)
    if not crew:
        raise HTTPException(status_code=404, detail="Crew not found")
    return crew


@router.put("/{crew_id}", response_model=CrewResponse)
def update_crew(crew_id: uuid.UUID, data: CrewUpdate, service: CrewService = Depends(get_crew_service)):
    return service.update_crew(crew_id, data)


@router.delete("/{crew_id}", status_code=204)
def delete_crew(crew_id: uuid.UUID, service: CrewService = Depends(get_crew_service)):
    service.delete_crew(crew_id)
