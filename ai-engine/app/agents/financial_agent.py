"""
AI Agent with tool calling.
Analyses the user's question, selects the right financial tools,
executes them, and generates a grounded explanation.
"""
import json
from ..utils.financial_tools import (
    get_monthly_income,
    get_monthly_expenses,
    get_category_breakdown,
    compare_monthly_spending,
    detect_recurring_transactions,
    check_budget_status,
    generate_financial_summary,
)
from ..ml.expense_predictor import predict_expenses, detect_anomalies
from ..services.llm_service import generate_text

# ── Tool registry ─────────────────────────────────────────────────────────────

TOOLS = {
    "get_monthly_income": {
        "description": "Get total income for a specific month. Params: year (int), month (int).",
        "fn": get_monthly_income,
    },
    "get_monthly_expenses": {
        "description": "Get total expenses for a specific month. Params: year (int), month (int).",
        "fn": get_monthly_expenses,
    },
    "get_category_breakdown": {
        "description": "Get expense breakdown by category for a month. Params: year, month.",
        "fn": get_category_breakdown,
    },
    "compare_monthly_spending": {
        "description": "Compare income, expenses and savings across the last N months. Params: months (int, default 3).",
        "fn": compare_monthly_spending,
    },
    "detect_recurring_transactions": {
        "description": "Find recurring transactions (subscriptions, rent, etc.).",
        "fn": detect_recurring_transactions,
    },
    "check_budget_status": {
        "description": "Check how much of each budget has been used this month.",
        "fn": check_budget_status,
    },
    "generate_financial_summary": {
        "description": "Generate a full financial summary for the current month.",
        "fn": generate_financial_summary,
    },
    "predict_expenses": {
        "description": "Predict next month's expenses using ML models.",
        "fn": predict_expenses,
    },
    "detect_anomalies": {
        "description": "Detect unusual or anomalous expense transactions.",
        "fn": detect_anomalies,
    },
}

TOOL_DESCRIPTIONS = "\n".join(
    f"- {name}: {meta['description']}" for name, meta in TOOLS.items()
)


async def _select_tools(question: str) -> list[str]:
    """Ask the LLM which tools to call for this question."""
    prompt = f"""You are a financial AI assistant routing user questions to data tools.

Available tools:
{TOOL_DESCRIPTIONS}

User question: "{question}"

Respond with a JSON array of tool names (strings) that should be called to answer this question.
Choose only the tools that are truly needed. Maximum 3 tools.
Example response: ["get_monthly_expenses", "get_category_breakdown"]
Return ONLY the JSON array, no other text."""

    response = await generate_text(prompt, temperature=0.0)
    # Strip markdown code fences if present
    text = response.strip().strip("```json").strip("```").strip()
    try:
        tools = json.loads(text)
        return [t for t in tools if t in TOOLS]
    except Exception:
        return ["generate_financial_summary"]


async def execute_agent(user_id: str, question: str) -> dict:
    """
    Full agent execution cycle:
    1. Select tools
    2. Execute tools in order
    3. Generate grounded answer
    """
    execution_log = []

    # Step 1: Tool selection
    tool_names = await _select_tools(question)
    if not tool_names:
        tool_names = ["generate_financial_summary"]

    execution_log.append({"step": "tool_selection", "tools": tool_names})

    # Step 2: Execute tools
    tool_results = {}
    for name in tool_names:
        try:
            fn = TOOLS[name]["fn"]
            result = await fn(user_id)
            tool_results[name] = result
            execution_log.append({"step": "tool_executed", "tool": name, "status": "success"})
        except Exception as e:
            tool_results[name] = {"error": str(e)}
            execution_log.append({"step": "tool_executed", "tool": name, "status": "error", "message": str(e)})

    # Step 3: Generate grounded answer
    context = json.dumps(tool_results, indent=2, default=str)

    prompt = f"""You are Monetra, a friendly and expert AI financial advisor.
Use the tool results below to answer the user's question accurately.
Never fabricate numbers. If data is missing or errored, acknowledge it.
Use ₹ for Indian Rupee amounts.

Tool Results:
{context}

User Question: {question}

Provide a clear, helpful, and specific answer. Where relevant, give actionable advice."""

    answer = await generate_text(prompt, temperature=0.3)

    return {
        "question": question,
        "tools_used": tool_names,
        "answer": answer,
        "execution_log": execution_log,
    }
