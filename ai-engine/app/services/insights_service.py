"""
Generates AI-powered financial insights by combining deterministic
calculation results with an LLM narrative.
"""
from ..utils.financial_tools import generate_financial_summary
from ..services.llm_service import generate_text


async def generate_insights(user_id: str) -> dict:
    summary = await generate_financial_summary(user_id)

    # Build a structured prompt from real numbers
    comparison = summary["monthly_comparison"]
    prev = comparison[-2] if len(comparison) >= 2 else None
    curr = comparison[-1] if comparison else None

    expense_change = None
    if prev and curr and prev["expenses"] > 0:
        expense_change = ((curr["expenses"] - prev["expenses"]) / prev["expenses"]) * 100

    prompt = f"""You are Monetra, an expert AI financial advisor.
Based on the financial data below, generate 5 to 7 specific, actionable insights.
Each insight must be a separate bullet point starting with an emoji.
Base every numerical claim on the data. Do not invent figures.

Financial Data:
- Current month income: ₹{summary['current_month']['income']:,.0f}
- Current month expenses: ₹{summary['current_month']['expenses']:,.0f}
- Net savings: ₹{summary['current_month']['net_savings']:,.0f}
- Savings rate: {summary['current_month']['savings_rate']}%
- Top expense category: {summary['top_expense_category']}
- Expense change vs last month: {f"{expense_change:.1f}%" if expense_change is not None else "N/A"}
- Category breakdown: {summary['category_breakdown']}
- Budget status: {summary['budget_status']}
- Recurring transactions detected: {len(summary['recurring_transactions'])}

Generate clear, specific, and actionable insights. Use ₹ for all amounts."""

    narrative = await generate_text(prompt, temperature=0.4)

    return {
        "summary": summary["current_month"],
        "top_expense_category": summary["top_expense_category"],
        "expense_change_pct": round(expense_change, 1) if expense_change is not None else None,
        "over_budget_categories": [
            b["category"] for b in summary["budget_status"] if b.get("over_budget")
        ],
        "recurring_count": len(summary["recurring_transactions"]),
        "narrative_insights": narrative,
    }


async def generate_report(user_id: str) -> dict:
    summary = await generate_financial_summary(user_id)

    prompt = f"""Create a professional monthly financial report for a personal finance app.

Financial Data: {summary}

Include sections:
1. Executive Summary (2-3 sentences)
2. Income Analysis
3. Expense Analysis
4. Budget Performance
5. Savings Progress
6. Key Recommendations (3 bullet points)

Use ₹ for amounts. Be specific and reference actual numbers from the data."""

    report_text = await generate_text(prompt, temperature=0.3)

    return {
        "data_summary": summary,
        "report_text": report_text,
    }
