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


## Optional grounded AI shopping upgrade

Set server-side GEMINI_API_KEY and GEMINI_MODEL to a supported Gemini model with function calling and JSON output, then set AI_GROUNDED_SHOPPING_ENABLED=true on staging. Optionally set GEMINI_EMBEDDING_MODEL to a compatible Gemini embedding model supporting batchEmbedContents. No new credentials belong in source control. The existing /api/ai-chat/message response contract and user-isolated conversation storage are retained.

The optional pipeline extracts search terms and explicit maximum item price via Gemini function calling, retrieves up to 40 in-stock PostgreSQL products with parameterized queries, optionally ranks embeddings by cosine similarity, and asks the model to select up to five existing product IDs. It validates those IDs and rechecks stock and price before returning database records. The most recent eight conversation messages (bounded text) can inform retrieval. No user identity is sent explicitly, but query/history and public product data are sent to Gemini; avoid sensitive content. Per-user limits apply in-process. Provider failure returns a 503; embedding failure falls back to keyword retrieval. Existing legacy chat behavior remains when the flag is off. Other AI endpoints retain their existing behavior, including their legacy fallback limitations.

This is bounded in-memory semantic retrieval and constrained retrieval-augmented recommendations, not a persistent vector index or free-text RAG generator. Model selection and semantic retrieval quality need validation; model-extracted budget constraints can be imperfect. No frontend or database migration is needed for this stage.

Run from the repository root: `npx jest backend/tests/groundedShoppingService.test.js --runInBand`. Then run existing AI integration tests against a test database and exercise the existing chat UI with staging credentials. New tests are written, not executed in this change. Validate provider compatibility, conversation follow-ups, explicit budgets, irrelevant results, provider outages and stock/price changes before enabling.
