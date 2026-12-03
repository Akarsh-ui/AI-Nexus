# AI Nexus – Your World of Specialized AI

**AI Nexus** is an AI-powered multi-chatbot platform that brings together five specialized AI assistants in one place. Each assistant is designed for a different purpose, including academic learning, programming, career development, creative thinking, and language practice.

Instead of using one general-purpose chatbot for every task, AI Nexus provides focused assistants with dedicated identities and conversation experiences.

## 🚀 Live Deployment

**Live Demo:**  https://ai-nexus-1-jonc.onrender.com

**GitHub Repository:** https://github.com/Akarsh-ui/AI-Nexus

---

## 📌 Project Overview

AI Nexus aims to make AI assistance more organized and accessible by bringing multiple specialized chatbots into a single platform.

Users can select an assistant according to their requirements, start conversations, revisit previous chats, manage favorites, and personalize their experience through profile and settings sections.

The application combines a React-based frontend with a Node.js and Express backend, AI integration, authentication, and database support.

## 🤖 Specialized AI Assistants

AI Nexus includes five specialized chatbots:

| Chatbot | Purpose |
|---|---|
| **StudySphere** | Helps with academic concepts, explanations, study planning, and exam preparation. |
| **CodeCraft** | Assists with programming concepts, code explanations, debugging, and technical problem-solving. |
| **CareerPilot** | Supports interview preparation, career guidance, resume improvement, and professional development. |
| **IdeaForge** | Helps generate creative ideas, brainstorm concepts, and develop content. |
| **LinguaLeap** | Supports language learning, English communication, vocabulary, and grammar practice. |

Each chatbot has its own identity and dedicated conversation experience, making it easier to choose the right assistant for a particular task.

---

## ✨ Key Features

### 1. User Authentication
- Secure user registration and login.
- Password hashing using bcrypt.
- JWT-based authentication.
- User-specific access to conversations and application data.

### 2. Specialized Chatbots
- Five dedicated AI assistants.
- Different purposes and response instructions for each assistant.
- AI-powered responses through the Gemini API.
- Organized chatbot selection and conversation interface.

### 3. Chat Management
- Start new conversations.
- Access previous conversations.
- Search through chat history.
- Rename conversations.
- Delete conversations.
- Manage favorite conversations.

### 4. AI Conversation Experience
- Streaming responses using Server-Sent Events (SSE).
- Organized message display.
- Error handling for AI service failures.
- Retry and fallback handling for supported AI model errors.

### 5. Dashboard
- Centralized access to all five assistants.
- Access to recent conversations.
- Quick navigation to important application sections.

### 6. Favorites
- Save important conversations.
- Access favorite chats from a dedicated section.

### 7. Analytics
- View available conversation and usage statistics.
- Understand activity through the analytics interface.

### 8. Profile and Settings
- Manage personal profile information.
- Customize application preferences.
- Configure appearance and chatbot-related preferences.
- Manage available account and application settings.

---

## 📸 Screenshots

The following screenshots show the main interfaces and features of AI Nexus.

### Landing Page

![AI Nexus Landing Page](screenshots/landing-page.png)

### Dashboard

The dashboard provides access to the five AI experts and allows users to continue recent conversations.

![AI Nexus Dashboard](screenshots/dashboard.png)

### Specialized Chatbots

Each chatbot has a dedicated identity and conversation experience.

| StudySphere | CodeCraft |
|---|---|
| ![StudySphere](screenshots/studysphere-chat.png) | ![CodeCraft](screenshots/codecraft-chat.png) |

| CareerPilot | IdeaForge |
|---|---|
| ![CareerPilot](screenshots/careerpilot-chat.png) | ![IdeaForge](screenshots/ideaforge-chat.png) |

| LinguaLeap |
|---|
| ![LinguaLeap](screenshots/lingualeap-chat.png) |

### Chat Management

![My Chats](screenshots/my-chats.png)

### Favorites

![Favorites](screenshots/favorites.png)

### Analytics

![Analytics](screenshots/analytics.png)

### Settings

![Settings](screenshots/settings.png)

### Profile

![Profile](screenshots/profile.png)

---

## 🛠️ Technology Stack

### Frontend
- React.js
- TypeScript
- Vite
- CSS

### Backend
- Node.js
- Express.js
- TypeScript

### Database
- MongoDB
- Mongoose
- Development SQLite provider

### Artificial Intelligence
- Google Gemini API
- Google GenAI SDK
- Specialized chatbot instructions and response handling

### Authentication and Security
- JSON Web Tokens (JWT)
- bcryptjs
- Environment variables

### Real-Time Communication
- Server-Sent Events (SSE)
- Socket.IO

### Development Tools
- Visual Studio Code
- Git
- GitHub
- npm

---

## 🏗️ System Architecture

AI Nexus follows a frontend-backend architecture in which the React application communicates with the Express server.

The backend manages authentication, conversation operations, AI requests, and database interactions.

The application also uses provider-based abstractions for AI and database operations, allowing different implementations to be used in different environments.

### Architecture Overview

```text
                 USER
                   |
                   v
          React + TypeScript
             Frontend
                   |
                   v
          Express.js Backend
                   |
       +-----------+-----------+
       |           |           |
       v           v           v
 Authentication  Chat       AI Service
   (JWT)        Management  (Gemini API)
       |           |           |
       +-----------+-----------+
                   |
                   v
             Database Layer
                   |
          +--------+--------+
          |                 |
          v                 v
       MongoDB          SQLite
     (Local DB)      (Development)
```

### Main Application Components

- **Frontend:** Handles the user interface, navigation, chatbot selection, and conversation display.
- **Backend:** Processes API requests and manages application logic.
- **Authentication:** Verifies users and protects authenticated operations.
- **AI Service:** Communicates with the Gemini API and handles AI response processing.
- **Database Layer:** Stores user and conversation data through the configured database provider.

---

## 🗄️ Database Design

The application uses database models to organize user information and conversations.

### User

The User model supports user-related information and authentication.

Typical responsibilities include:
- User registration and login information.
- Securely stored password hashes.
- User-specific preferences and account information.

### Conversation

The Conversation model supports chat history and conversation management.

Typical responsibilities include:
- Conversation ownership.
- Chatbot association.
- Conversation titles and messages.
- Conversation history.
- Favorite status and other supported chat metadata.

User-specific data is associated with the authenticated user to support separate accounts and conversations.

---

## 🔄 Application Workflow

1. A user opens the AI Nexus application.
2. The user registers or logs in.
3. After authentication, the dashboard provides access to the specialized assistants.
4. The user selects a chatbot according to their requirement.
5. The frontend sends the conversation request to the backend.
6. The backend processes the request and communicates with the configured AI service.
7. The generated response is returned and displayed in the conversation interface.
8. Conversation information can be stored and accessed later through chat history.
9. Users can manage their chats, favorites, profile, and settings.

---

## ⚙️ Installation and Setup

Follow these steps to run AI Nexus locally.

### Prerequisites

Make sure the following are installed:

- Node.js
- npm
- Git
- MongoDB connection or the supported development database configuration
- Google Gemini API key

### 1. Clone the Repository

```bash
git clone https://github.com/Akarsh-ui/AI-Nexus.git
```

### 2. Navigate to the Project Directory

```bash
cd AI-Nexus
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Configure Environment Variables

Create a `.env` file in the root directory of the project.

Use the following structure:

```env
APP_ENV=local

GEMINI_API_KEY=your_gemini_api_key

MONGODB_URI=your_mongodb_connection_string

JWT_SECRET=your_secure_jwt_secret
JWT_EXPIRES_IN=1d

ADMIN_SETUP_PASSCODE=your_admin_setup_passcode

PORT=3000

CLIENT_URL=http://localhost:3000
APP_URL=http://localhost:3000
```

Replace the placeholder values with your actual credentials and configuration.

**Important:** Never upload your actual `.env` file, API keys, database credentials, or JWT secrets to GitHub.

### 5. Start the Application

```bash
npm run dev
```

### 6. Open the Application

Visit:

```text
http://localhost:3000
```

The application should now be available locally.

---

## 🔐 Security Considerations

Security is an important part of AI Nexus.

The application includes or is designed around the following security practices:

- JWT-based authentication for protected operations.
- Password hashing using bcryptjs.
- Environment variables for sensitive configuration.
- User-specific access to stored conversations.
- Backend-side handling of authentication and application requests.
- Separation of frontend and backend responsibilities.

API keys and database credentials should remain on the server side and must not be exposed through frontend code or committed to the public repository.

---

## 🧪 Testing and Validation

The application should be checked across its main workflows to ensure that its features work as expected.

Important testing areas include:

- User registration and login.
- Authentication and protected access.
- Chatbot selection and message submission.
- AI response handling.
- Conversation creation and history retrieval.
- Conversation renaming and deletion.
- Favorite conversation management.
- Dashboard navigation.
- Profile and settings functionality.
- Database connectivity.
- Error handling when the AI service is unavailable.

Testing should also include different user accounts to verify that conversations remain associated with their respective owners.

---

## 📋 Functional Requirements

The main functional requirements of AI Nexus include:

1. The system should allow users to register and log in.
2. The system should provide five specialized AI assistants.
3. Users should be able to send messages and receive AI-generated responses.
4. Users should be able to create and access previous conversations.
5. Users should be able to search, rename, and delete conversations.
6. Users should be able to manage favorite conversations.
7. The system should provide dashboard and analytics interfaces.
8. Users should be able to manage their profile and preferences.

## ⚡ Non-Functional Requirements

- **Usability:** The interface should be easy to understand and navigate.
- **Security:** User credentials and sensitive configuration should be protected.
- **Maintainability:** The application should use a modular structure.
- **Reliability:** Errors from external AI services should be handled appropriately.
- **Performance:** Chat responses and navigation should remain responsive.
- **Scalability:** The architecture should support future improvements and additional assistants.

---

## 🔍 Existing Platform Review and Design Considerations

AI Nexus follows the idea of specialized AI assistance rather than treating every task as a general conversation.

General-purpose AI platforms provide broad functionality, but users may need to repeatedly explain the context and purpose of their requests.

AI Nexus addresses this design consideration through dedicated assistants with different responsibilities.

The platform focuses on:

- Separating different types of user tasks.
- Providing dedicated chatbot identities.
- Keeping conversations organized.
- Making previous chats easier to access.
- Providing a centralized interface for multiple AI assistants.

The project uses these considerations as a basis for its interface and feature design.

## 📊 Qualitative Design Comparison

| Design Area | General-Purpose Chat Interface | AI Nexus |
|---|---|---|
| Assistant structure | One general assistant | Five specialized assistants |
| Task organization | General conversations | Purpose-based chatbot selection |
| Chat management | Depends on platform | Dedicated chat management |
| Personalization | Platform-dependent | Profile and settings sections |
| Navigation | General chat interface | Centralized dashboard |

*This is a qualitative design comparison, not a measured performance benchmark or user-survey result.*

---

## ⚠️ Current Limitations

Some limitations and external dependencies should be considered:

- AI response generation depends on the availability and usage limits of the configured Gemini API.
- Response speed can vary depending on external AI service availability.
- Database connectivity depends on the configured database provider and environment.
- Development and production environments may require different database and deployment configurations.
- Some AI capabilities may be limited by the selected model and its API restrictions.

---

## 🔮 Future Enhancements

Potential improvements for future versions include:

- Adding more specialized AI assistants.
- Supporting additional AI providers and models.
- Improving chatbot personalization.
- Introducing file uploads and document-based conversations.
- Adding advanced conversation export options.
- Improving analytics with more detailed usage insights.
- Adding more language-learning and coding features.
- Introducing additional account and security controls.
- Improving automated testing and deployment workflows.

---

## 📚 References and Resources

- [React Documentation](https://react.dev/)
- [TypeScript Documentation](https://www.typescriptlang.org/docs/)
- [Vite Documentation](https://vite.dev/guide/)
- [Node.js Documentation](https://nodejs.org/docs/latest/api/)
- [Express.js Documentation](https://expressjs.com/)
- [MongoDB Documentation](https://www.mongodb.com/docs/)
- [Mongoose Documentation](https://mongoosejs.com/docs/)
- [Google Gemini API Documentation](https://ai.google.dev/gemini-api/docs)
- [JSON Web Tokens](https://jwt.io/introduction)
- [GitHub Documentation](https://docs.github.com/)

---

## 👨‍💻 Author

**AI Nexus**

Developed as a project exploring specialized AI assistants, full-stack web development, authentication, database integration, and AI-powered conversational experiences.

**GitHub:** https://github.com/Akarsh-ui/AI-Nexus

---

⭐ If you find this project interesting, consider giving the repository a star!