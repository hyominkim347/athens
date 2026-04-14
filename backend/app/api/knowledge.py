from __future__ import annotations

import os
import uuid
from pathlib import Path

from fastapi import APIRouter, UploadFile, File, HTTPException
from pydantic import BaseModel

router = APIRouter(prefix="/api/knowledge", tags=["knowledge"])

UPLOAD_DIR = Path("uploads/knowledge")
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


class KnowledgeSourceResponse(BaseModel):
    id: str
    name: str
    file_type: str
    file_path: str
    size_bytes: int


# In-memory store for MVP (production would use Supabase)
_sources: dict[str, KnowledgeSourceResponse] = {}


@router.post("/upload", response_model=KnowledgeSourceResponse)
async def upload_knowledge(file: UploadFile = File(...)):
    if not file.filename:
        raise HTTPException(400, "No filename")

    ext = file.filename.rsplit(".", 1)[-1].lower() if "." in file.filename else ""
    if ext not in ("txt", "md", "pdf", "csv"):
        raise HTTPException(400, f"Unsupported file type: .{ext}. Supported: txt, md, pdf, csv")

    source_id = str(uuid.uuid4())
    safe_name = f"{source_id}.{ext}"
    file_path = UPLOAD_DIR / safe_name

    content = await file.read()
    file_path.write_bytes(content)

    source = KnowledgeSourceResponse(
        id=source_id,
        name=file.filename,
        file_type=ext,
        file_path=str(file_path),
        size_bytes=len(content),
    )
    _sources[source_id] = source
    return source


@router.get("/sources", response_model=list[KnowledgeSourceResponse])
def list_sources():
    return list(_sources.values())


@router.delete("/sources/{source_id}")
def delete_source(source_id: str):
    source = _sources.pop(source_id, None)
    if not source:
        raise HTTPException(404, "Source not found")
    try:
        os.remove(source.file_path)
    except OSError:
        pass
    return {"ok": True}


class FeedbackCreate(BaseModel):
    execution_id: str
    rating: int  # 1-5
    comment: str = ""


class FeedbackResponse(BaseModel):
    id: str
    execution_id: str
    rating: int
    comment: str


_feedbacks: list[FeedbackResponse] = []


@router.post("/feedback", response_model=FeedbackResponse)
def submit_feedback(data: FeedbackCreate):
    fb = FeedbackResponse(
        id=str(uuid.uuid4()),
        execution_id=data.execution_id,
        rating=data.rating,
        comment=data.comment,
    )
    _feedbacks.append(fb)
    return fb


@router.get("/feedback", response_model=list[FeedbackResponse])
def list_feedback():
    return _feedbacks
