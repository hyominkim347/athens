from supabase import create_client

from app.config import settings
from app.services.crew_service import CrewService
from app.services.execution_service import ExecutionService


def get_supabase():
    return create_client(settings.supabase_url, settings.supabase_key)


def get_crew_service():
    return CrewService(get_supabase())


def get_execution_service():
    return ExecutionService(get_supabase())
