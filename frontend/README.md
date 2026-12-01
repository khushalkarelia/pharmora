# Pharmora Frontend

React 19 + TypeScript + Vite interface for **Pharmora — Smart Medicine Information & Healthcare Assistant**.

## Folder Layout
- `src/app/App.tsx` — Root application shell, auth session gate, and screen router
- `src/components/layout/` — Primary navigation (`Sidebar.tsx`)
- `src/components/common/` — Shared UI modules (`BioMedicalScrollBackground.tsx`, `CameraCaptureModal.tsx`)
- `src/components/assistant/` — Multilingual voice & chat assistant (`VoiceAssistantWidget.tsx`)
- `src/features/` — Feature modules: `auth`, `dashboard`, `medicines` (search + scanner), `interactions`, `cabinet`, `reminders`, `prescriptions`, `profile`, `settings`
- `src/services/api.ts` — REST API client & JWT token handling
- `src/utils/userProfile.ts` — Local medical profile persistence & deterministic Allergy Guard

## Commands
```bash
npm install
npm run dev      # Starts dev server on http://localhost:3000
npm run lint     # TypeScript check (tsc --noEmit)
npm run build    # Production bundle
```

From the repository root you can also run `npm run dev` to start the frontend and backend together.
