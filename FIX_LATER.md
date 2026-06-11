# Thesis Backlog

- Medium-high: the deployment and security story is still prototype-grade. Login returns a hard-coded websocket URL in `src/server/routers/auth.ts:45-48`, so the API contract is tied to localhost. The environment layer also ships insecure defaults such as `JWT_SECRET = "changeme_jwt_secret"` and placeholder encryption secrets in `src/config/index.ts:25-48`. Even if these are acceptable for local development, the thesis should explicitly separate local convenience from production-safe architecture.

- Medium: the evaluation layer is still mostly missing. `package.json:6-28` has no `test` script, no integration test entrypoint, and no experiment harness. For a master's thesis, you need evidence that the architecture improves something measurable. Add:
  - API integration tests for auth, chat, profile history, and failure cases
  - contract tests around the agent adapters and BAML converters
  - offline evaluation for question selection and profiling updates
  - reproducible experiment scripts with fixed datasets and logged outputs
  - a CI gate that runs build, lint, migrations, and tests

- Medium: observability is too weak for architectural analysis. There is logging, but there are no request IDs, no per-agent latency metrics, no queue timing metrics, no success/failure dashboards, and no structured audit trail linking a user request to orchestrator choice, retrieved memories, selected question, and profiling update. Without that traceability, it is difficult to argue about system behavior, failure modes, or empirical performance in the thesis.

- High: Add chat info to a queue and notify frontend through websockets.
