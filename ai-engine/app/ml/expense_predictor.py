"""
Machine Learning models for Monetra AI.

Models:
  - Linear Regression  — predict next month's expenses
  - Random Forest      — same prediction, compare performance
  - K-Means            — cluster spending behaviour
  - Isolation Forest   — detect unusual transactions
"""
import numpy as np
import pandas as pd
from sklearn.linear_model import LinearRegression
from sklearn.ensemble import RandomForestRegressor, IsolationForest
from sklearn.cluster import KMeans
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import train_test_split

from ..utils.financial_tools import get_all_transactions_df


MIN_MONTHS_FOR_PREDICTION = 3  # guard: refuse prediction with too little history


async def predict_expenses(user_id: str) -> dict:
    """
    Predict next month's total expenses using Linear Regression and Random Forest.
    Returns predictions, model metrics, and feature importances.
    """
    df = await get_all_transactions_df(user_id)

    if df.empty:
        return {"error": "No transaction data available for prediction."}

    expenses = df[df["transactionType"] == "expense"]
    if expenses.empty:
        return {"error": "No expense transactions found."}

    # Aggregate by month
    monthly = (
        expenses.groupby(["year", "month"])["amount"]
        .sum()
        .reset_index()
        .sort_values(["year", "month"])
        .reset_index(drop=True)
    )
    monthly["t"] = range(len(monthly))  # time index

    if len(monthly) < MIN_MONTHS_FOR_PREDICTION:
        return {
            "error": f"Need at least {MIN_MONTHS_FOR_PREDICTION} months of data for prediction. "
                     f"Currently have {len(monthly)}."
        }

    X = monthly[["t"]].values
    y = monthly["amount"].values

    # Train / test split (last month as test if enough data)
    if len(monthly) >= 5:
        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=0.2, random_state=42
        )
    else:
        X_train, X_test, y_train, y_test = X[:-1], X[-1:], y[:-1], y[-1:]

    # Linear Regression
    lr = LinearRegression()
    lr.fit(X_train, y_train)
    lr_pred_test = lr.predict(X_test)
    lr_next = float(lr.predict([[len(monthly)]])[0])

    # Random Forest
    rf = RandomForestRegressor(n_estimators=100, random_state=42)
    rf.fit(X_train, y_train)
    rf_pred_test = rf.predict(X_test)
    rf_next = float(rf.predict([[len(monthly)]])[0])

    def _metrics(y_true, y_pred, name):
        mae = mean_absolute_error(y_true, y_pred)
        rmse = np.sqrt(mean_squared_error(y_true, y_pred))
        r2 = r2_score(y_true, y_pred) if len(y_true) > 1 else None
        return {"model": name, "MAE": round(mae, 2), "RMSE": round(rmse, 2),
                "R2": round(r2, 4) if r2 is not None else "N/A"}

    lr_metrics = _metrics(y_test, lr_pred_test, "LinearRegression")
    rf_metrics = _metrics(y_test, rf_pred_test, "RandomForest")

    history = monthly.to_dict(orient="records")

    return {
        "predictions": {
            "linear_regression": max(0, round(lr_next, 2)),
            "random_forest": max(0, round(rf_next, 2)),
        },
        "metrics": [lr_metrics, rf_metrics],
        "history": [
            {"year": int(r["year"]), "month": int(r["month"]), "total": round(r["amount"], 2)}
            for r in history
        ],
        "note": "Predictions are based on historical trends and are estimates only.",
    }


async def detect_anomalies(user_id: str, contamination: float = 0.05) -> dict:
    """
    Isolation Forest anomaly detection on individual transactions.
    Returns the transactions flagged as unusual.
    """
    df = await get_all_transactions_df(user_id)
    if df.empty:
        return {"error": "No transaction data available."}

    expenses = df[df["transactionType"] == "expense"].copy()
    if len(expenses) < 10:
        return {"error": "Need at least 10 expense transactions for anomaly detection."}

    # Features: amount + day-of-month
    expenses["day"] = expenses["transactionDate"].dt.day
    features = expenses[["amount", "day"]].values

    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(features)

    iso = IsolationForest(contamination=contamination, random_state=42)
    preds = iso.fit_predict(X_scaled)
    scores = iso.decision_function(X_scaled)

    expenses = expenses.copy()
    expenses["anomaly"] = preds
    expenses["anomaly_score"] = scores

    anomalies = expenses[expenses["anomaly"] == -1].sort_values("anomaly_score")
    normal_stats = expenses[expenses["anomaly"] == 1]["amount"]

    return {
        "total_transactions": len(expenses),
        "anomalies_detected": len(anomalies),
        "anomaly_threshold": f"{contamination * 100:.0f}%",
        "normal_avg": round(float(normal_stats.mean()), 2),
        "normal_std": round(float(normal_stats.std()), 2),
        "flagged_transactions": [
            {
                "description": str(row["description"]),
                "amount": float(row["amount"]),
                "category": str(row["category"]),
                "date": row["transactionDate"].strftime("%Y-%m-%d"),
                "anomaly_score": round(float(row["anomaly_score"]), 4),
            }
            for _, row in anomalies.iterrows()
        ],
    }


async def cluster_spending(user_id: str) -> dict:
    """
    K-Means clustering on monthly category-wise spending vectors.
    Groups months by spending behaviour pattern.
    """
    df = await get_all_transactions_df(user_id)
    if df.empty:
        return {"error": "No transaction data available."}

    expenses = df[df["transactionType"] == "expense"]
    if expenses.empty:
        return {"error": "No expense data for clustering."}

    # Pivot: rows = months, cols = categories
    pivot = (
        expenses.groupby(["year", "month", "category"])["amount"]
        .sum()
        .unstack(fill_value=0)
        .reset_index()
    )

    if len(pivot) < 3:
        return {"error": "Need at least 3 months of data for clustering."}

    month_labels = [f"{int(r['year'])}-{int(r['month']):02d}" for _, r in pivot.iterrows()]
    feature_cols = [c for c in pivot.columns if c not in ("year", "month")]
    X = pivot[feature_cols].values

    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(X)

    n_clusters = min(3, len(pivot))
    km = KMeans(n_clusters=n_clusters, random_state=42, n_init=10)
    labels = km.fit_predict(X_scaled)

    cluster_groups = {}
    for label, month in zip(labels.tolist(), month_labels):
        cluster_groups.setdefault(int(label), []).append(month)

    # Describe each cluster by its dominant category
    descriptions = {}
    centers = scaler.inverse_transform(km.cluster_centers_)
    for i, center in enumerate(centers):
        dominant_idx = int(np.argmax(center))
        dominant_cat = feature_cols[dominant_idx]
        descriptions[i] = f"High {dominant_cat} spending"

    return {
        "n_clusters": n_clusters,
        "feature_categories": feature_cols,
        "clusters": [
            {
                "cluster_id": k,
                "months": v,
                "pattern": descriptions[k],
            }
            for k, v in cluster_groups.items()
        ],
        "note": "Clusters represent months with similar spending patterns.",
    }
