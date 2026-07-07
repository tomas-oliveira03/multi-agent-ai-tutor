# Thesis-Grade Test Expansion Plan

## Summary

The repo already has a solid offline LLM evaluation harness for Orchestrator, QuestionSelector, Question, Grader, Hint, Explanation, Social, ProfilingAgent, and an initial RagHandler retrieval evaluation, plus judge scripts and result files where applicable. That is useful evidence, but it is not yet enough on its own for a strong master's-
thesis defense.

The main gaps I found are:

- ProfilingAgent evaluation now exists, but it is still only a small pilot-style dataset and should be expanded if it will support a central thesis claim.
- There are effectively no software-correctness tests for deterministic backend logic, routes, DB workflows, queue behavior, or contracts.
- RagHandler retrieval evaluation now exists, but it is still a small initial study and currently shows a clear abstention weakness on unsupported queries.
- Memory retrieval and memory consolidation subsystems are present in the architecture and thesis protocol, but are not covered by dedicated evaluations.

## Highest-Priority Additions

### 1. Expand remaining core thesis evaluations

Implement these first because they map directly to your thesis claims and current evidence is still thin:

- Expand ProfilingAgent gold-set evaluation
  - The basic harness already exists in src/tests/ProfilingAgent/ with inputs, test-suite.ts, judge.ts, outputs, and analysis artifacts.
  - Tighten the labeling rubric.
  - Dataset should cover: improvement evidence, repeated confusion, contradictory evidence, weak evidence, topic-specific evidence, and no-evidence cases.
  - Score: direction agreement, boundedness, unsupported-topic invention rate, confidence calibration.
  - Hard rule checks: no globalLevel jump > 1, no invented topics, conservative behavior under ambiguity.

- Strengthen the existing subject retrieval evaluation for RagHandler
  - The basic harness already exists in src/tests/RagHandler/ with a fixed query set, keyword baseline, results.json, and summary.json.
  - Increase the dataset beyond the current 27 cases, especially for broad causal prompts and unsupported queries.
  - Current signal is promising: RagHandler beats the keyword baseline on Precision@1, Precision@5, Recall@5, MRR, and support hit rate.
  - Current weakness to fix next: unsupported_empty_rate is 0, so the retriever still returns chunks for unsupported queries instead of abstaining.
  - Metrics: Precision@k, Recall@k, MRR, answer support rate, and unsupported-query abstention rate.
  - Baselines: no retrieval, weak lexical/keyword baseline.

- Memory retrieval evaluation for MemoryRetrievalService
  - Seed synthetic memory histories with relevant/stale/conflicting memories.
  - Metrics: hit rate, Precision@k, misconception recall, stale-memory suppression.
  - Baselines: pure vector similarity only, recency-only ranking.

### 2. Add software-correctness tests

These are currently the biggest credibility gap if you claim the backend is robust as software:

- Unit tests for deterministic ranking and routing logic
  - QuestionAgent ranking/reuse policy:
    - new question preferred over repeated one
    - recent exact repeat heavily penalized
    - weak topics prioritized
    - pending/correct/incorrect reuse windows enforced
    - type balancing behaves correctly

  - TaskDispatcher.agentForwarder
    - every ActionType maps to the intended forwarding target
    - unknown/default case falls back safely

  - MemoryRetrievalService
    - archived memories are strongly suppressed
    - misconception/difficulty boosts work as intended
    - recency/retention affects ranking in the expected direction

  - MemoryConsolidationService
    - fewer than 4 pending messages does nothing
    - checkpoint prevents reprocessing
    - dedupe key merges repeated memories
    - invalid/short memory items are discarded

- Contract tests for schemas and type conversions
  - CreateChatSchema, message/auth schemas reject malformed input.
  - BAML conversion functions preserve enums and required fields.
  - Malformed or unsupported LLM outputs fail safely instead of corrupting downstream logic.
  - Explicit checks for ActionType, QuestionSelectorResult, QuestionType, QuestionGradeLabel, and profiling output structure.

### 3. Add integration and end-to-end workflow tests

Cover the actual backend behavior, not just prompt quality:

- Route integration
  - auth/register, auth/login, auth/password, auth/logout
  - chat create/fetch/send message
  - profile history fetch
  - Success and failure paths for missing user/chat/profile and invalid payloads

- Workflow integration
  - Student message persists and increments chat.messageCount
  - Profiling trigger fires exactly at the configured threshold
  - Safe fallback message is returned when downstream agent fails

## Strengthen Existing Evaluations

Upgrade the current offline studies so they look thesis-grade rather than prototype-grade:

- Increase dataset sizes:
  - Orchestrator: 140 is acceptable; keep and expand only for failure clusters.
  - RagHandler retrieval: current dataset is 27 cases; expand especially on unsupported queries and broad explanatory prompts.

- Add explicit baselines for every major claim:
  - rule-based router
  - generic prompt without task-specialized instructions
  - no-profile version
  - no-retrieval version
  - pure-vector memory ranking

- Add reproducibility fields to every run:
  - model, temperature, prompt version, dataset version, timestamp, latency, token/cost estimate, raw output, parsed output

- Report uncertainty:
  - 95% confidence intervals via bootstrap for main metrics
  - manual audit of disagreements and failures

- For human-labeled gold sets, double-label at least 15-20% and report inter-annotator agreement.

## Test Cases and Scenarios To Add

Use these as mandatory scenario categories:

- Ambiguous routing: short follow-ups, context-dependent replies, hint-vs-explanation confusion.
- Selector edge cases: unsupported topics, mixed supported/unsupported topics, implicit formats, no-topic requests.
- Grader edge cases: semantically correct paraphrases, blanks, multiple options chosen, partially correct open answers.
- Question phrasing safety: no answer leakage, difficulty preserved, profile adaptation without changing pedagogical intent.
- Profiling safety: contradictory evidence, one-off error, one-off success, weak evidence only.
- Retrieval robustness: empty query, low-similarity distractors, stale but semantically similar memories, archived memories.
- API reliability: invalid auth, non-existent resources, queue dispatch failure, missing pending question for grading/hint flow.

## Assumptions and Defaults

- Treat routing, extraction, grading, profiling, retrieval, and workflow correctness as the thesis-critical evidence set.
- Use offline fixed datasets for model comparison and keep temperatures/prompts constant within each experiment.
- Use LLM-as-a-judge only as secondary evidence; core correctness claims should be tied to human-labeled data.
- If time is limited, priority order is:
  1. refine ProfilingAgent evaluation quality
  2. deterministic unit tests
  3. route/workflow integration tests
  4. strengthen RagHandler unsupported-query behavior and expand its retrieval dataset
  5. memory retrieval/consolidation evaluations
  6. broader dataset expansion and confidence intervals
