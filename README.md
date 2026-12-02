# AI Nexus — Your World of Specialized AI

**Choose. Chat. Explore.**

AI Nexus is a full-stack multi-expert AI chatbot platform built to bring different AI assistance experiences into one application. Instead of using one generic chatbot for every task, AI Nexus provides five specialized AI companions for academic learning, programming, career development, creativity, and language learning.

Each assistant has its own identity, domain-focused instructions, chat experience, and conversation history.

The project combines a React and TypeScript frontend with an Express.js backend, Google Gemini API integration, MongoDB persistence, and secure user authentication.


## Table of Contents

- [Project Overview](#project-overview)
- [Screenshots](#screenshots)
- [Specialized AI Experts](#specialized-ai-experts)
- [Key Features](#key-features)
- [Research Work](#research-work)
- [Existing Platform Review](#existing-platform-review)
- [Research Findings](#research-findings)
- [System Architecture](#system-architecture)
- [Technology Stack](#technology-stack)
- [Application Workflow](#application-workflow)
- [Database Design](#database-design)
- [Functional Requirements](#functional-requirements)
- [Non-Functional Requirements](#non-functional-requirements)
- [Project Structure](#project-structure)
- [Installation and Setup](#installation-and-setup)
- [Environment Variables](#environment-variables)
- [Running the Application](#running-the-application)
- [API Overview](#api-overview)
- [Security and Privacy](#security-and-privacy)
- [Testing and Verification](#testing-and-verification)
- [Known Limitations](#known-limitations)
- [Future Scope](#future-scope)
- [References](#references)
- [Author](#author)

---

## Project Overview

AI Nexus was designed around a simple idea: different tasks benefit from different kinds of assistance.

A student preparing for an examination may need a step-by-step explanation, while a developer debugging code needs technical reasoning and a career-focused user may need help preparing for interviews.

AI Nexus organizes these use cases into dedicated chatbot experiences.

The application provides:

- Five specialized AI assistants
- User registration and authentication
- Personalized chatbot preferences
- Real-time chat responses
- Persistent conversation history
- Conversation search and management
- Favorite chatbot selection
- User settings and profile management
- Analytics and usage insights
- Backend-enforced chatbot topic boundaries

The project is built as a full-stack application rather than a static chatbot interface. User accounts, preferences, and conversations are managed through the backend and stored using the configured database provider.

## Screenshots

The following screenshots are organized under the `screenshots/` directory.

Create a folder named `screenshots` in the project root and add the images using the filenames shown below.

### Landing Page

The public landing page introduces AI Nexus, its specialized assistants, and the main application features.

![AI Nexus Landing Page](screenshots/01-landing-page.png)

### Dashboard

The dashboard provides access to the five AI experts and allows users to continue recent conversations.

![AI Nexus Dashboard](screenshots/02-dashboard.png)

### Specialized Chatbots

Each chatbot has a dedicated identity and conversation experience.

| StudySphere | CodeCraft |
|---|---|
| ![StudySphere](screenshots/03-studysphere-chat.png) | ![CodeCraft](screenshots/04-codecraft-chat.png) |

| CareerPilot | IdeaForge |
|---|---|
| ![CareerPilot](screenshots/05-careerpilot-chat.png) | ![IdeaForge](screenshots/06-ideaforge-chat.png) |

| LinguaLeap |
|---|
| ![LinguaLeap](screenshots/07-lingualeap-chat.png) |

### Conversation Management

![AI Nexus My Chats](screenshots/08-my-chats.png)

### Favorites

![AI Nexus Favorites](screenshots/09-favorites.png)

### Analytics

![AI Nexus Analytics](screenshots/10-analytics.png)

### Settings and Profile

| Settings | Profile |
|---|---|
| ![AI Nexus Settings](screenshots/11-settings.png) | ![AI Nexus Profile](screenshots/12-profile.png) |

> Screenshots are repository assets. Add the actual captured images to the `screenshots/` folder so these previews appear on GitHub.

---

## Specialized AI Experts

AI Nexus includes five chatbot personalities, each configured for a specific domain.

### 1. StudySphere — Academic Learning

StudySphere is designed for academic learning and examination preparation.

It can assist with:

- Mathematics and problem-solving
- Physics and chemistry concepts
- Biology and computer science fundamentals
- Step-by-step explanations
- Study planning
- Exam preparation
- Concept clarification

### 2. CodeCraft — Programming and Debugging

CodeCraft focuses on software development and programming assistance.

It supports topics such as:

- C, C++, Java, Python, JavaScript, and TypeScript
- React and Next.js
- Node.js and Express.js
- SQL and NoSQL databases
- Data structures and algorithms
- Debugging and code explanation
- Programming concepts and development workflows

### 3. CareerPilot — Career Development

CareerPilot helps users prepare for professional opportunities.

Its focus includes:

- Resume improvement
- Interview preparation
- HR interview practice
- Technical interview preparation
- Internship guidance
- LinkedIn profile improvement
- Career planning and professional communication

### 4. IdeaForge — Creativity and Content

IdeaForge is intended for creative and idea-generation tasks.

It can help with:

- Project brainstorming
- Startup ideas
- Storytelling
- Presentation planning
- Content writing
- Creative concepts
- Headlines and copywriting

### 5. LinguaLeap — Language Learning

LinguaLeap focuses on language learning and communication practice.

Its intended use cases include:

- English grammar
- Vocabulary improvement
- Sentence correction
- English conversation practice
- Common expressions
- Dialogue practice
- Communication confidence

---

## Key Features

### Specialized AI Conversations

Each chatbot uses a dedicated configuration and system prompt to guide its responses toward its assigned domain.

### Real-Time Responses

AI Nexus supports streamed chat responses so users can see answers as they are generated instead of waiting for the entire response to finish.

### Persistent Chat History

Conversations are saved to the configured database and associated with the authenticated user.

Users can return to previous conversations and continue where they left off.

### Conversation Management

Users can:

- Create new conversations
- View previous chats
- Search conversation history
- Rename conversations
- Delete individual conversations
- Clear conversation history
- Continue existing conversations

### Favorites

Users can mark preferred chatbot companions as favorites for easier access.

### Personalized Settings

User preferences include:

- Dark or light theme
- Preferred chatbot
- Custom chatbot names
- Reading font size
- Feedback button preferences

### User Profile

The profile section provides access to account information and user-specific settings.

### Analytics

The application includes analytics for chatbot usage and activity.

Administrative analytics include information such as:

- Total users
- Total conversations
- Total messages
- Most-used chatbot
- Chatbot usage distribution
- Feedback statistics
- Daily activity
- Recent activity

### Topic Boundaries

Each chatbot is configured with domain-specific instructions and backend topic handling to reduce off-topic responses.

### Error Handling

The application includes error classification, retry handling, model fallback behavior, and user-facing recovery for AI service failures.

---

# Research Work

## 1. Problem Research

General-purpose AI assistants can support many tasks, but users often need to repeatedly explain the type of assistance they want.

For example:

- A student may need academic explanations.
- A developer may need debugging support.
- A job seeker may need interview preparation.
- A creator may need structured brainstorming.
- A language learner may need correction and conversation practice.

When these activities are handled through one general conversation, the user may need to repeatedly establish the context, tone, and purpose of the interaction.

AI Nexus explores a more organized approach by providing separate AI companions with predefined areas of focus.

### Problem Statement

Users need a convenient way to access different types of AI assistance without repeatedly configuring a general-purpose chatbot for each task.

The proposed solution is a multi-chatbot platform that organizes domain-focused AI interactions, preserves conversation history, and provides a consistent user experience through one authenticated application.

## 2. Research Objectives

The main objectives of the project are:

1. To create a single platform containing multiple specialized AI assistants.
2. To organize AI interactions according to user needs and task categories.
3. To provide domain-specific instructions for each chatbot.
4. To support persistent conversation history.
5. To provide secure user authentication and account-specific data.
6. To improve usability through chatbot selection, favorites, and preferences.
7. To explore a provider-based backend architecture that supports different development environments.
8. To handle AI service errors and quota limitations gracefully.

## 3. Research Questions

The project was guided by the following design questions:

- How can multiple AI assistants be organized within one application?
- How can each chatbot maintain a clear area of specialization?
- How can conversations remain available across sessions?
- How can user-specific data be separated securely?
- How can an application remain usable when an external AI provider is temporarily unavailable?
- How can the frontend and backend be structured for local development and deployment?

## 4. Research Methodology

The research and design process involved:

- Reviewing publicly available descriptions of existing AI assistance platforms
- Identifying common use cases across learning, coding, creativity, and communication
- Comparing the general purpose of existing tools with the proposed AI Nexus structure
- Mapping project requirements to frontend, backend, database, and AI components
- Selecting technologies suitable for a full-stack web application
- Reviewing authentication, persistence, and API integration requirements
- Testing the application during local development

The existing-platform review is qualitative. It is not a controlled performance benchmark, user survey, or statistical comparison.

## 5. Scope of the Project

### Included in the current application

- Multi-chatbot interface
- Five specialized chatbot configurations
- User authentication
- MongoDB persistence for local mode
- Conversation management
- Chat streaming
- User preferences
- Favorites
- Analytics
- Gemini API integration
- AI provider fallback and error handling

### Outside the current scope

- Training a custom foundation model
- Building a proprietary large language model
- Guaranteed factual accuracy of AI responses
- Unlimited API usage
- Offline AI generation without an available model
- Full enterprise-scale deployment infrastructure

---

# Existing Platform Review

The following comparison is based on the broad publicly described purpose of existing platforms. It is intended to explain the design motivation behind AI Nexus, not to claim that AI Nexus provides the same depth or resources as established products.

| Platform | Main Focus | Design Observation |
|---|---|---|
| ChatGPT | General-purpose conversational AI, learning, writing, and problem-solving | A broad assistant can support many tasks through one interface |
| GitHub Copilot | Software development and coding assistance | Coding workflows benefit from development-oriented context and tools |
| Khanmigo | AI-supported learning and tutoring | Educational assistance can be designed around learning and guided problem-solving |
| Duolingo | Language learning and communication skills | Language practice benefits from structured, repeated learning activities |
| AI Nexus | Five specialized AI chatbot experiences in one application | Separate chatbot identities can organize common user tasks within a shared platform |

### Design Positioning

AI Nexus does not attempt to replace the specialized content libraries, integrations, or mature capabilities of these platforms.

Instead, it explores a lightweight application-level approach:

- One account
- One application
- Multiple specialized chatbot identities
- Separate conversation histories
- Consistent navigation and preferences

The project demonstrates how specialization can be implemented through chatbot configuration, backend routing, and a shared conversation-management system.

---

# Research Findings

## 1. Specialization and Context

A chatbot's instructions and selected identity can help establish the intended purpose of a conversation.

AI Nexus uses separate chatbot configurations to provide a clearer interaction context for academic, coding, career, creative, and language-related tasks.

## 2. Conversation Persistence

A chatbot interface becomes more useful when users can return to previous discussions.

The project uses database-backed conversations so that chat history is not limited to the current browser session.

## 3. Separation of User Data

Authentication and user-specific database queries are important when multiple users share the same application.

AI Nexus associates conversations with user accounts and uses authenticated backend routes for protected operations.

## 4. Provider Abstraction

The AI and database providers are separated from the main application controllers.

This allows the application to use different provider implementations for Google AI Studio development and local VS Code development.

## 5. External API Reliability

AI generation depends on an external provider.

Quota exhaustion, rate limits, and temporary model unavailability can affect chat responses even when the local application is running correctly.

The application therefore includes error classification, retry limits, cooldown handling, and compatible-model fallback logic.

## 6. User Experience

A multi-chatbot application requires clear navigation and consistent interaction patterns.

The dashboard, chatbot selection, conversation history, favorites, and settings are organized to make the different assistants accessible without creating separate applications for each one.

---

# System Architecture

AI Nexus follows a provider-based full-stack architecture.

The frontend communicates with an Express backend. The backend handles authentication, chatbot selection, conversation management, database operations, and AI provider requests.

```mermaid
flowchart TD
    U[User] --> F[React Frontend]
    F --> A[Express REST API]
    F --> S[Socket.IO Connection]

    A --> AU[Authentication Middleware]
    AU --> C[Controllers]

    C --> AI[AI Provider Layer]
    C --> DB[Database Provider Layer]

    AI --> G[Google Gemini API]
    DB --> M[MongoDB Atlas]
    DB --> SQ[Development SQLite]
```

## Frontend Layer

The frontend provides:

- Landing page
- Authentication pages
- Dashboard
- Chat workspace
- Chat history
- Favorites
- Analytics
- Settings
- Profile

The frontend is built using React, TypeScript, and Tailwind CSS.

## Backend Layer

The backend is responsible for:

- Authentication and session validation
- Request validation
- Chatbot metadata
- Conversation creation and retrieval
- Message processing
- AI provider communication
- User preferences
- Analytics
- Database readiness checks
- Rate limiting

## AI Provider Layer

The AI provider abstraction separates chatbot logic from the environment-specific Gemini integration.

The shared Gemini core handles model requests, streaming, classification, and provider-level error handling.

## Database Provider Layer

The database provider abstraction allows the application to use:

- MongoDB with Mongoose in local mode
- A server-side SQLite development provider in Google AI Studio when MongoDB is not configured

The local VS Code setup uses MongoDB Atlas or a local MongoDB instance.

---

# Technology Stack

## Frontend

| Technology | Purpose |
|---|---|
| React | Component-based user interface |
| TypeScript | Type safety and maintainable application code |
| Vite | Development server and frontend build |
| Tailwind CSS | Utility-based styling |
| React Hook Form | Form management |
| Zod | Request and form validation |
| Recharts | Analytics visualizations |
| Motion | Interface animations |
| Lucide React | Icons |
| React Markdown | Markdown rendering in chat |
| Socket.IO Client | Real-time communication |

## Backend

| Technology | Purpose |
|---|---|
| Node.js | JavaScript runtime |
| Express.js | Backend API framework |
| TypeScript | Backend type safety |
| Socket.IO | Real-time communication |
| Mongoose | MongoDB object modeling |
| MongoDB | Persistent database |
| SQLite | Development database adapter |
| bcryptjs | Password hashing |
| JSON Web Token | Authentication |
| Express Rate Limit | Request rate limiting |
| Cookie Parser | Cookie handling |
| CORS | Cross-origin request configuration |
| dotenv | Environment variable loading |
| Google GenAI SDK | Gemini API integration |

---

# Application Workflow

## 1. User Registration

A new user submits registration details through the frontend.

The backend validates the request, hashes the password, creates the user record, and establishes an authenticated session.

## 2. User Login

The backend verifies the submitted credentials and issues the configured authentication token.

Protected API routes require a valid authenticated session.

## 3. Chatbot Selection

The user selects one of the five specialized chatbot companions.

The selected chatbot ID is sent to the backend with the chat request.

## 4. Message Processing

The backend validates the request, checks the authenticated user, loads the relevant conversation context, and forwards the request to the AI provider.

## 5. AI Response

The Gemini provider generates a response using the selected chatbot's configuration.

The response is streamed to the frontend when supported by the active provider and request.

## 6. Conversation Persistence

The conversation and messages are saved through the configured database provider.

The user can reopen the conversation later and continue interacting with the same chatbot.

---

# Database Design

AI Nexus currently uses two main MongoDB models.

## User Model

The User model stores account information and preferences.

| Field | Description |
|---|---|
| name | User's display name |
| email | Unique account email |
| passwordHash | Hashed password |
| profileImage | Profile image identifier |
| role | User or admin |
| favorites | Favorite chatbot IDs |
| preferences | Theme, preferred chatbot, font size, and related settings |
| createdAt | Account creation timestamp |
| updatedAt | Last update timestamp |

## Conversation Model

The Conversation model stores user conversations and their messages.

| Field | Description |
|---|---|
| userId | Owner of the conversation |
| chatbotId | Selected chatbot |
| title | Conversation title |
| messages | Array of conversation messages |
| createdAt | Conversation creation timestamp |
| updatedAt | Last update timestamp |

Each message includes:

- Role
- Content
- Timestamp
- Feedback
- Message status
- Out-of-scope indicator where applicable

Conversation records are indexed by user, chatbot, and update time to support user-specific history queries.

---

# Functional Requirements

The application is designed to support the following functional requirements.

| ID | Requirement |
|---|---|
| FR-01 | Users can register and log in |
| FR-02 | Users can access protected application pages |
| FR-03 | Users can select a specialized chatbot |
| FR-04 | Users can send messages and receive AI responses |
| FR-05 | Users can view previous conversations |
| FR-06 | Users can search, rename, and delete conversations |
| FR-07 | Users can mark chatbots as favorites |
| FR-08 | Users can update personal preferences |
| FR-09 | Users can submit message feedback |
| FR-10 | Administrators can access administrative analytics |
| FR-11 | The backend validates protected requests |
| FR-12 | Conversations remain associated with their owner |

---

# Non-Functional Requirements

## Security

The application uses authentication, password hashing, protected routes, request validation, and user-specific database access.

## Maintainability

The project separates frontend components, backend controllers, provider implementations, models, middleware, and validation schemas.

## Reliability

The application includes database readiness checks and AI provider error handling.

## Usability

The interface provides chatbot-specific navigation, conversation management, user preferences, and responsive layouts.

## Scalability

The provider abstraction and modular backend structure provide a foundation for future changes to database or AI provider implementations.

## Performance

The application uses streaming responses and frontend build optimization to improve perceived responsiveness.

---

# Project Structure

```text
AI-Nexus/
│
├── public/
│   └── Public assets
│
├── screenshots/
│   ├── 01-landing-page.png
│   ├── 02-dashboard.png
│   ├── 03-studysphere-chat.png
│   ├── 04-codecraft-chat.png
│   ├── 05-careerpilot-chat.png
│   ├── 06-ideaforge-chat.png
│   ├── 07-lingualeap-chat.png
│   ├── 08-my-chats.png
│   ├── 09-favorites.png
│   ├── 10-analytics.png
│   ├── 11-settings.png
│   └── 12-profile.png
│
├── server/
│   ├── config/
│   │   ├── chatbots.ts
│   │   ├── db.ts
│   │   └── env.ts
│   │
│   ├── providers/
│   │   ├── ai/
│   │   │   ├── AIProvider.ts
│   │   │   ├── DevStudioAIProvider.ts
│   │   │   ├── LocalGeminiAIProvider.ts
│   │   │   ├── geminiCore.ts
│   │   │   └── index.ts
│   │   │
│   │   └── db/
│   │       ├── DatabaseProvider.ts
│   │       ├── DevSqliteDatabaseProvider.ts
│   │       ├── MongoDatabaseProvider.ts
│   │       └── index.ts
│   │
│   ├── models/
│   │   ├── User.ts
│   │   └── Conversation.ts
│   │
│   ├── controllers/
│   ├── middleware/
│   ├── routes/
│   ├── services/
│   └── validators/
│
├── src/
│   ├── components/
│   ├── context/
│   │   └── AuthContext.tsx
│   ├── pages/
│   ├── services/
│   │   └── api.ts
│   └── types/
│       └── index.ts
│
├── .env.example
├── .gitignore
├── package.json
├── package-lock.json
├── server.ts
├── tsconfig.json
└── vite.config.ts
```

---

# Installation and Setup

## Prerequisites

Install the following software before running AI Nexus:

- [Node.js](https://nodejs.org/) — version 22 or later recommended
- [Visual Studio Code](https://code.visualstudio.com/)
- [Git](https://git-scm.com/)
- [MongoDB Atlas](https://www.mongodb.com/atlas) account or local MongoDB installation
- [Google AI Studio](https://aistudio.google.com/) API key

## 1. Clone the Repository

```bash
git clone https://github.com/Akarsh-ui/AI-Nexus.git
```

Move into the project directory:

```bash
cd AI-Nexus
```

## 2. Install Dependencies

```bash
npm install
```

## 3. Create the Environment File

Copy `.env.example` to `.env`.

In Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Open `.env` and fill in the required credentials.

## 4. Configure MongoDB

Create a MongoDB Atlas cluster or use a local MongoDB instance.

For MongoDB Atlas:

1. Create a database user.
2. Configure the network access list.
3. Copy the MongoDB connection string.
4. Add the connection string to `MONGODB_URI`.
5. Ensure the database user has access to the target database.

Example connection string format:

```env
MONGODB_URI=mongodb+srv://username:password@cluster-address/ai_nexus
```

Replace the placeholders with your actual connection details.

## 5. Configure Gemini API

Create a Gemini API key through Google AI Studio:

[Google AI Studio API Keys](https://aistudio.google.com/app/apikey)

Add the key to your `.env` file:

```env
GEMINI_API_KEY=your_gemini_api_key
```

The API key must remain on the backend and should never be exposed in frontend code.

---

# Environment Variables

The following variables are defined in the project's `.env.example`.

| Variable | Required | Description |
|---|---|---|
| APP_ENV | Yes | Selects the application environment |
| GEMINI_API_KEY | Yes in local mode | Gemini API authentication key |
| MONGODB_URI | Yes in local mode | MongoDB connection string |
| JWT_SECRET | Yes | Secret used for authentication tokens |
| JWT_EXPIRES_IN | No | Token expiration duration |
| ADMIN_SETUP_PASSCODE | Optional | Passcode for initial admin setup |
| PORT | No | Backend server port |
| CLIENT_URL | No | Allowed frontend origin |
| APP_URL | No | Application URL |

Example:

```env
APP_ENV=local

GEMINI_API_KEY=your_gemini_api_key
MONGODB_URI=mongodb+srv://username:password@cluster-address/ai_nexus

JWT_SECRET=your_secure_random_secret
JWT_EXPIRES_IN=1d

ADMIN_SETUP_PASSCODE=

PORT=3000
CLIENT_URL=http://localhost:3000
APP_URL=http://localhost:3000
```

Generate a secure JWT secret instead of using a sample value.

Never commit your actual `.env` file.

---

# Dual-Environment Provider Architecture

AI Nexus supports two environment configurations.

| Environment | APP_ENV | AI Provider | Database Provider |
|---|---|---|---|
| Google AI Studio development | development | DevStudioAIProvider | Development SQLite or MongoDB if configured |
| Local VS Code | local | LocalGeminiAIProvider | MongoDB with Mongoose |

## Google AI Studio Development

The development environment can use the Gemini API key injected by Google AI Studio.

When MongoDB is not configured, the application can use the server-side SQLite development provider.

## Local VS Code

For local development, use:

```env
APP_ENV=local
```

The local environment uses:

- Gemini API key from `.env`
- MongoDB connection from `.env`
- JWT authentication configuration from `.env`

The local application should use a persistent MongoDB database rather than temporary development storage.

---

# Running the Application

## Development Mode

Start the full-stack application:

```bash
npm run dev
```

The Express backend and Vite frontend run through the unified server.

Open:

[http://localhost:3000](http://localhost:3000)

## TypeScript Check

Run:

```bash
npm run lint
```

This project uses the lint script for TypeScript checking.

## Production Build

Build the frontend:

```bash
npm run build
```

## Production Start

The project includes a production start script:

```bash
npm start
```

The production server expects the frontend build to be available in the `dist` directory.

For local development on Windows, use `npm run dev`.

---

# API Overview

The backend exposes REST API routes under the `/api` prefix.

## Health and Chatbot Metadata

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Check application and provider status |
| GET | `/api/chatbots` | List chatbot metadata |
| GET | `/api/chatbots/:id` | Get chatbot details |

## Authentication

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register a new user |
| POST | `/api/auth/login` | Authenticate a user |
| POST | `/api/auth/logout` | Log out |
| GET | `/api/auth/me` | Get current user information |

## Conversations

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/conversations` | Create a conversation |
| GET | `/api/conversations` | List conversations |
| GET | `/api/conversations/:id` | Get conversation details |
| PATCH | `/api/conversations/:id` | Rename a conversation |
| DELETE | `/api/conversations/:id` | Delete a conversation |
| DELETE | `/api/conversations` | Clear all conversations |

## Chat and Messages

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/chat/:chatbotId` | Send a chatbot message |
| POST | `/api/messages/:id/feedback` | Submit message feedback |
| POST | `/api/messages/:id/regenerate` | Regenerate a message |

## Settings

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/settings` | Get user settings |
| PUT | `/api/settings` | Update user settings |

## Administration

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/admin/status` | Check admin setup status |
| POST | `/api/admin/claim` | Claim the admin role through the setup flow |
| GET | `/api/admin/analytics` | Get administrative analytics |

Protected routes require authentication.

---

# Security and Privacy

AI Nexus includes several security-related implementation measures.

## Authentication

- Passwords are hashed using bcryptjs.
- JWT-based authentication is used.
- Protected routes require a valid session.
- Authentication requests are rate-limited.

## User Data Isolation

Conversations are associated with their owner.

The backend uses authenticated user information when accessing protected conversation operations.

## Request Validation

The backend uses Zod schemas to validate incoming requests.

## Rate Limiting

Authentication and chat endpoints have rate limits to reduce excessive request activity.

## Secret Management

Private credentials are stored in environment variables.

The following values must not be committed:

- Gemini API key
- MongoDB connection string
- JWT secret
- Admin setup passcode

## AI Output

AI-generated responses may contain incorrect or incomplete information.

Users should review important academic, technical, career, and factual responses before relying on them.

---

# Testing and Verification

The project includes development checks for TypeScript, production builds, and application functionality.

## TypeScript Check

```bash
npm run lint
```

## Production Build

```bash
npm run build
```

## Manual Functional Testing

The following workflows should be verified during local testing.

### Authentication

- Register a new account
- Log in with valid credentials
- Reject invalid credentials
- Log out
- Verify protected routes

### Chat Functionality

- Open each chatbot
- Send a message
- Verify streamed responses
- Send a follow-up question
- Test the retry behavior after an AI error

### Conversation History

- Create a conversation
- Refresh the page
- Reopen the conversation
- Rename the conversation
- Delete the conversation
- Log out and log back in

### User Preferences

- Change the theme
- Change the preferred chatbot
- Update chatbot names
- Change reading size
- Verify that preferences persist

### Database

- Verify MongoDB connection
- Register a user
- Create a conversation
- Confirm that the conversation is stored
- Confirm that another user cannot access it

---

# Known Limitations

## Gemini API Quota

AI Nexus depends on Gemini API availability.

If the configured model reaches its quota or becomes temporarily unavailable, chat responses may fail until the model becomes available again or another compatible model can be used.

## Model Availability

Model availability and API limits depend on the Gemini API project and its current configuration.

The model names configured in the backend should be checked against the models available to the API key.

## AI Response Accuracy

AI responses are generated probabilistically and may contain mistakes.

The application does not guarantee that every response is factually correct.

## External Service Dependency

Chat generation requires access to the configured Gemini API.

MongoDB persistence requires a working database connection in local mode.

## Research Limitations

The platform comparison in this README is qualitative.

No controlled benchmark, formal user survey, or statistical performance study is claimed as part of this project.

---

# Future Scope and Roadmap

The following features are potential future improvements and are not claimed as completed functionality.

## 1. Additional AI Providers

Add support for other compatible AI providers through the existing provider abstraction.

## 2. Model Selection

Allow users or administrators to select from supported models according to availability and usage requirements.

## 3. Document-Based Learning

Introduce document upload and retrieval-based question answering for academic notes and study materials.

## 4. Voice Interaction

Add speech input and voice-based responses for language practice and accessibility.

## 5. Exportable Conversations

Allow users to export conversations as Markdown, PDF, or text files.

## 6. Advanced Learning Tools

Add features such as:

- Quiz generation
- Flashcards
- Study plans
- Revision summaries
- Practice questions

## 7. Improved Analytics

Expand analytics to include more detailed chatbot usage patterns and user activity insights.

## 8. Additional Chatbot Specializations

Introduce more specialized assistants based on user requirements, such as research assistance or productivity planning.

---

# References

The following official resources were used for technology documentation and qualitative product review.

## Existing AI Platforms

- [ChatGPT Overview](https://chatgpt.com/overview/)
- [GitHub Copilot](https://github.com/features/copilot)
- [Khanmigo — Khan Academy](https://www.khanacademy.org/khanmigo)
- [Duolingo](https://www.duolingo.com/)

## AI and Backend Technologies

- [Google Gemini API Documentation](https://ai.google.dev/gemini-api/docs)
- [Google GenAI JavaScript SDK](https://googleapis.github.io/js-genai/)
- [Node.js Documentation](https://nodejs.org/docs/)
- [Express.js Documentation](https://expressjs.com/)
- [Socket.IO Documentation](https://socket.io/docs/v4/)
- [MongoDB Documentation](https://www.mongodb.com/docs/)
- [Mongoose Documentation](https://mongoosejs.com/docs/)
- [SQLite Documentation](https://www.sqlite.org/docs.html)

## Frontend Technologies

- [React Documentation](https://react.dev/)
- [TypeScript Documentation](https://www.typescriptlang.org/docs/)
- [Vite Documentation](https://vite.dev/)
- [Tailwind CSS Documentation](https://tailwindcss.com/docs)
- [Recharts Documentation](https://recharts.org/en-US/)

---

# Author

**Akarsh Saini**

B.Tech Computer Science and Engineering

Lovely Professional University, Punjab

GitHub: [Akarsh-ui](https://github.com/Akarsh-ui)

Project Repository: [AI Nexus](https://github.com/Akarsh-ui/AI-Nexus)

---

## Conclusion

AI Nexus demonstrates the development of a full-stack AI chatbot platform that combines specialized conversational experiences with authentication, persistent chat history, user preferences, and a modular backend architecture.

The project focuses on organizing different AI use cases within one application while maintaining a clear separation between the frontend, backend, database providers, and AI integration.

It serves as a practical exploration of full-stack development, API integration, database design, authentication, and the application-level organization of generative AI.