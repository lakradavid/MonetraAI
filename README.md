# Monetra AI — Understand Your Money. Predict Your Future.

A production-quality, full-stack AI-powered personal financial intelligence platform.

---

## Architecture

```
monetra-ai/
├── frontend/       React 18 + Vite + Tailwind CSS (port 5173)
├── backend/        Node.js + Express + MongoDB Atlas (port 5000)
├── ai-engine/      Python + FastAPI + LangChain + Gemini (port 8000)
└── docker-compose.yml
```

**Data flow:**
```
Browser → Express (auth, CRUD) → MongoDB Atlas
Browser → Express (AI proxy) → FastAPI AI Engine → Gemini API / ChromaDB / ML Models
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite, Tailwind CSS, Framer Motion, Recharts, Lucide React |
| Backend | Node.js, Express, JWT, bcrypt, Mongoose, Multer |
| Database | MongoDB Atlas |
| AI Engine | Python 3.11, FastAPI, Uvicorn |
| LLM | Google Gemini 1.5 Flash (OpenAI fallback) |
| RAG | LangChain, ChromaDB, Sentence Transformers (all-MiniLM-L6-v2) |
| ML | Scikit-learn, Pandas, NumPy |
| File Parsing | pdfplumber, Pandas |
| Deployment | Docker, Docker Compose |

---

## Features

### Module 1: Authentication
- JWT-based registration and login
- bcrypt password hashing
- Protected routes, session management

### Module 2: Financial Dashboard
- Real-time KPIs: income, expenses, savings, savings rate
- 6-month spending trend (area chart)
- Category distribution (pie chart)
- Recent transactions
- Budget utilization bars

### Module 3: Bank Statement Analyzer
- Upload CSV or PDF bank statements
- Python AI engine extracts transactions automatically
- Auto-categorization using keyword matching
- User review and correction before import
- Duplicate handling

### Module 4: AI Financial Assistant
- Conversational chat interface
- Three modes: Chat, Agent, RAG
- Full conversation history
- Real financial data context in every response

### Module 5: RAG Financial Intelligence
- Embeds financial summaries into ChromaDB
- Per-user vector isolation
- Semantic search over financial documents
- Grounded answers with source context

### Module 6: ML Models
- **Linear Regression** — trend-based expense prediction
- **Random Forest** — ensemble expense prediction
- **K-Means Clustering** — spending behaviour patterns
- **Isolation Forest** — anomaly/unusual transaction detection
- Full model evaluation: MAE, RMSE, R²

### Module 7: Budget Management
- Monthly category budgets
- Real-time utilization tracking
- Visual progress bars with color thresholds
- Over-budget alerts

### Module 8: AI Insights
- Deterministic calculations + LLM narrative
- 5-7 actionable insights per session
- Expense change analysis vs prior month

### Module 9: AI Agent
- 9 financial analysis tools
- LLM-based tool selection
- Execution logs shown in UI
- Never executes financial transfers

---

## Setup Instructions

### Prerequisites
- Node.js 18+
- Python 3.11+
- MongoDB Atlas account (free tier works)
- Google Gemini API key (free: [ai.google.dev](https://ai.google.dev))

### Step 1: Clone and configure

```bash
git clone <repo>
cd monetra-ai
cp .env.example .env
# Edit .env — fill in MONGODB_URI, GEMINI_API_KEY, JWT_SECRET
```

### Step 2: Install dependencies

```bash
# Windows
install.bat

# Mac/Linux
cd backend && npm install && cd ../frontend && npm install
```

### Step 3: Set up Python AI engine

```bash
cd ai-engine
python -m venv venv

# Windows
venv\Scripts\activate

# Mac/Linux
source venv/bin/activate

pip install -r requirements.txt
cp ../.env .env
```

### Step 4: Seed demo data (optional)

```bash
cd backend
npm run seed
# Creates demo@monetra.ai / Demo@1234
```

### Step 5: Start development servers

**Terminal 1 — Backend:**
```bash
cd backend
npm run dev
```

**Terminal 2 — AI Engine:**
```bash
cd ai-engine
uvicorn app.main:app --reload --port 8000
```

**Terminal 3 — Frontend:**
```bash
cd frontend
npm run dev
```

Open http://localhost:5173

---

## Docker Deployment

```bash
cp .env.example .env
# Fill in .env

docker-compose up --build
```

Services start at:
- Frontend: http://localhost:5173
- Backend: http://localhost:5000
- AI Engine: http://localhost:8000

---

## Environment Variables

| Variable | Service | Description |
|---|---|---|
| `MONGODB_URI` | Backend | MongoDB Atlas connection string |
| `JWT_SECRET` | Backend + AI Engine | Must be identical in both |
| `JWT_EXPIRES_IN` | Backend | Token lifetime (default: `7d`) |
| `AI_ENGINE_URL` | Backend | FastAPI URL (`http://localhost:8000`) |
| `GEMINI_API_KEY` | AI Engine | Google Gemini API key |
| `OPENAI_API_KEY` | AI Engine | Optional OpenAI fallback |
| `MONGODB_URI_PYTHON` | AI Engine | Same Atlas URI for ML/RAG data access |
| `CHROMA_PERSIST_DIR` | AI Engine | Directory for ChromaDB vector storage |
| `VITE_API_BASE_URL` | Frontend | Backend API base URL |

---

## API Reference

### Express (port 5000)

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register user |
| POST | `/api/auth/login` | Login |
| GET | `/api/auth/profile` | Get profile |
| PUT | `/api/auth/profile` | Update profile |
| PUT | `/api/auth/change-password` | Change password |
| GET | `/api/transactions` | List transactions (paginated, filterable) |
| POST | `/api/transactions` | Create transaction |
| PUT | `/api/transactions/:id` | Update transaction |
| DELETE | `/api/transactions/:id` | Delete transaction |
| GET | `/api/dashboard/summary` | Current month KPIs + charts |
| GET | `/api/dashboard/trends` | Multi-month trend data |
| GET | `/api/budgets` | List budgets |
| POST | `/api/budgets` | Create budget |
| PUT | `/api/budgets/:id` | Update budget |
| DELETE | `/api/budgets/:id` | Delete budget |
| GET | `/api/savings-goals` | List savings goals |
| POST | `/api/savings-goals` | Create goal |
| POST | `/api/statements/upload` | Upload bank statement |
| GET | `/api/statements` | List uploads |
| POST | `/api/statements/:id/import` | Import reviewed transactions |
| POST | `/api/ai/chat` | Chat with AI |
| POST | `/api/ai/insights` | Generate financial insights |
| POST | `/api/ai/predict` | ML expense prediction |
| POST | `/api/ai/anomalies` | Anomaly detection |
| POST | `/api/ai/cluster` | Spending clustering |
| POST | `/api/ai/agent` | AI agent execution |
| POST | `/api/ai/rag/ingest` | Ingest data to ChromaDB |
| POST | `/api/ai/rag/query` | RAG query |
| POST | `/api/ai/report` | Generate monthly report |

### FastAPI (port 8000)

All routes under `/ai/`. See `/docs` (Swagger UI at http://localhost:8000/docs).

---

## MongoDB Collections

- `users` — authentication, profile
- `transactions` — all financial records (indexed by userId + date)
- `budgets` — monthly category limits
- `savingsgoals` — savings targets
- `uploadedstatements` — file upload metadata + extracted rows
- `aiconversations` — chat history

---

## Security Design

- Passwords hashed with bcrypt (cost factor 12)
- JWT tokens stored in localStorage with 7-day expiry
- All API routes protected via `protect` middleware
- `userId` injected server-side — never trusted from client on AI proxy routes
- ChromaDB collections namespaced per userId to prevent cross-user data leakage
- File uploads restricted to CSV/PDF, max 10 MB
- Rate limiting: 200 requests per 15 minutes per IP
- Helmet.js security headers
- No API keys in frontend code

---

## Project Structure

```
monetra-ai/
├── frontend/src/
│   ├── components/layout/    AppLayout, Sidebar, Topbar
│   ├── components/ui/        StatCard, Modal, LoadingSpinner, EmptyState
│   ├── context/              AuthContext (JWT state)
│   ├── pages/                All 10 application pages
│   ├── services/api.js       Axios instance with interceptors
│   └── utils/formatters.js   Currency, date, color utilities
├── backend/src/
│   ├── controllers/          Business logic per module
│   ├── routes/               Express route definitions
│   ├── models/               Mongoose schemas
│   ├── middleware/            auth, errorHandler, validate
│   └── scripts/seedData.js   Demo data seeder
└── ai-engine/app/
    ├── api/routes.py          FastAPI endpoints
    ├── agents/                AI agent with tool calling
    ├── rag/rag_engine.py      ChromaDB ingestion and query
    ├── ml/expense_predictor.py 4 ML models
    ├── services/              LLM, insights, statement parser
    └── utils/                 Config, DB, financial tools
```

---

## Demo Account

After running `npm run seed` in the backend:

```
Email: demo@monetra.ai
Password: Demo@1234
```

This account has 6 months of realistic synthetic transaction data, budgets, and is ready for all AI features.
