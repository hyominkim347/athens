from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings

app = FastAPI(title="Athens API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {"status": "ok"}


from app.api.crews import router as crews_router
from app.api.executions import router as executions_router
from app.api.tools import router as tools_router
from app.api.knowledge import router as knowledge_router

app.include_router(crews_router)
app.include_router(executions_router)
app.include_router(tools_router)
app.include_router(knowledge_router)

from fastapi import WebSocket
from app.api.websocket import manager


@app.websocket("/ws/{session_id}")
async def websocket_endpoint(websocket: WebSocket, session_id: str):
    await manager.handle_connection(websocket)
