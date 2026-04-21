# Thesis Backlog

This file is no longer just a generic TODO list. It is the gap list between the current prototype and a thesis-grade backend that can defend its architecture, correctness, and evaluation story.

1. Critical: the backend is effectively unauthenticated for the main student-data surfaces. The auth middleware exists in `src/server/middleware/auth.ts:13`, but the routers are mounted without it in `src/server/routers/index.ts:11-16`. Routes like `src/server/routers/chat.ts:17`, `src/server/routers/profile.ts:8`, `src/server/routers/user.ts:7`, and especially the debug endpoints in `src/server/routers/test.ts:15-156` trust `userId` and `chatId` from params and can expose or mutate learner state. For a thesis system handling student profiles, this is a hard blocker.

2. Critical: operational and debug surfaces are also public. The BullMQ dashboard is mounted directly in `src/server.ts:35` and the router itself has no authentication layer in `src/server/routers/queue.ts:1-21`. The `/test` router is also public through `src/server/routers/index.ts:14`. That means anyone with network access can inspect queues or trigger internal agent flows. Even worse, the test exercise route is incorrect: `src/server/routers/test.ts:90` passes `profileId` as the `chatId` argument to `QuestionAgent.handleRequest(...)`, so the verification surface is not even trustworthy.

3. High: the repo is not currently reproducible. `npm run build` fails because `src/scripts/collectionHydration.ts:19` and `src/scripts/memoryBackfill.ts:11` import `@/server/services/vectorCollections`, which does not exist. `package.json:9` points `start` to `src/index.ts`, which is not present. `package.json:17` defines `lint`, but `eslint` is not installed in `package.json:32-45`. Also, `src/db/index.ts:7-16` only logs schema drift instead of failing the build or CI. A thesis artifact needs a clean, repeatable setup path.

4. High: the main write workflows are not atomic, so the system can enter partially updated states. Registration inserts `User`, then `Profile`, then `ProfileHistory` separately in `src/server/routers/auth.ts:90-125`. The chat flow inserts a student message, increments counters, generates an answer, inserts the tutor message, triggers profiling, and enqueues memory consolidation across `src/server/routers/chat.ts:129-168`, again without a transaction or an outbox-style consistency strategy. If one step fails, the data model drifts.

5. High: chat lifecycle metadata is semantically wrong. `Chat` stores `updatedAt` in `src/db/entities/Chat.ts:18-22`, but new messages only update `messageCount` in `src/server/routers/chat.ts:135-162`. The preview refresh gate in `src/server/routers/chat.ts:172-175` checks `createdAt === updatedAt`, which means preview behavior depends on stale metadata instead of actual chat state. For an architecture chapter, this is exactly the kind of state-transition ambiguity that should be removed.

6. High: the adaptation loop is still too shallow to support a strong research claim. Profiling is only triggered every 10 chat messages in `src/server/services/TaskDispatcher.ts:83-89`, not after each meaningful learning event. Then `src/agents/ProfilingAgent.ts:50-78` safety-checks only `globalLevel`, while `topicLevels`, `difficulties`, `preferences`, `confidence`, and `summary` are written directly from LLM output. That makes the learner model hard to validate scientifically.

7. High: adaptation is strong for explanations but weak for exercises. The explanation path uses a much richer student context, but the exercise prompt in `src/baml/baml_src/question_agent.baml:14-56` only reformats a stored question. In `src/agents/QuestionAgent.ts:31-75`, the profile mostly affects ranking by topic weakness and difficulty. It still does not shape scaffolding strategy, hint style, remediation path, or exercise wording. For a thesis on adaptive tutoring, this is too narrow.

8. Medium-high: the architecture is reactive, not mastery-driven. The student model in `src/db/entities/Profile.ts:9-34` stores levels, preferences, and summary, but there is no concept of learning goals, prerequisite graph, target mastery, spaced review state, or next-best pedagogical action. Exercise selection is therefore driven mainly by recent requests and lightweight ranking in `src/agents/QuestionSelectorAgent.ts:22-41` and `src/agents/QuestionAgent.ts:112-240`, not by a defensible instructional policy.

9. Medium-high: the deployment and security story is still prototype-grade. Login returns a hard-coded websocket URL in `src/server/routers/auth.ts:45-48`, so the API contract is tied to localhost. The environment layer also ships insecure defaults such as `JWT_SECRET = "changeme_jwt_secret"` and placeholder encryption secrets in `src/config/index.ts:25-48`. Even if these are acceptable for local development, the thesis should explicitly separate local convenience from production-safe architecture.

10. Medium: the repository does not yet explain its architecture. `README.md:1` is only the title, and there is no architecture document that explains module boundaries, runtime components, data flow, agent orchestration, queue responsibilities, memory indexing, or failure handling. Add at least:
   - `docs/architecture.md` with container/component responsibilities
   - one sequence diagram for `POST /chat/message`
   - one sequence diagram for memory consolidation and retrieval
   - an ADR section explaining why BAML, BullMQ, Postgres, Redis, and Qdrant were chosen
   - a threat model and data-lifecycle section for student data

11. Medium: the evaluation layer is still mostly missing. `package.json:6-28` has no `test` script, no integration test entrypoint, and no experiment harness. For a master's thesis, you need evidence that the architecture improves something measurable. Add:
   - API integration tests for auth, chat, profile history, and failure cases
   - contract tests around the agent adapters and BAML converters
   - offline evaluation for question selection and profiling updates
   - reproducible experiment scripts with fixed datasets and logged outputs
   - a CI gate that runs build, lint, migrations, and tests

12. Medium: observability is too weak for architectural analysis. There is logging, but there are no request IDs, no per-agent latency metrics, no queue timing metrics, no success/failure dashboards, and no structured audit trail linking a user request to orchestrator choice, retrieved memories, selected question, and profiling update. Without that traceability, it is difficult to argue about system behavior, failure modes, or empirical performance in the thesis.
