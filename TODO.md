# TODO

1. Secure the API properly
Apply `authMiddleware` to protected routes and add ownership checks so users can only access their own chats, profiles, and user data. Restrict or remove the current test routes, because they are publicly callable and expose internal agent operations.

2. Make critical write flows transactional
Wrap registration and chat message flows in database transactions. A failure during user creation, profile creation, message persistence, or agent response generation should not leave partially written state in the database.

3. Implement real adaptive tutoring logic
Use the learner profile to drive question selection and progression. The system should choose questions based on topic mastery, Bloom level, past mistakes, and prior chat/question history instead of selecting any matching question.

4. Finish and harden the RAG subsystem
Implement the ingestion pipeline, chunk storage, metadata handling, and fallback behavior when retrieval is unavailable. The explanation flow should degrade gracefully instead of failing when Pinecone or the index setup is missing.

5. Stop treating internal failures as tutor responses
Separate operational failures from normal assistant output. Store agent execution state explicitly, add retries and logging, and avoid saving generic error/apology text into chat history as if it were a valid tutor answer.

6. Fix tooling, validation, and reproducibility
Repair the development scripts in `package.json`, add the missing lint dependency/configuration, and introduce automated tests. The project should have a reproducible build, lint, and test pipeline that supports thesis evaluation.

7. Improve WebSocket and deployment security
Remove the hardcoded WebSocket URL from login responses and avoid passing JWTs in query parameters. Use deployment-aware configuration and a safer authentication mechanism for real-time connections.
