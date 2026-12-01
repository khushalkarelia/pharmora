# Pharmora — Master Architectural Blueprint & Development Roadmap
**Smart Medicine Information & Healthcare Management Platform**  
*Academic Level: B.Sc. IT Final-Year Capstone / Portfolio Grade*

---

## 1. Concept Evaluation & Academic Feasibility

### Strengths
1. **High Real-World Utility**: Solves genuine healthcare challenges (accidental drug-drug interactions, confusing active ingredients, expired medicine accumulation, and unreadable prescription instructions).
2. **Strict Medical Safety Boundary**: By utilizing deterministic, verified medical databases (e.g., OpenFDA, RxNorm, DailyMed schemas) rather than probabilistic generative AI, the application eliminates dangerous medical hallucinations.
3. **Viva & Technical Interview Appeal**: External examiners look for robust relational data modeling (3NF normalization), efficient database indexing, RESTful API design, and OCR pipeline implementation.

### Key Engineering Challenges & Mitigation
| Challenge | Risk | Mitigation Strategy |
| :--- | :--- | :--- |
| **Drug Interaction Complexity** | Many-to-many drug interactions can cause combinatorial database query explosions. | Pre-indexed junction tables with canonical generic drug IDs (`drug_a_id`, `drug_b_id`, `severity`, `mechanism`). |
| **OCR Quality on Curved Strips** | Blister packs produce glare and skewed fonts. | Multi-stage image pre-processing (Grayscale $\rightarrow$ Adaptive Thresholding/Otsu $\rightarrow$ Denoising) before OCR text extraction. |
| **Medical Legal Disclaimers** | Students cannot claim diagnostic or prescriptive authority. | Prominent UI disclaimers, reference citations for all medical data, and explicit safety boundaries. |

---

## 2. Innovative Non-AI Feature Suggestions

To elevate Pharmora beyond a conventional college CRUD app without using AI:

1. **Deterministic Double-Dosing Shield (Active Ingredient Conflict Detector)**
   - *Problem*: A patient takes *Crocin* (Paracetamol 500mg) for fever and *Dolo-650* (Paracetamol 650mg) for body ache, unaware both contain the same active moiety, leading to accidental hepatotoxicity.
   - *Solution*: When adding to Cabinet or checking interactions, the system flags when two distinct brands share the exact same active generic salt and calculates cumulative daily dosage.
2. **Dynamic Expiry Status & Disposal Protocol Guide**
   - *Problem*: People keep expired antibiotics and flush them down drains, causing environmental toxicity and antimicrobial resistance.
   - *Solution*: Color-coded countdown badges (Green $\rightarrow$ Yellow 30-day warning $\rightarrow$ Red Expired) with safe localized disposal guidelines based on medicine formulation (syrup vs. tablet vs. inhaler).
3. **Emergency Red-Flag Keyword Triaging Engine**
   - *Rule-based safety triage*: If a user logs side-effects containing high-risk keywords (*"anaphylaxis"*, *"chest pain"*, *"throat swelling"*, *"difficulty breathing"*), the app locks the standard screen, displays national emergency contacts (e.g., 112 / 108 in India), and instructs immediate clinical intervention.
4. **Offline PWA First-Aid & Emergency Sync**
   - Critical emergency antidote instructions and user medicine schedules cached locally via Service Workers and IndexedDB for zero-latency offline access.

---

## 3. Scope Segmentation: MVP vs. Advanced

- **MVP (Core Baseline)**:
  - Medicine Search & Structured Profiles (Brand $\leftrightarrow$ Generic $\leftrightarrow$ Strength).
  - Personal Medicine Cabinet (CRUD + 30-Day Expiry Warnings + Low-stock).
  - Deterministic Drug Interaction Matrix (Pairwise lookup with severity levels).
  - Scheduled Reminders (Morning/Afternoon/Night with taken/skip logging).
  - Trilingual Medical Dictionary (English, Hindi, Hinglish with clear phonetics).
  - Medicine Strip Packaging OCR (PaddleOCR extraction + verification card).

- **Advanced (High-Distinction Viva Features)**:
  - Multi-Drug Combination Graph Checker ($N > 2$ medicines at once).
  - Prescription OCR Structuring with manual user correction flow.
  - Side-Effect Diary with exportable clinical summary for doctor visits.
  - Brand vs. Generic Equivalent Price Comparative Calculator.
  - Modular AI Stubs (Clean REST API interfaces prepared for future model integration).

---

## 4. System Architecture

The application is structured into decoupled, modular tiers following clean architecture principles:
- **Client Tier**: React (Vite) + TypeScript + Tailwind CSS with the fixed 3D DNA Canvas frame animator.
- **API Gateway Tier**: Python FastAPI with JWT authentication and Pydantic request/response validation.
- **Service Tier**: Decoupled business logic engines (Search Engine, Pairwise Interaction Matrix, PaddleOCR Image Pipeline, Cabinet & Reminder Schedulers).
- **Data Persistence Tier**: PostgreSQL 16 relational database with ACID compliance and full-text search indexing.
- **Future AI Tier**: Clean mock/stub REST API boundaries that allow plugging in custom fine-tuned models later without rewriting any existing code.

---

## 5. Recommended Technology Stack

- **Frontend**: React (Vite) + TypeScript + Tailwind CSS (Lucide icons, Glassmorphism).
- **Backend**: Python (FastAPI) — clean asynchronous REST APIs with auto-generated Swagger documentation at `/docs`.
- **Database**: PostgreSQL 16 + SQLAlchemy 2.0 ORM + Alembic migrations.
- **OCR Engine**: PaddleOCR / RapidOCR (optimized for packaging text and runs on CPU).
- **Authentication**: JWT (JSON Web Tokens) with Passlib (bcrypt) hashing.

---

## 6. Phase-by-Phase Development Roadmap

| Phase | Title | Difficulty | Deliverable |
| :---: | :--- | :---: | :--- |
| **01** | System Architecture & Database Schema | Moderate | ER diagrams, 3NF schema, SRS documentation. |
| **02** | Frontend Shell & DNA Animation Integration | Easy | Multi-page routing, layout, background canvas. |
| **03** | Backend Foundation & Auth Service | Moderate | FastAPI setup, PostgreSQL connection, JWT signup/login. |
| **04** | Medicine Database & Advanced Search | Moderate | Full-text search, category filters, detailed specs. |
| **05** | Deterministic Drug Interaction Engine | Hard | Combinatorial pair checker, severity matrix, safety badges. |
| **06** | Personal Medicine Cabinet & Expiry Alerts | Moderate | Inventory CRUD, low-stock triggers, date calculations. |
| **07** | OCR Medicine Packaging Scanner | Hard | Image upload, text preprocessing, regex field extraction. |
| **08** | Prescription Reader & Verification Flow | Hard | Prescription OCR parser, manual correction interface. |
| **09** | Medicine Reminders & Notification System | Moderate | Schedule tracker, taken/skip logging, weekly adherence. |
| **10** | Trilingual Medical Terminology Dictionary | Easy | English, Hindi & Hinglish term lookups with phonetic cards. |
| **11** | Side-Effect Diary & Price Comparison | Moderate | Symptom logging, emergency safety triggers, generic price comparison. |
| **12** | Comprehensive Testing Suite | Moderate | Pytest unit tests, React testing, OCR validation benchmarks. |
| **13** | Deployment & Production Preparation | Moderate | Dockerization, free-tier cloud deployment (Render/Railway/Vercel). |
| **14** | Capstone Report, Viva & Defense Prep | Easy | Final documentation, PowerPoint slides, oral viva Q&A mastery. |
| **15** | *Future AI Integration (On Request)* | Advanced | Modular plug-in of custom fine-tuned medical model via API stubs. |
