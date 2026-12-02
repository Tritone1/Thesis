# AI-integrated e-commerce platform

Bachelor's thesis project at Eötvös Loránd University (ELTE). A full-stack e-commerce application with an integrated conversational shopping assistant.

## AI application engineering

The backend contains a Google Gemini integration and database-backed shopping features:

- Conversational shopping endpoint with conversation identifiers and history management.
- Keyword and category-based product retrieval using parameterized PostgreSQL queries.
- Budget planning, style matching and clothing-size recommendation endpoints.
- Input validation and authentication for AI interactions.
- Fallback product retrieval when keyword searches do not return matches.

The current retrieval approach is SQL-based, not embedding-based semantic search. The repository uses an older Gemini model identifier; live provider compatibility must be verified before deployment.

## Architecture

```mermaid
flowchart TD
 A[Next.js shopping interface] --> B[Express REST API]
 B --> C[AI chat routes]
 C --> D[Gemini API]
 C --> E[PostgreSQL product retrieval]
 C --> F[Conversation service]
```

## Source and tests

- [AI chat routes](backend/routes/aiChat.js)
- [AI chat tests](backend/tests/aiChat.test.js)
- [AI chat page](frontend-nextjs/app/ai-chat/page.jsx)
- [Chat component](frontend-nextjs/components/AdvancedAIChat.jsx)

The test suite contains authentication, input validation, conversation continuity and recommendation checks. Test execution and live model availability are not asserted here.

## Local setup

Install Node.js and configure PostgreSQL. Review `.env.example` and supply your own local environment configuration, including Gemini credentials where needed. Never commit real API keys.

In separate terminals:

```bash
cd backend
npm install
npm run dev
```

```bash
cd frontend-nextjs
npm install
npm run dev
```

Initialize the database using the repository's schema/setup files as appropriate for your local environment. For backend production mode, use `npm start` in the backend directory.

## Future improvements

- Configurable supported LLM models and mocked provider tests.
- Embedding retrieval and hybrid search with relevance evaluation.
- Structured tool outputs, grounding checks, rate limits and monitoring.

These are roadmap items, not implemented features claimed by this README.
