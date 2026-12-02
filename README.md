# AI Nexus — Your World of Specialized AI

**Choose. Chat. Explore.**

AI Nexus is a full-stack multi-expert AI chatbot platform powered by **Google Gemini (`@google/genai`)**, **Express.js**, **Socket.IO**, **MongoDB + Mongoose** (local) / **Node SQLite** (development), and **React + TypeScript + Tailwind CSS**.

Each of the five AI companions features a custom animated visual identity, tailored chat theme, persistent conversation history, and strict backend-enforced topic restrictions.

---

## Specialized AI Experts

1. **StudySphere** — Academic Learning & Exam Preparation (Math, Physics, Chemistry, Biology, CS fundamentals, study techniques)
2. **CodeCraft** — Programming & Debugging (C, C++, Java, Python, JS/TS, React, Next.js, Node.js, Express, SQL/NoSQL, DSA)
3. **CareerPilot** — Career Development & Interview Preparation (Resumes, HR/technical interviews, LinkedIn, internships)
4. **IdeaForge** — Creativity & Content Generation (Project ideas, startups, storytelling, presentations, copywriting)
5. **LinguaLeap** — Language Learning & English Communication (Grammar, vocabulary, sentence correction, pronunciation, dialogues)

---

## Dual-Environment Provider Architecture (`APP_ENV`)

AI Nexus uses a clean provider abstraction layer so all chatbot logic, controllers, and frontend components stay identical across environments:

| Environment | `APP_ENV` | AI Provider | Database Provider |
| :--- | :--- | :--- | :--- |
| **Google AI Studio (Dev)** | `development` | `DevStudioAIProvider` (uses platform-injected `GEMINI_API_KEY`) | `DevSqliteDatabaseProvider` (isolated server-side `node:sqlite` in `.dev-data/`, or `MongoDatabaseProvider` if `MONGODB_URI` is provided) |
| **Local VS Code** | `local` | `LocalGeminiAIProvider` (uses `GEMINI_API_KEY` from `.env`) | `MongoDatabaseProvider` (connects to MongoDB via `MONGODB_URI` and Mongoose models) |

### Export Compatibility & Notes
- `DevSqliteDatabaseProvider` exists strictly as a server-side development adapter inside Google AI Studio so you can test registration, login, streaming chats, settings, and analytics without entering personal database credentials.
- It is **never** browser `localStorage` and **never** required in production/local VS Code setups: setting `APP_ENV=local` and `MONGODB_URI` in `.env` automatically switches the backend to `MongoDatabaseProvider` (`server/models/User.ts` and `server/models/Conversation.ts`).

---

## Local Development Setup (VS Code)

### 1. Prerequisites

- Node.js **v22+**
- MongoDB (local MongoDB Community Server or MongoDB Atlas connection string)
- Google Gemini API key

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

Fill in your local credentials in `.env`:

```env
APP_ENV=local

GEMINI_API_KEY=your_gemini_api_key
MONGODB_URI=mongodb://127.0.0.1:27017/ai_nexus

JWT_SECRET=your_random_long_secret_string_at_least_32_chars
JWT_EXPIRES_IN=1d
ADMIN_SETUP_PASSCODE=your_optional_admin_passcode

PORT=3000
CLIENT_URL=http://localhost:3000
APP_URL=http://localhost:3000
```

> **Note:** Never commit `.env` to version control. If `GEMINI_API_KEY` or `MONGODB_URI` is missing in `local` mode, AI Nexus displays a clear configuration notice rather than generating simulated data or responses.

### 4. Start the Application Locally

Start the full-stack server (Express API + Socket.IO + Vite React frontend):

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

To run a production build locally:

```bash
npm run build
npm start
```

---

## Project Structure

```text
ai-nexus/
├── server.ts                         # Express + Socket.IO + Vite full-stack entry point
├── server/
│   ├── config/
│   │   ├── chatbots.ts               # 5 AI expert definitions & strict system prompts
│   │   ├── db.ts                     # Delegates DB lifecycle to active IDatabaseProvider
│   │   └── env.ts                    # Central APP_ENV & provider resolution
│   ├── providers/
│   │   ├── ai/
│   │   │   ├── AIProvider.ts         # AI service interface
│   │   │   ├── DevStudioAIProvider.ts# Google AI Studio dev AI adapter
│   │   │   ├── LocalGeminiAIProvider.ts # Local .env Gemini API adapter
│   │   │   ├── geminiCore.ts         # Shared @google/genai streaming & classifier
│   │   │   └── index.ts              # Environment-based AI provider selector
│   │   └── db/
│   │       ├── DatabaseProvider.ts   # Database service interface & DTOs
│   │       ├── DevSqliteDatabaseProvider.ts # Server-side node:sqlite dev adapter
│   │       ├── MongoDatabaseProvider.ts     # Mongoose + MongoDB local adapter
│   │       └── index.ts              # Environment-based DB provider selector
│   ├── models/                       # Mongoose schemas (User, Conversation)
│   ├── controllers/                  # Provider-agnostic route handlers
│   ├── middleware/                   # JWT auth, RBAC, DB readiness checks
│   ├── routes/                       # Rate-limited REST + SSE API router
│   ├── services/                     # Gemini & Socket.IO services
│   └── validators/                   # Zod request validation schemas
├── src/
│   ├── components/
│   ├── context/AuthContext.tsx
│   ├── pages/
│   ├── services/api.ts
│   └── types/index.ts
├── .env.example
└── package.json
```
