# Pharmora — Smart Medicine Information & Healthcare Assistant

Full-stack healthcare management platform built with **React + TypeScript + Tailwind CSS** and **Python FastAPI + SQLAlchemy (SQLite)**.

## Project Structure

```text
pharmora/
├── package.json              # Root scripts (dev, build, lint, clean)
├── .env.example              # Shared environment template
├── .gitignore
├── scripts/
│   ├── dev.mjs               # Runs backend + frontend together
│   └── clean.mjs             # Removes build output & caches
│
├── backend/                  # FastAPI REST API & deterministic clinical engine
│   ├── app/
│   │   ├── api/
│   │   │   ├── deps.py       # Shared auth dependency (JWT → current user)
│   │   │   └── v1/
│   │   │       ├── router.py # Aggregates all route modules
│   │   │       └── endpoints/# Auth, medicines, interactions, cabinet, reminders, scanner, voice
│   │   ├── core/             # Config, database engine, JWT & password security
│   │   ├── models/           # SQLAlchemy ORM models
│   │   ├── schemas/          # Pydantic request/response schemas
│   │   ├── seed/             # Initial verified medicine & interaction data
│   │   ├── services/         # OCR parser, multilingual dictionary, medical reference fallback
│   │   └── main.py           # FastAPI entry point
│   ├── pharmora.db           # SQLite database (auto-created/seeded on startup)
│   └── requirements.txt
│
├── frontend/                 # React + TypeScript + Vite SPA
│   ├── src/
│   │   ├── app/
│   │   │   └── App.tsx       # Root app shell & screen routing
│   │   ├── components/
│   │   │   ├── assistant/    # Multilingual Voice Assistant widget
│   │   │   ├── common/       # Biomedical scroll canvas & live camera modal
│   │   │   └── layout/       # Navigation sidebar
│   │   ├── features/
│   │   │   ├── auth/         # Login & registration
│   │   │   ├── cabinet/      # Personal medicine cabinet
│   │   │   ├── dashboard/    # Home dashboard
│   │   │   ├── interactions/ # Drug interaction checker
│   │   │   ├── medicines/    # Search & scanner
│   │   │   ├── prescriptions/# Prescription reader
│   │   │   ├── profile/      # Patient profile
│   │   │   ├── reminders/    # Dose reminders
│   │   │   └── settings/     # App settings
│   │   ├── services/         # Typed API client & session storage
│   │   ├── utils/            # Profile storage & Allergy Guard
│   │   ├── index.css
│   │   └── main.tsx
│   ├── index.html
│   └── package.json
│
└── docs/
    └── ARCHITECTURE.md       # System architecture & feature blueprint
```

## Running Locally

### Quick start (both services)
```powershell
npm run install:all   # Install frontend deps + backend requirements
npm run dev           # Backend on :8000 and frontend on :3000
```
- Frontend: `http://localhost:3000/`
- API docs: `http://localhost:8000/docs`

### Individual services
```powershell
npm run dev:backend   # FastAPI on port 8000
npm run dev:frontend  # Vite on port 3000
```

### Other root scripts
```powershell
npm run build   # Production frontend bundle
npm run lint    # TypeScript type check
npm run clean   # Remove dist output and __pycache__ folders
```
