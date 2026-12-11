"""
Pure financial calculation tools used by both the AI agent and insights engine.
All functions are async and scoped strictly to a single userId.
"""
from datetime import datetime, date
from bson import ObjectId
from .db import get_db


def _user_id(uid: str):
    return ObjectId(uid)


def _month_range(year: int, month: int):
    start = datetime(year, month, 1)
    if month == 12:
        end = datetime(year + 1, 1, 1)
    else:
        end = datetime(year, month + 1, 1)
    return start, end


async def get_monthly_income(user_id: str, year: int = None, month: int = None) -> dict:
    now = datetime.utcnow()
    year = year or now.year
    month = month or now.month
    start, end = _month_range(year, month)
    db = get_db()
    pipeline = [
        {"$match": {
            "userId": _user_id(user_id),
            "transactionType": "income",
            "transactionDate": {"$gte": start, "$lt": end},
        }},
        {"$group": {"_id": None, "total": {"$sum": "$amount"}}},
    ]
    result = await db.transactions.aggregate(pipeline).to_list(1)
    return {"year": year, "month": month, "total_income": result[0]["total"] if result else 0}


async def get_monthly_expenses(user_id: str, year: int = None, month: int = None) -> dict:
    now = datetime.utcnow()
    year = year or now.year
    month = month or now.month
    start, end = _month_range(year, month)
    db = get_db()
    pipeline = [
        {"$match": {
            "userId": _user_id(user_id),
            "transactionType": "expense",
            "transactionDate": {"$gte": start, "$lt": end},
        }},
        {"$group": {"_id": None, "total": {"$sum": "$amount"}}},
    ]
    result = await db.transactions.aggregate(pipeline).to_list(1)
    return {"year": year, "month": month, "total_expenses": result[0]["total"] if result else 0}


async def get_category_breakdown(user_id: str, year: int = None, month: int = None) -> list:
    now = datetime.utcnow()
    year = year or now.year
    month = month or now.month
    start, end = _month_range(year, month)
    db = get_db()
    pipeline = [
        {"$match": {
            "userId": _user_id(user_id),
            "transactionType": "expense",
            "transactionDate": {"$gte": start, "$lt": end},
        }},
        {"$group": {"_id": "$category", "total": {"$sum": "$amount"}, "count": {"$sum": 1}}},
        {"$sort": {"total": -1}},
    ]
    result = await db.transactions.aggregate(pipeline).to_list(50)
    return [{"category": r["_id"], "total": r["total"], "count": r["count"]} for r in result]


async def compare_monthly_spending(user_id: str, months: int = 3) -> list:
    now = datetime.utcnow()
    db = get_db()
    out = []
    for i in range(months - 1, -1, -1):
        # Walk backwards
        m = now.month - i
        y = now.year
        while m <= 0:
            m += 12
            y -= 1
        inc = await get_monthly_income(user_id, y, m)
        exp = await get_monthly_expenses(user_id, y, m)
        out.append({
            "year": y,
            "month": m,
            "income": inc["total_income"],
            "expenses": exp["total_expenses"],
            "savings": inc["total_income"] - exp["total_expenses"],
        })
    return out


async def detect_recurring_transactions(user_id: str) -> list:
    db = get_db()
    # Find transactions that appear in 3+ months with same description
    pipeline = [
        {"$match": {"userId": _user_id(user_id)}},
        {"$group": {
            "_id": {
                "desc": "$description",
                "type": "$transactionType",
            },
            "count": {"$sum": 1},
            "totalAmount": {"$sum": "$amount"},
            "avgAmount": {"$avg": "$amount"},
            "months": {"$addToSet": {"$month": "$transactionDate"}},
        }},
        {"$match": {"count": {"$gte": 3}}},
        {"$sort": {"count": -1}},
        {"$limit": 15},
    ]
    result = await db.transactions.aggregate(pipeline).to_list(15)
    return [
        {
            "description": r["_id"]["desc"],
            "type": r["_id"]["type"],
            "occurrences": r["count"],
            "avg_amount": round(r["avgAmount"], 2),
        }
        for r in result
    ]


async def check_budget_status(user_id: str, year: int = None, month: int = None) -> list:
    now = datetime.utcnow()
    year = year or now.year
    month = month or now.month
    db = get_db()
    budgets = await db.budgets.find(
        {"userId": _user_id(user_id), "month": month, "year": year}
    ).to_list(50)

    result = []
    for b in budgets:
        breakdown = await get_category_breakdown(user_id, year, month)
        spent = next((x["total"] for x in breakdown if x["category"] == b["category"]), 0)
        pct = (spent / b["monthlyLimit"] * 100) if b["monthlyLimit"] > 0 else 0
        result.append({
            "category": b["category"],
            "limit": b["monthlyLimit"],
            "spent": spent,
            "remaining": b["monthlyLimit"] - spent,
            "percentage": round(pct, 1),
            "over_budget": spent > b["monthlyLimit"],
        })
    return result


async def get_all_transactions_df(user_id: str):
    """Return all transactions as a pandas DataFrame for ML."""
    import pandas as pd
    db = get_db()
    docs = await db.transactions.find({"userId": _user_id(user_id)}).to_list(None)
    if not docs:
        return pd.DataFrame()
    df = pd.DataFrame(docs)
    df["transactionDate"] = pd.to_datetime(df["transactionDate"])
    df["year"] = df["transactionDate"].dt.year
    df["month"] = df["transactionDate"].dt.month
    df["amount"] = pd.to_numeric(df["amount"], errors="coerce").fillna(0)
    return df


async def generate_financial_summary(user_id: str) -> dict:
    """High-level summary for the current month — used in LLM context."""
    income = await get_monthly_income(user_id)
    expenses = await get_monthly_expenses(user_id)
    breakdown = await get_category_breakdown(user_id)
    budgets = await check_budget_status(user_id)
    comparison = await compare_monthly_spending(user_id, 3)
    recurring = await detect_recurring_transactions(user_id)

    total_income = income["total_income"]
    total_expenses = expenses["total_expenses"]
    net_savings = total_income - total_expenses
    savings_rate = (net_savings / total_income * 100) if total_income > 0 else 0

    return {
        "current_month": {
            "income": total_income,
            "expenses": total_expenses,
            "net_savings": net_savings,
            "savings_rate": round(savings_rate, 1),
        },
        "category_breakdown": breakdown,
        "budget_status": budgets,
        "monthly_comparison": comparison,
        "recurring_transactions": recurring,
        "top_expense_category": breakdown[0]["category"] if breakdown else "N/A",
    }
