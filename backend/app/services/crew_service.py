from __future__ import annotations

import uuid

from supabase import Client

from app.models.schemas import CrewCreate, CrewUpdate


class CrewService:
    def __init__(self, db: Client) -> None:
        self.db = db

    def list_crews(self, org_id: uuid.UUID) -> list[dict]:
        result = (
            self.db.table("crews")
            .select("*")
            .eq("org_id", str(org_id))
            .order("created_at", desc=True)
            .execute()
        )
        return result.data

    def get_crew(self, crew_id: uuid.UUID) -> dict | None:
        result = (
            self.db.table("crews")
            .select("*")
            .eq("id", str(crew_id))
            .single()
            .execute()
        )
        return result.data

    def create_crew(self, org_id: uuid.UUID, data: CrewCreate) -> dict:
        result = (
            self.db.table("crews")
            .insert(
                {
                    "org_id": str(org_id),
                    "name": data.name,
                    "description": data.description,
                    "process_type": data.process_type,
                    "flow_json": data.flow_json.model_dump(),
                }
            )
            .execute()
        )
        return result.data[0]

    def update_crew(self, crew_id: uuid.UUID, data: CrewUpdate) -> dict:
        update_data = data.model_dump(exclude_none=True)
        if "flow_json" in update_data:
            update_data["flow_json"] = data.flow_json.model_dump()
        result = (
            self.db.table("crews")
            .update(update_data)
            .eq("id", str(crew_id))
            .execute()
        )
        return result.data[0]

    def delete_crew(self, crew_id: uuid.UUID) -> None:
        self.db.table("crews").delete().eq("id", str(crew_id)).execute()
