"""
RAG pipeline for Monetra AI.

Ingestion:  financial summaries → embeddings → ChromaDB (per-user collection)
Retrieval:  user query → embed → similarity search → LLM with context
"""
import json
from datetime import datetime
from sentence_transformers import SentenceTransformer
import chromadb
from chromadb.config import Settings as ChromaSettings

from ..utils.config import get_settings
from ..utils.financial_tools import generate_financial_summary, compare_monthly_spending
from ..services.llm_service import generate_text

_embedder: SentenceTransformer | None = None
_chroma_client: chromadb.PersistentClient | None = None


def _get_embedder() -> SentenceTransformer:
    global _embedder
    if _embedder is None:
        _embedder = SentenceTransformer("all-MiniLM-L6-v2")
    return _embedder


def _get_chroma() -> chromadb.PersistentClient:
    global _chroma_client
    if _chroma_client is None:
        settings = get_settings()
        _chroma_client = chromadb.PersistentClient(
            path=settings.chroma_persist_dir,
            settings=ChromaSettings(anonymized_telemetry=False),
        )
    return _chroma_client


def _collection_name(user_id: str) -> str:
    # Sanitise — ChromaDB requires [a-zA-Z0-9_-] and length 3-63
    safe = "u_" + user_id.replace("-", "")[:48]
    return safe


async def ingest_user_data(user_id: str) -> int:
    """
    Builds financial summary documents for the user and upserts into ChromaDB.
    Returns number of documents ingested.
    """
    summary = await generate_financial_summary(user_id)
    comparison = await compare_monthly_spending(user_id, 6)

    docs = []
    ids = []

    # Current month summary document
    now = datetime.utcnow()
    month_key = f"{now.year}-{now.month:02d}"

    summary_text = (
        f"Financial summary for {month_key}. "
        f"Total income: {summary['current_month']['income']}. "
        f"Total expenses: {summary['current_month']['expenses']}. "
        f"Net savings: {summary['current_month']['net_savings']}. "
        f"Savings rate: {summary['current_month']['savings_rate']}%. "
        f"Top expense category: {summary['top_expense_category']}. "
        f"Category breakdown: {json.dumps(summary['category_breakdown'])}."
    )
    docs.append(summary_text)
    ids.append(f"{user_id}_summary_{month_key}")

    # Monthly comparison documents
    for entry in comparison:
        text = (
            f"Month {entry['year']}-{entry['month']:02d}: "
            f"income={entry['income']}, expenses={entry['expenses']}, "
            f"savings={entry['savings']}."
        )
        docs.append(text)
        ids.append(f"{user_id}_trend_{entry['year']}_{entry['month']:02d}")

    # Category breakdown as individual docs
    for item in summary["category_breakdown"]:
        text = (
            f"In {month_key}, {item['category']} expenses totalled "
            f"{item['total']} across {item['count']} transactions."
        )
        docs.append(text)
        ids.append(f"{user_id}_cat_{month_key}_{item['category']}")

    # Budget status docs
    for b in summary["budget_status"]:
        text = (
            f"Budget for {b['category']} in {month_key}: "
            f"limit={b['limit']}, spent={b['spent']}, "
            f"remaining={b['remaining']}, "
            f"{'OVER BUDGET' if b['over_budget'] else 'within budget'}."
        )
        docs.append(text)
        ids.append(f"{user_id}_budget_{month_key}_{b['category']}")

    # Embed and upsert
    embedder = _get_embedder()
    embeddings = embedder.encode(docs).tolist()

    client = _get_chroma()
    col = client.get_or_create_collection(
        name=_collection_name(user_id),
        metadata={"hnsw:space": "cosine"},
    )
    col.upsert(
        ids=ids,
        documents=docs,
        embeddings=embeddings,
        metadatas=[{"user_id": user_id, "type": "financial"} for _ in docs],
    )

    return len(docs)


async def query_rag(user_id: str, question: str, n_results: int = 5) -> str:
    """
    Retrieves relevant financial context from ChromaDB and generates an
    LLM-grounded answer.
    """
    embedder = _get_embedder()
    q_embedding = embedder.encode([question]).tolist()

    client = _get_chroma()
    col_name = _collection_name(user_id)

    try:
        col = client.get_collection(col_name)
    except Exception:
        return (
            "I don't have your financial data indexed yet. "
            "Please trigger data ingestion first by visiting the Financial Insights page."
        )

    results = col.query(
        query_embeddings=q_embedding,
        n_results=min(n_results, col.count()),
        where={"user_id": user_id},  # strict user isolation
    )

    if not results["documents"] or not results["documents"][0]:
        return "No relevant financial data found for this question."

    context_chunks = results["documents"][0]
    context = "\n".join(context_chunks)

    prompt = f"""You are Monetra, an expert AI financial assistant.
Use ONLY the financial data provided below to answer the user's question.
If the data does not contain enough information to answer, say so clearly.
Never invent numbers or financial facts.

--- FINANCIAL DATA ---
{context}
--- END DATA ---

User question: {question}

Provide a clear, concise, and helpful answer. Use ₹ for currency amounts.
If you quote a number, it must come directly from the data above."""

    return await generate_text(prompt, temperature=0.2)
