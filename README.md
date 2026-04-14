# Athens — AI Agent Orchestration Platform

Visual workflow designer for CrewAI. Build, configure, and run AI agent workflows without coding.

## Features

- **Visual Flow Editor** — Drag-and-drop canvas with Agent, Task, and Router nodes
- **Natural Language** — Describe workflows in chat, AI creates the nodes automatically
- **Multi-LLM** — OpenAI (GPT-4o), Anthropic (Claude), Google (Gemini) — 10 models
- **Tool System** — Web search, file read/write, web scraping with one-click assignment
- **Conditional Routing** — Router nodes for branching workflows based on conditions
- **Knowledge Sources** — Upload documents (txt, pdf, csv) for agents to reference
- **Execution Monitoring** — Real-time logs, token usage tracking, execution history
- **Feedback Loop** — Rate execution results for continuous improvement

## Quick Start

### Backend
```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt  # or: pip install fastapi uvicorn openai supabase pydantic-settings
pip install crewai crewai-tools anthropic google-genai wsproto beautifulsoup4
cp .env.example .env  # Add your OPENAI_API_KEY
uvicorn app.main:app --port 8000 --reload --ws wsproto
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `OPENAI_API_KEY` | Yes | OpenAI API key for chat + execution |
| `ANTHROPIC_API_KEY` | Optional | For Claude models |
| `GOOGLE_API_KEY` | Optional | For Gemini models |
| `SERPER_API_KEY` | Optional | For web search tool |
| `SUPABASE_URL` | Optional | Supabase project URL |
| `SUPABASE_KEY` | Optional | Supabase anon key |

## Tech Stack

- **Backend:** FastAPI, CrewAI, OpenAI, Supabase, WebSocket
- **Frontend:** React 18, ReactFlow 12, Zustand, TypeScript, Vite
- **Tests:** pytest (35 backend) + Vitest (14 frontend)

## License

MIT
