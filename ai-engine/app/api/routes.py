"""
All FastAPI route handlers for the AI engine.
"""
import io
from fastapi import APIRouter, HTTPException, UploadFile, File, Form
from pydantic import BaseModel
from typing import Optional

from ..agents.financial_agent import execute_agent
from ..rag.rag_engine import ingest_user_data, query_rag
from ..ml.expense_predictor import predict_expenses, detect_anomalies, cluster_spending
from ..services.insights_service import generate_insights, generate_report
from ..services.statement_parser import parse_csv, parse_pdf
from ..services.llm_service import generate_text
from ..utils.financial_tools import generate_financial_summary

router = APIRouter()


# ── Pydantic models ───────────────────────────────────────────────────────────

class UserRequest(BaseModel):
    userId: str


class ChatRequest(BaseModel):
    userId: str
    message: str
    conversationHistory: Optional[list] = []


class RAGQueryRequest(BaseModel):
    userId: str
    question: str


class AgentRequest(BaseModel):
    userId: str
    question: str


# ── Chat ──────────────────────────────────────────────────────────────────────

@router.post("/chat")
async def chat(req: ChatRequest):
    """
    Conversational AI with financial context.
    Uses RAG-aware context from the user's financial data.
    """
    # First build financial context
    try:
        summary = await generate_financial_summary(req.userId)
    except Exception:
        summary = {}

    history_text = ""
    if req.conversationHistory:
        history_text = "\n".join(
            f"{m['role'].upper()}: {m['content']}"
            for m in req.conversationHistory[-6:]  # last 6 messages
        )

    prompt = f"""You are Monetra, a friendly and expert AI financial assistant.
You have access to the user's real financial data below.
Answer their question accurately. Use ₹ for amounts. Be concise and helpful.

User's Financial Context:
{summary}

Conversation History:
{history_text}

User: {req.message}
Monetra:"""

    response = await generate_text(prompt, temperature=0.4)
    return {"success": True, "response": response}


# ── Financial Insights ────────────────────────────────────────────────────────

@router.post("/financial-insights")
async def financial_insights(req: UserRequest):
    result = await generate_insights(req.userId)
    return {"success": True, **result}


# ── Report generation ─────────────────────────────────────────────────────────

@router.post("/generate-report")
async def gen_report(req: UserRequest):
    result = await generate_report(req.userId)
    return {"success": True, **result}


# ── RAG ───────────────────────────────────────────────────────────────────────

@router.post("/rag/ingest")
async def rag_ingest(req: UserRequest):
    count = await ingest_user_data(req.userId)
    return {"success": True, "documents_ingested": count}


@router.post("/rag/query")
async def rag_query(req: RAGQueryRequest):
    answer = await query_rag(req.userId, req.question)
    return {"success": True, "answer": answer}


# ── Machine Learning ──────────────────────────────────────────────────────────

@router.post("/predict-expenses")
async def predict(req: UserRequest):
    result = await predict_expenses(req.userId)
    return {"success": True, **result}


@router.post("/detect-anomalies")
async def anomalies(req: UserRequest):
    result = await detect_anomalies(req.userId)
    return {"success": True, **result}


@router.post("/cluster-spending")
async def cluster(req: UserRequest):
    result = await cluster_spending(req.userId)
    return {"success": True, **result}


@router.post("/evaluate-model")
async def evaluate(req: UserRequest):
    # Run all models and return combined evaluation
    pred_result = await predict_expenses(req.userId)
    anomaly_result = await detect_anomalies(req.userId)
    cluster_result = await cluster_spending(req.userId)
    return {
        "success": True,
        "prediction": pred_result,
        "anomaly_detection": anomaly_result,
        "clustering": cluster_result,
    }


# ── AI Agent ──────────────────────────────────────────────────────────────────

@router.post("/agent/execute")
async def agent_execute(req: AgentRequest):
    result = await execute_agent(req.userId, req.question)
    return {"success": True, **result}


# ── Statement parsing ──────────────────────────────────────────────────────────

@router.post("/statements/extract")
async def extract_statement(
    file: UploadFile = File(...),
    userId: str = Form(...),
    statementId: str = Form(...),
):
    file_bytes = await file.read()
    filename = file.filename.lower()

    if filename.endswith(".csv"):
        transactions = parse_csv(file_bytes)
    elif filename.endswith(".pdf"):
        transactions = parse_pdf(file_bytes)
    else:
        raise HTTPException(status_code=400, detail="Only CSV and PDF files supported")

    return {
        "success": True,
        "statementId": statementId,
        "transactions": transactions,
        "count": len(transactions),
    }
