# MediLens-360 🏥

> AI-powered medical prescription & report analysis system with handwriting OCR, safety verification, intelligent health assistant, and medical report insights — built for real-world healthcare workflows.

---

## ✨ Features

| Module | Description |
|---|---|
| 📄 **Prescription OCR** | Extract medicines from handwritten prescriptions using Gemini Vision AI |
| 🛡️ **Safety Analysis** | Automatic allergy detection, drug interaction checks & risk scoring |
| 📊 **Medical Reports** | Upload, analyze & summarize medical reports (blood tests, MRI, CT scans) with AI |
| 🤖 **AI Assistant** | Context-aware medical chatbot powered by RAG — references your prescriptions & reports |
| 🎙️ **Voice Input** | Speech-to-text support in the chat assistant via Web Speech API |
| 📅 **Medicine Schedule** | Auto-generated intake timings from extracted prescriptions |
| 👤 **User Profiles** | Personalized health profiles with allergies, conditions & medical history |
| ⚙️ **Settings** | Manage profile, health data, and application preferences |
| 🔐 **Authentication** | Secure JWT-based user registration and login |

---

## 🛠️ Tech Stack

### Frontend
| Technology | Version |
|---|---|
| Next.js | 16.1.6 |
| React | 19.2.3 |
| Tailwind CSS | 4.x |
| Framer Motion | 12.x |
| Lucide React | Icons |
| TypeScript | 5.x |

### Backend
| Technology | Purpose |
|---|---|
| FastAPI | REST API framework |
| SQLModel | ORM & data models |
| SQLite | Lightweight database |
| Google Gemini AI | Vision OCR, report analysis & chat |
| PyPDF2 | PDF text extraction |
| Pytesseract | Fallback OCR engine |
| python-jose + passlib | JWT auth & password hashing |

---

## 🚀 Quick Start

### Prerequisites
- **Python** 3.8+
- **Node.js** 18+
- **Google Gemini API Key** → [Get one here](https://aistudio.google.com/app/apikey)

### 1. Backend Setup
```bash
cd backend
pip install -r requirements.txt
cp .env.example .env
# Edit .env and add your GOOGLE_API_KEY
python -m uvicorn app.main:app --reload
```
> Backend runs on `http://localhost:8000` — Swagger docs at `/docs`

### 2. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
> Frontend runs on `http://localhost:3000`

---

## 📁 Project Structure

```
MediLens-360/
├── backend/                    # FastAPI server
│   ├── app/
│   │   ├── main.py             # API endpoints (auth, OCR, chat, reports)
│   │   ├── ocr_engine.py       # Gemini Vision OCR for prescriptions
│   │   ├── rag_engine.py       # RAG-based AI chatbot logic
│   │   ├── report_analyzer.py  # Medical report text extraction & AI analysis
│   │   ├── risk_analysis.py    # Drug interaction & allergy safety checks
│   │   ├── models.py           # SQLModel data models (User, Prescription, Report, etc.)
│   │   ├── database.py         # SQLite database engine & session management
│   │   └── drug_data.json      # Reference drug interaction dataset
│   └── requirements.txt
│
├── frontend/                   # Next.js application
│   ├── app/
│   │   ├── page.tsx            # Landing / login page
│   │   ├── layout.tsx          # Root layout with theme & font config
│   │   ├── globals.css         # Global styles & design tokens
│   │   └── dashboard/
│   │       ├── layout.tsx      # Dashboard shell with sidebar & auth guard
│   │       ├── page.tsx        # Dashboard overview (stats, recent activity)
│   │       ├── prescription/   # Prescription upload & OCR analysis
│   │       ├── assistant/      # AI chatbot with voice input
│   │       ├── reports/        # Medical report upload & analysis
│   │       └── settings/       # User profile & health settings
│   ├── components/
│   │   ├── dashboard/
│   │   │   └── Sidebar.tsx     # Navigation sidebar
│   │   └── ui/                 # Reusable UI primitives (Button, Card)
│   ├── context/
│   │   └── AuthContext.tsx     # Authentication state provider
│   └── lib/
│       ├── api.ts              # API base URL config
│       ├── auth.ts             # Auth helpers (login, register, token management)
│       └── utils.ts            # Utility functions
│
├── tests/                      # Test suite
├── uploads/                    # Uploaded prescription & report files
└── README.md
```

---

## 🔬 Architecture & Research Contribution

This project demonstrates a **Hybrid AI Architecture** for healthcare, combining three complementary approaches:

```
┌──────────────────────────────────────────────────────┐
│                   MediLens-360                       │
├──────────────┬──────────────────┬────────────────────┤
│  Generative  │   Rule-Based     │   RAG Pipeline     │
│     AI       │     Logic        │                    │
├──────────────┼──────────────────┼────────────────────┤
│ Gemini Vision│ Allergy matching │ Prescription +     │
│ for OCR &    │ Drug interaction │ Report context →   │
│ report       │ detection with   │ grounded AI        │
│ analysis     │ deterministic    │ medical assistant   │
│              │ safety rules     │                    │
└──────────────┴──────────────────┴────────────────────┘
```

1. **Generative AI** (Google Gemini) — handles unstructured data like handwritten prescriptions and medical reports
2. **Rule-Based Logic** — provides deterministic, auditable safety checks for drug interactions and allergies
3. **RAG (Retrieval-Augmented Generation)** — grounds the AI assistant's responses in the user's actual medical data

> This hybrid approach addresses the **reliability concerns** of pure LLM systems in healthcare applications, ensuring critical safety checks are never left to probabilistic inference alone.

---

## 📊 Data Models

| Model | Purpose |
|---|---|
| `User` | Registered user credentials |
| `UserProfile` | Health profile — name, age, allergies, conditions |
| `Prescription` | Uploaded prescriptions with extracted medicines & risk data |
| `MedicalReport` | Uploaded medical reports with OCR text & AI summary |
| `ChatSession` | Conversation sessions for the AI assistant |
| `ChatMessage` | Individual messages within chat sessions |

---

## 📝 API Highlights

| Endpoint Group | Description |
|---|---|
| `POST /register`, `POST /login` | User authentication |
| `POST /upload` | Prescription image upload & OCR analysis |
| `POST /chat` | AI assistant with RAG context |
| `POST /reports/upload` | Medical report upload & AI analysis |
| `GET /reports`, `DELETE /reports/{id}` | Report management |
| `GET /prescriptions` | Prescription history |
| `PUT /profile` | Update health profile |

> Full interactive API documentation available at `http://localhost:8000/docs` when the backend is running.

---

## 📄 License

MIT License — See [LICENSE](LICENSE) for details.
