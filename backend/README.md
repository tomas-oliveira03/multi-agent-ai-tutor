# Backend: Multi-Agent Tutoring API

The API, worker and agents behind an adaptive tutor for Portuguese History (7th to 9th grade). It routes each learner message to a specialised LLM agent, grounds answers in curricular content, and keeps a learner profile and long-term memory across conversations.

[Project overview](../README.md) · [Frontend](../frontend/README.md) · [Thesis (PDF)](../Thesis.pdf)

## Contents

- [Stack](#stack)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [How a message is processed](#how-a-message-is-processed)
- [Agents](#agents)
- [Curricular retrieval (RAG)](#curricular-retrieval-rag)
- [Learner profile](#learner-profile)
- [Question selection](#question-selection)
- [Long-term memory](#long-term-memory)
- [HTTP API](#http-api)
- [WebSocket events](#websocket-events)
- [Data model](#data-model)
- [Project structure](#project-structure)
- [Commands](#commands)
- [Evaluation suites](#evaluation-suites)
- [Known limitations](#known-limitations)
- [Licence](#licence)

## Stack

| Concern | Technology |
| --- | --- |
| Runtime and API | Node.js, TypeScript, Express 5, Zod |
| Relational data | PostgreSQL 16, TypeORM |
| Queues and token revocation | Redis, BullMQ |
| Vector search | Qdrant, OpenAI `text-embedding-3-small` (1536 dimensions) |
| LLM calls | BAML 0.219 (typed prompts and structured outputs) |
| Real-time delivery | `ws` WebSockets |
| Authentication | JWT (7 days), bcrypt |
| API docs and queue monitoring | Swagger UI, Bull Board |

## Getting started

You need Node.js 22 (the version used to check these steps), Docker with Compose, an OpenAI API key, and an OpenAI-compatible endpoint that serves `ministral-3:14b` through `/responses` for the Orchestrator.

Run everything below from `backend/`.

**1. Install dependencies and start PostgreSQL, Redis and Qdrant**

```bash
npm install
```

```bash
docker compose up -d
```

**2. Create `backend/.env`**

```dotenv
OPENAI_API_KEY=your-openai-key
LLM_BASE_URL=https://your-openai-compatible-endpoint/v1
LLM_API_KEY=your-endpoint-key

# Only needed for the LLM-as-a-judge evaluations
ANTHROPIC_API_KEY=

# Change these outside local development
JWT_SECRET=a-long-random-string
INTERNAL_WEBHOOK_SECRET=another-long-random-string
```

The defaults for the other variables match `docker-compose.yml`.

**3. Create the database schema**

On a **new, empty** database, create the schema from the entities and record the existing migrations as applied:

```bash
npm run typeorm -- schema:sync
```

```bash
npm run typeorm -- migration:run --fake
```

`npm run mig:run` does not work on an empty database, because the last two migrations add the same columns. Use it for later migrations, once the database has been set up. Do not run the two commands above against a database that already holds data.

**4. Load the content**

```bash
npm run hydrate:collection
```

```bash
npx ts-node -r tsconfig-paths/register src/scripts/questionsHydration.ts
```

The first command creates both Qdrant collections and embeds 634 curricular chunks, which calls the OpenAI API. The second inserts 52 analysed questions into PostgreSQL. Run the second only once, because it does not check for duplicates.

**5. Start the API and the worker, in two terminals**

```bash
npm run dev:server
```

```bash
npm run dev:worker
```

Both are required. Without the worker, messages are accepted but never answered.

| Service | URL |
| --- | --- |
| API | http://localhost:3001/api |
| Swagger UI | http://localhost:3001/api/docs |
| Queue dashboard | http://localhost:3001/queue/ui |
| WebSocket | `ws://localhost:3001/ws?token=<JWT>` |
| PostgreSQL / Redis / Qdrant | `localhost:5431` / `localhost:6381` / `localhost:6333` |

Then start the [frontend](../frontend/README.md).

## Environment variables

Read in [`src/config/index.ts`](src/config/index.ts), except `LLM_BASE_URL` and `LLM_API_KEY`, which BAML reads directly.

| Variable | Default | Purpose |
| --- | --- | --- |
| `OPENAI_API_KEY` | none | GPT agents, embeddings and the OpenAI judge |
| `LLM_BASE_URL`, `LLM_API_KEY` | none | Endpoint for the Orchestrator model |
| `ANTHROPIC_API_KEY` | none | Claude judge, evaluations only |
| `OPENAI_BASE_URL` | `https://api.openai.com/v1` | OpenAI endpoint for the judges |
| `ANTHROPIC_BASE_URL` | `https://api.anthropic.com` | Anthropic endpoint for the judges |
| `PORT` | `3001` | API port |
| `NODE_ENV` | `local` | Runtime environment |
| `DATABASE_URL` | local PostgreSQL on 5431 | PostgreSQL connection |
| `REDIS_URL` | `redis://localhost:6381` | Queues and revoked tokens |
| `QDRANT_URL`, `QDRANT_API_KEY` | `http://localhost:6333`, none | Vector database |
| `FRONTEND_URL` | `http://localhost:5173` | Declared, but not currently used |
| `BACKEND_BASE_URL` | `http://localhost:<PORT>` | Where the worker sends its callback |
| `JWT_SECRET` | insecure placeholder | Signs access tokens |
| `INTERNAL_WEBHOOK_SECRET` | insecure placeholder | Authenticates the worker's callback |
| `DOCKER_BUILD` | `false` | Loads compiled entities from `dist/` |
| `OMMIT_BAML_LOGS` | `false` | Declared, but currently has no effect |

## How a message is processed

LLM calls can take several seconds, so the API accepts the message at once and a separate worker produces the reply.

```mermaid
sequenceDiagram
    participant C as Client
    participant A as API
    participant P as PostgreSQL
    participant Q as Redis / BullMQ
    participant W as Worker
    participant L as Agents / LLMs

    C->>A: POST /api/chat/message
    A->>P: Save learner message
    A->>Q: Enqueue chat-message job
    A-->>C: 202 Accepted (jobId)
    Q->>W: Deliver job
    W->>L: Classify intent, run the chosen agent
    L-->>W: Tutor reply
    W->>P: Save reply and question state
    W->>Q: Enqueue profiling and memory jobs
    W->>A: Internal webhook
    A-->>C: WebSocket chatMessageCompleted
```

- `task-queue` runs chat messages, profiling and memory consolidation with a concurrency of 10. Jobs are tried up to three times with exponential backoff.
- `background-queue` reviews stored memories every hour, in batches of 100, with a concurrency of 30.
- [`TaskDispatcher`](src/server/services/TaskDispatcher.ts) maps the detected intent to an agent. Agents never call each other: they share state through the database.

## Agents

Each agent has a class in [`src/agents`](src/agents) and a prompt in [`src/baml/baml_src`](src/baml/baml_src). The Memory Distiller is called from the memory services. Models are configured in [`clients.baml`](src/baml/baml_src/clients.baml).

| Agent | Responsibility | When it runs | Model |
| --- | --- | --- | --- |
| Orchestrator | Classifies the request into one of seven intents | Every message | `ministral-3:14b` |
| Explanation | Explains or rephrases, using RAG, profile and memory | `EXPLANATION`, `REPHRASING` | `gpt-4o` |
| Question Selector | Extracts the requested topic and question type | `EXERCISE` | `gpt-4o` |
| Question | Presents the question chosen by the ranking algorithm | After the Question Selector | `gpt-4o` |
| Grader | Labels an answer correct, partial or incorrect and gives feedback | `CORRECTION` | `gpt-4o` |
| Hint | Guides the learner without revealing the answer | `HINT` | `gpt-4o` |
| Social | Handles greetings, thanks and questions about the tutor | `SOCIAL` | `gpt-4o` |
| Preview | Writes the conversation title | First message | `gpt-4.1-nano` |
| Profiling | Updates the learner profile | Every 10 messages | `gpt-4o` |
| Memory Distiller | Summarises a segment and extracts durable memories | 4 to 8 unprocessed messages | `gpt-4o` |
| Question Analyzer | Assigns difficulty and Bloom level | Offline | `gpt-4o` |

`OUT_OF_SCOPE` requests receive a fixed reply. `CORRECTION` and `HINT` fall back to the Explanation Agent when no question is pending.

After changing a `.baml` file, regenerate the client. Do not edit `baml_client` by hand.

```bash
npx baml-cli generate --from src/baml/baml_src
```

## Curricular retrieval (RAG)

[`history-chunks.json`](docs/history-chunks.json) holds 634 chunks of about 150 words, split without breaking sentences. [`RagHandler`](src/server/services/RagHandler.ts) embeds the learner's question and returns up to five chunks with a similarity of at least 0.2.

## Learner profile

The profile stores a global level and topic levels from 1 to 5, confidence, strengths, difficulties, a summary, and preferences for style (direct or Socratic), detail (short, medium or long) and tone (encouraging, neutral or formal).

An update is accepted only with a confidence of at least 50, and a level can move by at most one step. Each version is kept in `ProfileHistory`, which feeds the frontend's statistics page.

## Question selection

The tutor selects stored questions instead of inventing new ones. The Question Selector turns the request into filters, then deterministic code scores each match, starting from 100:

| Factor | Effect |
| --- | --- |
| Never seen | +50 |
| Weak topic | +18 or +8 |
| Difficulty mismatch | −12 per level |
| Previous attempts | −12 each, up to 4 |
| Asked recently | −25 |
| Same topic or type as recent questions | −6 / −10 each |
| Previously incorrect or partial | Bonus that grows with time |
| Left pending / previously correct | −35 / −10 |

Answered questions become eligible again after 3 to 14 days, depending on the result. One of the five best candidates is then drawn at random, weighted towards the top.

## Long-term memory

1. **Consolidation.** A checkpoint marks what has been processed. The Memory Distiller turns the next 4 to 8 messages into one *episode* summary and optional *memory items*: preferences, goals, misconceptions, strengths, difficulties, topic interests and conversation callbacks. Exact repeats reinforce the existing item.
2. **Retrieval.** Qdrant returns up to 16 items and 12 episodes for the learner. They are reranked, and the best four items and two episodes reach the agent. Items are scored on similarity, salience, confidence, retention, kind and state.
3. **Retention.** The hourly review computes `health = 0.42 × retention + 0.33 × evidence + 0.25 × usage`. An item below 0.45 becomes *weak*, and below 0.20 it is *archived*. Archived items are not deleted, and new evidence can reactivate them.

PostgreSQL is the source of truth. If the Qdrant index is lost, rebuild it with `npm run backfill:memory`.

## HTTP API

All paths start with `/api`. Protected routes expect `Authorization: Bearer <token>`. Full schemas are in Swagger UI.

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | `/health` | No | Health check |
| POST | `/auth/register` | No | Create an account: `email`, `password`, `name`, `dateOfBirth` (`YYYY-MM-DD`) |
| POST | `/auth/login` | No | Return `token`, `ws` and `user` |
| POST | `/auth/logout` | Yes | Revoke the token |
| PATCH | `/auth/password` | Yes | Change the password |
| GET | `/user` | Yes | List users |
| GET, PUT | `/user/:userId` | Yes | Read or update a user |
| GET | `/chat/user/:userId` | Yes | List a user's conversations |
| GET | `/chat/:chatId` | Yes | Read a conversation |
| POST | `/chat` | Yes | Create a conversation: `userId` |
| POST | `/chat/message` | Yes | Send a message: `chatId`, `content`. Returns `202` |
| GET | `/profile/user/:userId/history` | Yes | Profile history |
| POST | `/internal/queue/message` | Secret header | Worker callback, `x-internal-webhook-secret` |

Swagger also lists some `/test/*` routes that the API does not implement.

## WebSocket events

Connect to the `ws` URL returned at login.

| Event | Meaning |
| --- | --- |
| `connectionStatus` | The connection state changed |
| `chatPreviewTextUpdated` | The conversation title is ready |
| `chatMessageCompleted` | The tutor's reply is ready |
| `chatMessageFailed` | The message could not be processed |

## Data model

| Entity | Contents |
| --- | --- |
| `User` | Account data and password hash |
| `Profile`, `ProfileHistory` | Current learner model and its past versions |
| `Chat`, `Message` | Conversations and their messages |
| `Question` | Question bank with answers, difficulty and Bloom level |
| `ChatQuestion` | Question asked in a chat, its status and grade |
| `MemoryEpisode`, `MemoryItem` | Episode summaries and durable memories |
| `MemoryCheckpoint` | Last message consolidated in each chat |

## Project structure

```text
backend/
├── docs/                 Curricular chunks, question bank, workflow diagrams
├── src/
│   ├── agents/           Agent classes
│   ├── baml/             Prompts, generated client, converters
│   ├── config/           Environment variables
│   ├── db/               Data source, entities, migrations
│   ├── helpers/          Shared types and utilities
│   ├── lib/              Auth, logging, Redis, Qdrant, embeddings, Swagger
│   ├── queues/           Task and background queues
│   ├── scripts/          Data loading and maintenance
│   ├── server/           Routers, schemas, middleware, services
│   ├── tests/            Evaluation suites
│   ├── server.ts         API entry point
│   └── worker.ts         Worker entry point
├── docker-compose.yml
└── Makefile
```

## Commands

| Command | Description |
| --- | --- |
| `npm run dev:server`, `npm run dev:worker` | Start each process with reload |
| `npm run build` | Compile to `dist/` |
| `npm run mig:show`, `mig:run`, `mig:revert` | Inspect, apply or revert migrations |
| `npm run mig:generate --name=MyChange` | Generate a migration from entity changes |
| `npm run schema:log` | Show differences between entities and database |
| `npm run hydrate:collection` | Create and fill the Qdrant collections |
| `npm run backfill:memory` | Rebuild the memory index from PostgreSQL |
| `npm run seed:profile-history -- <userId>` | Insert 20 mock profile records for the statistics page |
| `npx ts-node -r tsconfig-paths/register src/scripts/questionsAnalyzer.ts` | Analyse `questionsRaw.json` again (calls the LLM and overwrites `questionsAnalyzed.json`) |
| `make init`, `make du`, `make dd` | Build and start, start, or stop the containers |

## Evaluation suites

Each folder in [`src/tests`](src/tests) contains its inputs, recorded outputs and runner, and most have a judge or an analysis notebook. These suites measure model behaviour and most of them call paid APIs.

```bash
npm run test:orchestrator
```

| Suites | Command |
| --- | --- |
| Agents | `test:orchestrator`, `test:explanation`, `test:question`, `test:question-selector`, `test:question-analyzer`, `test:grader`, `test:hint`, `test:social`, `test:preview`, `test:profiling`, `test:memory-distiller` |
| Retrieval | `test:rag`, `test:memory-retrieval` |
| Memory ablation | `test:explanation:ablation` |
| Workflow integration | `test:end-to-end-workflows` |
| LLM judges | Add `:judge` to explanation, explanation ablation, question, grader, hint, social, preview, profiling or memory-distiller |

The judges are `gpt-5.4` and `claude-sonnet-4-6`. Results are summarised in the [project overview](../README.md#results) and discussed in the [thesis](../Thesis.pdf).

## Known limitations

This is a research prototype. Resolve these points before exposing it publicly:

- Protected routes check that the token is valid, but not that the requested user or chat belongs to that token.
- The queue dashboard has no authentication, CORS is open, and the default secrets are placeholders. Missing variables do not stop startup.
- The frontend's delete action has no matching `DELETE /api/chat/:chatId` route.
- Profile history does not return `difficulties`, although the frontend expects it.
- The WebSocket URL returned at login is fixed to `localhost:3001`.
- The question bank covers only prehistory, although the curricular chunks cover the 7th, 8th and 9th grades.
- `npm start`, `start:worker`, `dev`, `lint`, `ts` and `docker:migration:run` refer to files or packages that are missing. Use the commands listed above.

## Licence

The source code is licensed under [PolyForm Noncommercial 1.0.0](../LICENSE.md): non-commercial use only. See the [project licence summary](../README.md#licence) for the thesis, images and datasets.
