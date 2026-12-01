# GrievanceAI – AI-Powered Root Cause Intelligence & Repeat-Complaint Prevention

<p align="center">
  <img src="https://img.shields.io/badge/Project-GrievanceAI-blueviolet?style=for-the-badge" />
  <img src="https://img.shields.io/badge/Python-3.10+-blue?style=for-the-badge&logo=python" />
  <img src="https://img.shields.io/badge/FastAPI-Backend-009688?style=for-the-badge&logo=fastapi" />
  <img src="https://img.shields.io/badge/React-Frontend-61DAFB?style=for-the-badge&logo=react" />
  <img src="https://img.shields.io/badge/AI%2FML-Scikit--Learn-orange?style=for-the-badge&logo=scikitlearn" />
</p>

<p align="center">
  <b>Turning citizen complaints into intelligent insights and preventive government action.</b>
</p>

---

## About the Project

**GrievanceAI** is an AI-powered government grievance intelligence platform designed to transform traditional complaint management into a proactive, data-driven system.

Instead of simply recording and resolving complaints, GrievanceAI analyzes citizen grievances, detects duplicate and recurring issues, discovers potential root causes, identifies geographical hotspots, and recommends preventive actions to government departments.

The goal is to help government authorities move from **Reactive Complaint Resolution to Proactive Problem Prevention.**

Built for the **PromptWars × DevLinkHub – 8-Hour AI Building Challenge.**

## Key Features

### 1. Intelligent Analytics Dashboard
- Total complaints and resolution statistics.
- Repeated complaint identification.
- Department-wise complaint distribution.
- Priority and status analytics.
- Complaint trends and performance metrics.

### 2. AI-Powered Complaint Analysis
- Natural language complaint processing.
- Hindi and English complaint analysis.
- Automatic category classification.
- Department assignment suggestions.
- Priority detection and complaint summarization.

### 3. Duplicate Complaint Detection
- TF-IDF-based text vectorization.
- Cosine similarity calculation.
- Exact and near-duplicate detection.
- Recurring complaint identification.
- Similarity scores with explanations.

### 4. Root Cause Intelligence
- K-Means clustering for recurring complaint patterns.
- Identification of common complaint themes.
- Root cause hypothesis generation.
- Confidence scoring.
- Supporting complaint evidence.

### 5. Geographical Intelligence
- Interactive maps using Leaflet.
- Complaint hotspot identification.
- District-wise complaint distribution.
- Severity-based visualization.
- Department-wise geographical filtering.

### 6. AI Preventive Recommendations
- AI-generated preventive suggestions.
- Evidence-based recommendations.
- Officer approval and rejection workflow.
- Preventive action assignment.
- Action progress monitoring.

### 7. Department Management
- Department-specific dashboards.
- Complaint monitoring.
- Recommendation review.
- Officer-level action tracking.

### 8. Intervention Tracking
- Before-and-after complaint analysis.
- Preventive action monitoring.
- Complaint reduction trends.
- Intervention effectiveness metrics.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 18, Vite, Tailwind CSS |
| Backend | Python, FastAPI |
| Database | SQLite, SQLAlchemy |
| AI/ML | Scikit-learn, TF-IDF, K-Means |
| NLP | Text Processing, Cosine Similarity |
| Visualization | Recharts |
| Maps | React Leaflet, OpenStreetMap |
| API | REST API, Pydantic |
| Icons | Lucide React |

## System Architecture

```text
             CITIZEN / GOVERNMENT OFFICER
                         |
                         v
                 REACT FRONTEND
                         |
                         v
                  FASTAPI BACKEND
                         |
          +--------------+--------------+
          |              |              |
          v              v              v
     Complaint       Analytics       Authentication
     Management      Engine           Module
          |
          v
                AI / ML ENGINE
          |
     +----+----------+-----------+
     |               |           |
     v               v           v
  Duplicate       Complaint    Root Cause
  Detection       Analysis     Clustering
     |               |           |
     +---------------+-----------+
                     |
                     v
             AI RECOMMENDATIONS
                     |
                     v
              OFFICER REVIEW
                     |
                     v
             PREVENTIVE ACTIONS
                     |
                     v
              IMPACT TRACKING
```

## AI/ML Workflow

### Complaint Analysis
1. Receive complaint text.
2. Clean and normalize the text.
3. Convert text into TF-IDF vectors.
4. Identify complaint categories.
5. Suggest the responsible department.
6. Calculate priority.
7. Generate a short summary.

### Duplicate Detection
1. Collect existing complaints.
2. Generate TF-IDF representations.
3. Calculate cosine similarity.
4. Compare similarity scores against thresholds.
5. Identify exact, near-duplicate, and recurring complaints.
6. Display matching
