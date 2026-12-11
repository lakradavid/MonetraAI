from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from contextlib import asynccontextmanager
from .api.routes import router
from .utils.config import get_settings


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    print(f"🤖 Monetra AI Engine starting — env={settings.app_env}")
    if not settings.gemini_api_key and not settings.openai_api_key:
        print("⚠️  WARNING: No LLM API key found. Set GEMINI_API_KEY in .env")
    yield
    print("AI Engine shutting down.")


app = FastAPI(
    title="Monetra AI Engine",
    version="1.0.0",
    description="FastAPI AI backend for Monetra AI — ML, RAG, LLM, and Agents",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5000", "http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def unhandled_exception_handler(_request: Request, exc: Exception):
    return JSONResponse(
        status_code=500,
        content={"success": False, "detail": str(exc)},
    )


@app.get("/health")
def health():
    return {"status": "ok", "service": "monetra-ai-engine"}


app.include_router(router, prefix="/ai")
