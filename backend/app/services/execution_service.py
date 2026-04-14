from __future__ import annotations

import traceback
import uuid
from datetime import datetime, timezone

from supabase import Client

from app.core.converter import FlowConverter
from app.models.schemas import FlowJSON


class ExecutionService:
    def __init__(self, db: Client) -> None:
        self.db = db

    def execute_crew(self, crew_id: uuid.UUID, inputs: dict) -> dict:
        crew_data = (
            self.db.table("crews")
            .select("*")
            .eq("id", str(crew_id))
            .single()
            .execute()
        ).data

        execution = (
            self.db.table("crew_executions")
            .insert({"crew_id": str(crew_id), "status": "running", "inputs": inputs})
            .execute()
        ).data[0]

        execution_id = execution["id"]

        try:
            flow = FlowJSON(**crew_data["flow_json"])
            converter = FlowConverter(flow)
            crew = converter.to_crew()
            result = crew.kickoff(inputs=inputs)

            self.db.table("crew_executions").update(
                {
                    "status": "completed",
                    "outputs": {"result": str(result)},
                    "finished_at": datetime.now(timezone.utc).isoformat(),
                }
            ).eq("id", execution_id).execute()

        except Exception as e:
            self.db.table("crew_executions").update(
                {
                    "status": "failed",
                    "error": str(e),
                    "finished_at": datetime.now(timezone.utc).isoformat(),
                }
            ).eq("id", execution_id).execute()

        return (
            self.db.table("crew_executions")
            .select("*")
            .eq("id", execution_id)
            .single()
            .execute()
        ).data

    def get_execution(self, execution_id: uuid.UUID) -> dict | None:
        result = (
            self.db.table("crew_executions")
            .select("*")
            .eq("id", str(execution_id))
            .single()
            .execute()
        )
        return result.data

    def list_executions(self, crew_id: uuid.UUID) -> list[dict]:
        result = (
            self.db.table("crew_executions")
            .select("*")
            .eq("crew_id", str(crew_id))
            .order("started_at", desc=True)
            .execute()
        )
        return result.data
