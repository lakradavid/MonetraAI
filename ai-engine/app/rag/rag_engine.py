"""
RAG pipeline for Monetra AI.

Ingestion:  financial summaries → embeddings/vectors → ChromaDB (local) or MongoDB (serverless)
Retrieval:  user query → similarity search → LLM with context
"""
import json
import os
from datetime import datetime

from ..utils.config import get_settings
from ..utils.db import get_db
from ..utils.financial_tools import generate_financial_summary, compare_monthly_spending
from ..services.llm_service import generate_text

_embedder = None
_chroma_client = None


def _use_local_chroma() -> bool:
    if os.environ.get("VERCEL"):
        return False
    try:
        import sentence_transformers  # noqa: F401
        import chromadb  # noqa: F401
        return True
    except ImportError:
        return False


def _get_embedder():
    global _embedder
    if _embedder is None:
        from sentence_transformers import SentenceTransformer
        _embedder = SentenceTransformer("all-MiniLM-L6-v2")
    return _embedder


def _get_chroma():
    global _chroma_client
    if _chroma_client is None:
        import chromadb
        from chromadb.config import Settings as ChromaSettings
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


async def _build_user_documents(user_id: str) -> tuple[list[str], list[str]]:
    summary = await generate_financial_summary(user_id)
    comparison = await compare_monthly_spending(user_id, 6)

    docs = []
    ids = []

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

    for entry in comparison:
        text = (
            f"Month {entry['year']}-{entry['month']:02d}: "
            f"income={entry['income']}, expenses={entry['expenses']}, "
            f"savings={entry['savings']}."
        )
        docs.append(text)
        ids.append(f"{user_id}_trend_{entry['year']}_{entry['month']:02d}")

    for item in summary["category_breakdown"]:
        text = (
            f"In {month_key}, {item['category']} expenses totalled "
            f"{item['total']} across {item['count']} transactions."
        )
        docs.append(text)
        ids.append(f"{user_id}_cat_{month_key}_{item['category']}")

    for b in summary["budget_status"]:
        text = (
            f"Budget for {b['category']} in {month_key}: "
            f"limit={b['limit']}, spent={b['spent']}, "
            f"remaining={b['remaining']}, "
            f"{'OVER BUDGET' if b['over_budget'] else 'within budget'}."
        )
        docs.append(text)
        ids.append(f"{user_id}_budget_{month_key}_{b['category']}")

    return docs, ids


async def ingest_user_data(user_id: str) -> int:
    """
    Builds financial summary documents for the user and stores them for retrieval.
    Returns number of documents ingested.
    """
    docs, ids = await _build_user_documents(user_id)

    if _use_local_chroma():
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

    # Serverless/cloud path: persist per-user chunks in MongoDB
    db = get_db()
    now = datetime.utcnow()
    await db.rag_documents.delete_many({"user_id": user_id})
    if docs:
        await db.rag_documents.insert_many(
            [
                {
                    "_id": doc_id,
                    "user_id": user_id,
                    "text": text,
                    "updated_at": now,
                }
                for doc_id, text in zip(ids, docs)
            ]
        )
    return len(docs)


async def query_rag(user_id: str, question: str, n_results: int = 5) -> str:
    """
    Retrieves relevant financial context and generates an LLM-grounded answer.
    """
    if _use_local_chroma():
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
    else:
        db = get_db()
        stored = await db.rag_documents.find({"user_id": user_id}).to_list(100)
        if not stored:
            return (
                "I don't have your financial data indexed yet. "
                "Please trigger data ingestion first by visiting the Financial Insights page."
            )

        docs = [d["text"] for d in stored]
        from sklearn.feature_extraction.text import TfidfVectorizer
        from sklearn.metrics.pairwise import cosine_similarity

        vectorizer = TfidfVectorizer(stop_words="english")
        matrix = vectorizer.fit_transform(docs + [question])
        sims = cosine_similarity(matrix[-1], matrix[:-1]).flatten()
        top_indices = sims.argsort()[::-1][: min(n_results, len(docs))]
        context_chunks = [docs[i] for i in top_indices]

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
