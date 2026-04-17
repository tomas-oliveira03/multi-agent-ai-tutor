1. Critical: the backend is effectively unauthenticated for the main student-data surfaces. The auth middleware exists in src/server/
   middleware/auth.ts:18, but the routers are mounted without it in src/server/routers/index.ts:12. Routes like src/server/routers/chat.ts:17,
   src/server/routers/profile.ts:8, src/server/routers/user.ts:7, and especially src/server/routers/test.ts:15 trust userId/chatId from params
   and can expose or mutate learner state. For a thesis system handling student profiles, this is a hard blocker.

2. High: the repo is not currently reproducible. npm run build fails because src/scripts/collectionHydration.ts:16 and src/scripts/
   memoryBackfill.ts:10 import @/server/services/vectorCollections, which does not exist. npm run lint fails because eslint is referenced in
   package.json:17 but is not installed. Also, start points to src/index.ts in package.json:9, but that file is not present. That weakens the
   engineering credibility of the thesis artifact.

3. High: the adaptation loop is still too shallow to support a strong research claim. Profiling is only triggered every 10 chat messages in
   src/server/services/TaskDispatcher.ts:83, not after each meaningful learning event. Then src/agents/ProfilingAgent.ts:56 safety-checks only
   globalLevel, while topicLevels, difficulties, preferences, and summary are written directly from the LLM output in src/agents/
   ProfilingAgent.ts:59. That makes the student model hard to validate scientifically.

4. High: adaptation is strong for explanations but weak for exercises. The explanation prompt uses profile, topic levels, strengths,
   difficulties, memory, tone, and style in src/baml/baml_src/explanation_agent.baml:26. By contrast, the exercise prompt in src/baml/
   baml_src/question_agent.baml:21 only reformats a stored question; it gets no profile input. In src/agents/QuestionAgent.ts:122, the profile
   mostly affects difficulty ranking, not scaffolding, hinting, remediation strategy, or feedback design. For a thesis on adaptive study
   support, that is too narrow.

5. Medium-high: the architecture is reactive, not mastery-driven. The student model in src/db/entities/Profile.ts:10 stores global/topic
   levels and preferences, but there is no concept of learning goals, prerequisite graph, target mastery, spaced review state, or next-best
   pedagogical action. Exercise selection is based on the last user request in src/agents/QuestionSelectorAgent.ts:24 and the extractor prompt
   in src/baml/baml_src/question_selector_agent.baml:24, not on a planned progression model.

6. Medium: the evaluation layer is still mostly missing. Your own plan says to build a baseline evaluation in plan.md:318, but the repo has no
   automated test script or experiment harness in package.json:6. For a master’s thesis, you need evidence that adaptation improves something
   measurable, not just an architecture that looks plausible.
