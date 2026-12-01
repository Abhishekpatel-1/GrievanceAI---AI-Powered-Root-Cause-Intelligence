# GrievanceAI – AI-Powered Root Cause Intelligence & Repeat-Complaint Prevention

> **PromptWars × DevLinkHub 8-Hour AI Building Challenge**

GrievanceAI is an intelligent government grievance management platform that goes beyond complaint tracking. It uses AI/ML to analyze citizen complaints, discover recurring patterns, identify root causes, and recommend preventive actions to government departments.

![Status](https://img.shields.io/badge/Status-Demo-blue)
![Python](https://img.shields.io/badge/Python-3.10+-green)
![React](https://img.shields.io/badge/React-18-blue)
![FastAPI](https://img.shields.io/badge/FastAPI-0.104-teal)

---

## 🎯 Key Features

### 1. Intelligent Dashboard
- Real-time KPIs: total complaints, repeated complaints, root causes, high-priority areas
- Department-wise complaint distribution charts
- Complaint trends over time
- Status and priority distribution analytics

### 2. AI Complaint Analysis
- Natural language complaint classification (Hindi & English)
- Automatic category detection and department assignment
- Priority scoring based on content analysis
- AI-generated summaries

### 3. Duplicate & Repeat Detection
- Semantic similarity using TF-IDF and cosine similarity
- Exact, near-duplicate, and recurring complaint identification
- Similarity scores with explanations

### 4. Root Cause Intelligence Engine ⭐
- NLP-powered complaint clustering (K-Means)
- Automated root cause hypothesis generation
- Confidence scoring and evidence linking
- Clear distinction between AI hypotheses and verified causes

### 5. Geographical Intelligence
- Interactive Leaflet map with complaint hotspots
- District-wise complaint density visualization
- Severity-based color coding
- Department-wise geographic filtering

### 6. AI Preventive Recommendations
- Actionable recommendations per root cause
- Evidence-based reasoning
- Officer accept/reject workflow
- Human review required for all suggestions

### 7. Department Officer Dashboard
- Department-specific views
- Recommendation review and action assignment
- Preventive action tracking

### 8. Intervention Tracking
- Before/after complaint metrics
- Action completion monitoring
- Effectiveness measurement with appropriate disclaimers

---

## 🛠 Technology Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | React 18, Vite, Tailwind CSS, Recharts, React Leaflet, Lucide Icons |
| **Backend** | Python FastAPI, Pydantic, SQLAlchemy |
| **Database** | SQLite (PostgreSQL-ready) |
| **AI/ML** | Scikit-learn (TF-IDF, K-Means, Cosine Similarity), NLP |
| **Map** | Leaflet.js with OpenStreetMap |

---

## 🚀 Quick Start

### Prerequisites
- Python 3.10+
- Node.js 18+
- npm or yarn

### Backend Setup

```bash
cd backend

# Create virtual environment
python -m venv venv

# Activate virtual environment
# Windows:
venv\Scripts\activate
# macOS/Linux:
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Start the server (auto-seeds demo data on first run)
uvicorn main:app --reload --port 8000
```

The API will be available at `http://localhost:8000`
API docs at `http://localhost:8000/docs`

### Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Start development server
npm run dev
```

The app will be available at `http://localhost:5173`

---

## 🔐 Demo Credentials

| Username | Password | Role |
|----------|----------|------|
| `admin` | `admin123` | Administrator |
| `officer` | `officer123` | Department Officer |
| `analyst` | `analyst123` | Data Analyst |

---

## 📁 Project Structure

```
PROMPTWARS/
├── backend/
│   ├── main.py                 # FastAPI application entry point
│   ├── database.py             # Database configuration
│   ├── models.py               # SQLAlchemy models
│   ├── schemas.py              # Pydantic schemas
│   ├── seed_data.py            # Demo data generator
│   ├── requirements.txt        # Python dependencies
│   ├── routers/
│   │   ├── auth.py             # Authentication endpoints
│   │   ├── complaints.py       # Complaint CRUD endpoints
│   │   ├── ai_analysis.py      # AI analysis endpoints
│   │   ├── analytics.py        # Dashboard analytics
│   │   ├── recommendations.py  # AI recommendations
│   │   └── interventions.py    # Intervention tracking
│   └── services/
│       └── ai_engine.py        # Core AI/ML engine
├── frontend/
│   ├── package.json
│   ├── vite.config.js
│   ├── tailwind.config.js
│   ├── index.html
│   └── src/
│       ├── main.jsx
│       ├── App.jsx
│       ├── index.css
│       ├── api/
│       │   └── index.js        # API client with fallbacks
│       ├── components/
│       │   ├── Layout.jsx      # Sidebar + main layout
│       │   ├── KPICard.jsx     # Reusable KPI card
│       │   ├── ComplaintCard.jsx
│       │   └── SimilarityBadge.jsx
│       └── pages/
│           ├── Login.jsx
│           ├── Dashboard.jsx
│           ├── ComplaintAnalysis.jsx
│           ├── ComplaintExplorer.jsx
│           ├── RootCauseIntelligence.jsx
│           ├── GeographicalAnalytics.jsx
│           ├── AIRecommendations.jsx
│           ├── DepartmentManagement.jsx
│           └── InterventionTracking.jsx
└── README.md
```

---

## 📡 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/login` | User login |
| GET | `/api/auth/me` | Get current user |
| POST | `/api/complaints` | Submit complaint |
| GET | `/api/complaints` | List complaints |
| GET | `/api/complaints/{id}` | Get complaint details |
| POST | `/api/ai/analyze` | AI complaint analysis |
| POST | `/api/ai/detect-duplicates` | Detect duplicate complaints |
| GET | `/api/ai/root-causes` | List root cause clusters |
| POST | `/api/ai/discover-root-causes` | Trigger root cause discovery |
| GET | `/api/analytics/dashboard` | Dashboard KPIs |
| GET | `/api/analytics/trends` | Complaint trends |
| GET | `/api/analytics/hotspots` | Geographic hotspots |
| GET | `/api/analytics/departments` | Department statistics |
| GET | `/api/recommendations` | List recommendations |
| POST | `/api/recommendations/{id}/feedback` | Submit feedback |
| POST | `/api/actions` | Create preventive action |
| GET | `/api/actions` | List actions |
| PUT | `/api/actions/{id}` | Update action status |
| GET | `/api/interventions` | Intervention tracking |
| GET | `/api/interventions/metrics` | Intervention metrics |

Full API documentation available at `http://localhost:8000/docs` (Swagger UI)

---

## 🤖 AI/ML Pipeline

### Complaint Analysis
1. **Text Preprocessing**: Clean and normalize complaint text
2. **TF-IDF Vectorization**: Convert text to numerical features
3. **Category Classification**: Classify into predefined categories using keyword matching and similarity
4. **Priority Assignment**: Rule-based priority scoring from content analysis
5. **Summary Generation**: Extract key information for quick review

### Duplicate Detection
1. **TF-IDF Vectorization**: Vectorize all complaint texts
2. **Cosine Similarity**: Compute pairwise similarity scores
3. **Threshold Classification**: Exact (>85%), Near (60-85%), Recurring (40-60% + same location)
4. **Explanation Generation**: Explain why complaints are considered similar

### Root Cause Discovery
1. **Corpus Construction**: Aggregate all complaints per category
2. **TF-IDF Feature Extraction**: Extract important terms
3. **K-Means Clustering**: Group similar complaints
4. **Cluster Analysis**: Identify common themes per cluster
5. **Hypothesis Generation**: Generate root cause hypotheses with confidence scores
6. **Evidence Linking**: Link supporting complaints to each hypothesis

---

## ⚠️ Important Disclaimers

- **Demo Data**: All complaint data in this application is **synthetic** and generated for demonstration purposes only. It does not represent real government data or actual citizen complaints.
- **AI Suggestions**: All AI-generated analyses, root causes, and recommendations are **suggestions requiring human review**. They should not be automatically acted upon without officer verification.
- **Privacy**: The system is designed to protect complainant identities. All personal identifiers are hashed.
- **Causation**: Intervention effectiveness metrics show correlation, not necessarily causation. Multiple factors may contribute to complaint reductions.

---

## 🏗 Deployment

### Production Build

```bash
# Frontend
cd frontend
npm run build
# Output in frontend/dist/

# Backend
cd backend
uvicorn main:app --host 0.0.0.0 --port 8000
```

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `DATABASE_URL` | `sqlite:///./grievance.db` | Database connection string |
| `SECRET_KEY` | `grievance-ai-secret-key` | JWT secret key |
| `CORS_ORIGINS` | `http://localhost:5173` | Allowed CORS origins |

---

## 📄 License

Built for the PromptWars × DevLinkHub 8-Hour AI Building Challenge.

---

## 👥 Team

Built with ❤️ using AI-assisted development.
#   G r i e v a n c e A I - - - A I - P o w e r e d - R o o t - C a u s e - I n t e l l i g e n c e  
 #   G r i e v a n c e A I - - - A I - P o w e r e d - R o o t - C a u s e - I n t e l l i g e n c e  
 