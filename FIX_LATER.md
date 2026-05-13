# Thesis Backlog

- High: the adaptation loop is still too shallow to support a strong research claim. Profiling is only triggered every 10 chat messages in `src/server/services/TaskDispatcher.ts:83-89`, not after each meaningful learning event. Then `src/agents/ProfilingAgent.ts:50-78` safety-checks only `globalLevel`, while `topicLevels`, `difficulties`, `preferences`, `confidence`, and `summary` are written directly from LLM output. That makes the learner model hard to validate scientifically.

- Medium-high: the architecture is reactive, not mastery-driven. The student model in `src/db/entities/Profile.ts:9-34` stores levels, preferences, and summary, but there is no concept of learning goals, prerequisite graph, target mastery, spaced review state, or next-best pedagogical action. Exercise selection is therefore driven mainly by recent requests and lightweight ranking in `src/agents/QuestionSelectorAgent.ts:22-41` and `src/agents/QuestionAgent.ts:112-240`, not by a defensible instructional policy.

- Medium-high: the deployment and security story is still prototype-grade. Login returns a hard-coded websocket URL in `src/server/routers/auth.ts:45-48`, so the API contract is tied to localhost. The environment layer also ships insecure defaults such as `JWT_SECRET = "changeme_jwt_secret"` and placeholder encryption secrets in `src/config/index.ts:25-48`. Even if these are acceptable for local development, the thesis should explicitly separate local convenience from production-safe architecture.

- Medium: the evaluation layer is still mostly missing. `package.json:6-28` has no `test` script, no integration test entrypoint, and no experiment harness. For a master's thesis, you need evidence that the architecture improves something measurable. Add:
  - API integration tests for auth, chat, profile history, and failure cases
  - contract tests around the agent adapters and BAML converters
  - offline evaluation for question selection and profiling updates
  - reproducible experiment scripts with fixed datasets and logged outputs
  - a CI gate that runs build, lint, migrations, and tests

- Medium: observability is too weak for architectural analysis. There is logging, but there are no request IDs, no per-agent latency metrics, no queue timing metrics, no success/failure dashboards, and no structured audit trail linking a user request to orchestrator choice, retrieved memories, selected question, and profiling update. Without that traceability, it is difficult to argue about system behavior, failure modes, or empirical performance in the thesis.

- High: Add chat info to a queue and notify frontend through websockets.
