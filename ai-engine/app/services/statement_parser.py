"""
Parses uploaded bank statement files (CSV or PDF) and returns
a list of raw transaction dicts for user review.
"""
import io
import re
from datetime import datetime
import pandas as pd
import pdfplumber


CATEGORY_KEYWORDS = {
    "Food": ["swiggy", "zomato", "restaurant", "cafe", "food", "grocery", "bigbasket",
             "blinkit", "dunzo", "haldiram", "dominos", "pizza", "burger", "eat"],
    "Shopping": ["amazon", "flipkart", "myntra", "ajio", "nykaa", "meesho", "shop",
                 "mart", "store", "purchase"],
    "Transportation": ["uber", "ola", "rapido", "irctc", "train", "bus", "metro",
                       "flight", "indigo", "spicejet", "petrol", "fuel"],
    "Healthcare": ["pharmacy", "hospital", "clinic", "doctor", "medicine", "apollo",
                   "health", "medplus"],
    "Entertainment": ["netflix", "hotstar", "spotify", "prime", "youtube", "zee5",
                      "movie", "pvr", "inox", "concert", "game"],
    "Utilities": ["electricity", "water", "gas", "internet", "broadband", "jio",
                  "airtel", "vi ", "bsnl", "recharge"],
    "Rent": ["rent", "landlord", "house rent", "flat rent", "pg ", "hostel"],
    "Education": ["udemy", "coursera", "school", "college", "university", "tuition",
                  "course", "book", "study"],
    "Investments": ["sip", "mutual fund", "zerodha", "groww", "nse", "bse", "stock",
                    "ppf", "nps", "gold"],
    "Salary": ["salary", "payroll", "wages", "stipend", "income credited"],
}


def auto_categorize(description: str) -> str:
    desc_lower = description.lower()
    for category, keywords in CATEGORY_KEYWORDS.items():
        if any(kw in desc_lower for kw in keywords):
            return category
    return "Other"


def _parse_amount(val) -> float:
    if pd.isna(val):
        return 0.0
    s = str(val).replace(",", "").replace("₹", "").strip()
    try:
        return abs(float(s))
    except ValueError:
        return 0.0


def _infer_type(description: str, amount_str: str) -> str:
    """Infer income vs expense from common patterns."""
    desc_lower = description.lower()
    income_keywords = ["salary", "credit", "refund", "cashback", "received", "transfer in",
                       "deposit", "interest", "reward"]
    if any(k in desc_lower for k in income_keywords):
        return "income"
    return "expense"


def parse_csv(file_bytes: bytes) -> list[dict]:
    """
    Try multiple common CSV formats used by Indian banks.
    Returns a list of raw extracted rows.
    """
    df = pd.read_csv(io.BytesIO(file_bytes), encoding="utf-8", on_bad_lines="skip")
    df.columns = [str(c).strip().lower() for c in df.columns]

    rows = []

    # Try to find date, description, and amount columns
    date_col = next((c for c in df.columns if "date" in c), None)
    desc_col = next((c for c in df.columns if any(k in c for k in ["desc", "narr", "particular", "detail", "remarks"])), None)
    # Debit / credit columns (many Indian bank formats)
    debit_col = next((c for c in df.columns if "debit" in c or "withdrawal" in c), None)
    credit_col = next((c for c in df.columns if "credit" in c or "deposit" in c), None)
    amount_col = next((c for c in df.columns if "amount" in c and c not in (debit_col, credit_col)), None)

    if not date_col or not desc_col:
        # Try first three columns as date, desc, amount
        cols = list(df.columns)
        date_col = cols[0] if len(cols) > 0 else None
        desc_col = cols[1] if len(cols) > 1 else None
        amount_col = cols[2] if len(cols) > 2 else None

    for _, row in df.iterrows():
        try:
            date_raw = str(row.get(date_col, ""))
            description = str(row.get(desc_col, "Unknown"))

            # Parse amount
            if debit_col and credit_col:
                debit = _parse_amount(row.get(debit_col))
                credit = _parse_amount(row.get(credit_col))
                if debit > 0:
                    amount = debit
                    tx_type = "expense"
                elif credit > 0:
                    amount = credit
                    tx_type = "income"
                else:
                    continue
            elif amount_col:
                amount = _parse_amount(row.get(amount_col))
                tx_type = _infer_type(description, str(row.get(amount_col, "")))
            else:
                continue

            if amount <= 0:
                continue

            # Parse date
            parsed_date = None
            for fmt in ["%d/%m/%Y", "%d-%m-%Y", "%Y-%m-%d", "%d %b %Y", "%d-%b-%Y", "%m/%d/%Y"]:
                try:
                    parsed_date = datetime.strptime(date_raw.strip(), fmt).isoformat()
                    break
                except ValueError:
                    continue

            if not parsed_date:
                continue

            rows.append({
                "description": description.strip()[:300],
                "amount": round(amount, 2),
                "transactionType": tx_type,
                "category": auto_categorize(description),
                "transactionDate": parsed_date,
                "notes": "",
            })
        except Exception:
            continue

    return rows


def parse_pdf(file_bytes: bytes) -> list[dict]:
    """
    Extract transactions from a bank statement PDF using pdfplumber.
    Handles common tabular formats.
    """
    rows = []
    with pdfplumber.open(io.BytesIO(file_bytes)) as pdf:
        for page in pdf.pages:
            tables = page.extract_tables()
            for table in tables:
                if not table or len(table) < 2:
                    continue
                # Treat first row as header
                header = [str(h).strip().lower() if h else "" for h in table[0]]
                for row in table[1:]:
                    if not row or all(c is None or str(c).strip() == "" for c in row):
                        continue
                    row_dict = dict(zip(header, row))

                    # Find date
                    date_val = next(
                        (str(v).strip() for k, v in row_dict.items()
                         if "date" in k and v), None
                    )
                    # Find description
                    desc_val = next(
                        (str(v).strip() for k, v in row_dict.items()
                         if any(kw in k for kw in ["narr", "desc", "particular", "detail"]) and v), "Unknown"
                    )
                    # Find debit/credit
                    debit_val = next(
                        (str(v).strip() for k, v in row_dict.items()
                         if "debit" in k or "withdrawal" in k and v), None
                    )
                    credit_val = next(
                        (str(v).strip() for k, v in row_dict.items()
                         if "credit" in k or "deposit" in k and v), None
                    )

                    if not date_val:
                        continue

                    # Parse date
                    parsed_date = None
                    for fmt in ["%d/%m/%Y", "%d-%m-%Y", "%Y-%m-%d", "%d %b %Y", "%d-%b-%Y"]:
                        try:
                            parsed_date = datetime.strptime(date_val, fmt).isoformat()
                            break
                        except ValueError:
                            continue
                    if not parsed_date:
                        continue

                    if debit_val:
                        amount = _parse_amount(debit_val)
                        tx_type = "expense"
                    elif credit_val:
                        amount = _parse_amount(credit_val)
                        tx_type = "income"
                    else:
                        continue

                    if amount <= 0:
                        continue

                    rows.append({
                        "description": desc_val[:300],
                        "amount": round(amount, 2),
                        "transactionType": tx_type,
                        "category": auto_categorize(desc_val),
                        "transactionDate": parsed_date,
                        "notes": "",
                    })

    return rows
