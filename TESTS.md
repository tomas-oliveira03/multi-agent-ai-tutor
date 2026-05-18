# Thesis Evaluation Protocol

## Summary

This document defines the tests and experiments needed to support the thesis claims for the current prototype of the backend. It is not only a software QA checklist. It is a research-oriented evaluation protocol that combines correctness tests, offline evaluation, model comparison, retrieval evaluation, end-to-end workflow checks, and reproducibility rules.

The goal is to prove, with defensible evidence, that the system works as intended and that the chosen model for each task is justified.

## System Under Evaluation

The current backend includes these relevant subsystems:

- `OrchestratorAgent`: routes the latest student request to the correct task type
- `QuestionSelectorAgent`: extracts requested topics and question formats
- `QuestionAgent`: selects and phrases questions for the student
- `GraderAgent`: grades student answers and returns feedback
- `ProfilingAgent`: updates the student profile from recent interactions
- `RagHandler`: retrieves subject knowledge from the Qdrant subject collection
- `MemoryRetrievalService`: retrieves personalized memories from the memory collection
- `TaskDispatcher`: coordinates end-to-end execution across agents

The current BAML client configuration uses:

- `gpt-4o` for orchestrator, question selector, question agent, grader, profiling, hint, explanation
- `gpt-4.1-nano` for preview and social tasks

These model choices must be defended experimentally rather than accepted by default.

## Claims To Defend

The thesis may defend these claims for the current prototype:

1. The system correctly routes student requests to task-specialized agents.
2. Task-specialized agents are preferable to a single generic approach for core tutoring tasks.
3. Retrieval improves contextual relevance for content generation and personalization.
4. Profile-aware question phrasing is more appropriate than profile-agnostic phrasing.
5. The backend behaves correctly and reliably at API and workflow level.
6. Model selection can be justified per task using quality, latency, and cost tradeoffs.

## Explicit Non-Claims

The thesis should not claim the following based on the current prototype:

1. Proven long-term learning gains in real students.
2. A fully validated learner model or mastery-learning architecture.
3. Strong pedagogical optimality of question sequencing.
4. Scientifically validated personalization across long timescales.

These limits should be stated clearly in the thesis to avoid overclaiming.

## Evaluation Principles

All tests in this document must follow these rules:

1. Use fixed datasets where possible.
2. Keep prompts, schemas, and temperatures constant during model comparison unless the prompt itself is being evaluated.
3. Evaluate each task against a baseline.
4. Prefer human-labeled gold sets for core correctness tasks.
5. Use LLM-as-a-judge as a secondary scalable evaluator for qualitative dimensions.
6. Log raw outputs, model name, prompt version, timestamp, latency, and estimated cost.
7. Separate software correctness from research evaluation.

## Evaluation Artifacts

The full evaluation package should include:

- `TESTS.md`: this protocol
- `datasets/` or equivalent local storage for evaluation sets
- `results/` or equivalent local storage for raw outputs and summary tables
- prompt version identifiers for each evaluated agent
- scripts or notebooks that reproduce metric calculations

If these folders do not exist yet, they should be added later as part of the evaluation harness.

## Model Selection Methodology

Each agent should be evaluated with at least:

1. The currently configured model.
2. One cheaper candidate model.
3. One stronger or alternative candidate model, if available.

The same evaluation protocol should be used for every candidate:

1. Run on the same fixed input set.
2. Keep temperature identical unless the task explicitly requires controlled variation.
3. Collect correctness metrics.
4. Collect latency and cost estimates.
5. Collect qualitative scores where relevant.

### Decision Rule

For each task, choose the cheapest model that meets the minimum quality threshold. Move to a stronger model only if the cheaper model fails the threshold on correctness or usefulness.

### LLM-as-a-Judge Policy

LLM-as-a-judge is allowed, but only with controls:

1. Use a judge model different from the model being evaluated.
2. Hide the identity of the candidate model from the judge.
3. Use a fixed rubric for each judged task.
4. Randomize answer order in pairwise comparisons.
5. Manually audit a sample of disagreements and close calls.

### Human Annotation Policy

Human annotation is mandatory for the most important correctness tasks:

- orchestrator intent labels
- question selector extraction labels
- grader gold labels
- profiling sanity labels

LLM judgments may support these tasks, but should not replace gold data for the main correctness claims.

## Test Matrix

## T1. Orchestrator Intent Classification

### Objective

Verify that `OrchestratorAgent` correctly classifies the latest student request into the intended task type.

### Component

- `src/agents/OrchestratorAgent.ts`
- `src/baml/baml_src/orchestrator_agent.baml`

### Dataset

Create a labeled dataset of chat snippets where only the final student message is scored. Include examples for:

- `Explanation`
- `Exercise`
- `Correction`
- `Hint`
- `Rephrasing`
- `Social`
- `OutOfScope`
- `Other`

Include hard cases:

- short answers after tutor clarification
- short answers after tutor quiz questions
- ambiguous follow-ups such as "about that one"
- hint requests that mention options
- content questions that might be mistaken for exercises

### Baselines

1. Simple rule-based keyword router.
2. Single generic prompt without the current detailed routing instructions.

### Metrics

- accuracy
- macro-F1
- per-class precision and recall
- confusion matrix

### Pass Criteria

1. High overall accuracy on the gold set.
2. No major confusion between `Correction`, `Hint`, and `Explanation`.
3. Outperform the rule-based baseline and the weaker prompt baseline.

## T2. Question Selector Extraction

### Objective

Verify that `QuestionSelectorAgent` correctly extracts requested topics and requested question types from student exercise requests.

### Component

- `src/agents/QuestionSelectorAgent.ts`
- `src/baml/baml_src/question_selector_agent.baml`

### Dataset

Create a labeled set of requests containing:

- specific supported topics
- mixed supported and unsupported topics
- no topic specified
- specific supported formats
- unsupported formats
- references that depend on prior chat context

The dataset must include expected values for:

- `topic_status`
- `topics`
- `type_status`
- `types`

### Baselines

1. Regex and keyword extraction.
2. Generic extraction prompt without explicit matching rules.

### Metrics

- exact match accuracy for full output
- exact match accuracy for `topic_status`
- exact match accuracy for `topics`
- exact match accuracy for `type_status`
- exact match accuracy for `types`

### Pass Criteria

1. Strong exact-match performance on supported topic and type extraction.
2. Correct handling of `Any` and `NotSupported`.
3. Better performance than regex extraction on context-dependent requests.

## T3. Question Selection and Reuse Policy

### Objective

Verify that the deterministic ranking logic in `QuestionAgent` selects better candidate questions than naive alternatives.

### Component

- `src/agents/QuestionAgent.ts`

### Dataset

Build replayable user-history scenarios with:

- different topic levels
- recent correct answers
- recent incorrect answers
- recent pending questions
- repeated topic exposure
- repeated question exposure
- mixed question types

Each scenario should include an expected preferred choice or expected top-ranked subset.

### Baselines

1. Random question selection.
2. Oldest eligible question.
3. Lowest difficulty only.

### Metrics

- top-1 agreement with expected choice
- top-k agreement with expected shortlist
- repeat-avoidance rate
- weak-topic prioritization rate
- diversity across recent topics and types

### Pass Criteria

1. The current ranking policy beats all naive baselines.
2. Recent exact repeats are strongly suppressed.
3. Weak topics are prioritized without excessive repetition.

## T4. Question Phrasing Quality

### Objective

Verify that the generated wording returned by `QuestionAgent` is better than raw database text and that profile-aware phrasing is useful.

### Component

- `src/baml/baml_src/question_agent.baml`

### Dataset

Use a fixed set of stored questions paired with several student profiles:

- low confidence and weak topic knowledge
- medium confidence and neutral profile
- high confidence and strong topic knowledge
- different preferred tones and detail levels

### Baselines

1. Raw stored question text with no model rewriting.
2. Same model without profile information.
3. Cheaper model with the same prompt structure.

### Metrics

Human and judge-based rubric scores for:

- clarity
- age appropriateness
- preservation of intended difficulty
- preservation of question meaning
- adaptation to profile
- absence of answer leakage

### Pass Criteria

1. Profile-aware generation improves clarity and appropriateness over raw text.
2. The chosen model does not leak answer hints.
3. The selected model offers the best quality-to-cost ratio among candidates.

## T5. Grading Quality

### Objective

Verify that `GraderAgent` assigns correct grade labels and useful feedback across question types.

### Component

- `src/agents/GraderAgent.ts`
- `src/baml/baml_src/grader_agent.baml`

### Dataset

Create a gold set of teacher-labeled student answers for:

- true/false
- multiple choice
- short answer
- open ended

For each item, include:

- the question
- the correction payload
- the student answer
- the gold grade label
- a short gold rationale summary for audit purposes

Include difficult cases:

- blank or irrelevant answers
- partially correct answers
- multiple-choice answers with multiple options selected
- semantically correct short answers with different wording
- vague open-ended answers

### Baselines

1. Deterministic exact matching where applicable.
2. Generic grading prompt without the current structured instructions.

### Metrics

- accuracy
- weighted F1
- per-class precision and recall
- feedback usefulness score
- hallucination rate in feedback

### Pass Criteria

1. High agreement with human grade labels.
2. Especially strong separation between `Correct` and `Incorrect`.
3. Feedback is concise, pedagogically useful, and factually aligned with the correction payload.

## T6. Profiling Update Quality

### Objective

Verify that `ProfilingAgent` updates the student profile conservatively and meaningfully, without unsupported jumps or invented evidence.

### Component

- `src/agents/ProfilingAgent.ts`
- `src/baml/baml_src/profiling_agent.baml`

### Dataset

Construct conversation windows with expected profile behavior:

- strong evidence of improvement
- repeated confusion and low performance
- contradictory evidence
- weak evidence only
- topic-specific evidence without enough support for a global change

For each case, create expected annotations for:

- direction of global change
- maximum allowed global change
- whether confidence should rise, fall, or stay moderate
- whether specific topic levels are justified
- whether strengths or difficulties are justified

### Baselines

1. No-update baseline.
2. Simple heuristic update from recent grades only.

### Metrics

- agreement on direction of global change
- boundedness compliance
- topic relevance score
- unsupported topic invention rate
- hallucination rate in strengths, difficulties, and summary

### Required Safety Checks

1. No `globalLevel` jump larger than 1.
2. No unsupported topic-level claims.
3. Conservative behavior under weak or contradictory evidence.

### Pass Criteria

1. More informative than the no-update baseline.
2. Safer and more grounded than naive heuristic updates in ambiguous cases.
3. Low hallucination rate and consistent boundedness.

## T7. Subject Retrieval Quality

### Objective

Verify that subject retrieval through `RagHandler` returns useful historical context for downstream generation.

### Component

- `src/server/services/RagHandler.ts`

### Dataset

Build a query set from curriculum topics and typical student requests. For each query, define:

- expected relevant chunks
- irrelevant but semantically nearby chunks
- whether the answer can be supported by the indexed material

### Baselines

1. No retrieval.
2. Keyword search if implemented or approximated offline.

### Metrics

- Precision@k
- Recall@k
- MRR
- judge-rated contextual usefulness
- downstream answer support rate

### Pass Criteria

1. Retrieved context is relevant and stable.
2. Retrieval improves judged answer quality over no-retrieval.
3. The chosen retrieval threshold is defensible from the metric curves.

## T8. Memory Retrieval Quality

### Objective

Verify that `MemoryRetrievalService` retrieves the most useful personalized memories rather than simply the nearest vectors.

### Component

- `src/server/services/MemoryRetrievalService.ts`
- `src/server/services/MemoryRetentionPolicy.ts`

### Dataset

Create seeded memory histories with known relevant and irrelevant items:

- preferences
- goals
- misconceptions
- strengths
- difficulties
- stale low-value memories
- recent high-value memories

Each query should define which memories should ideally be surfaced.

### Baselines

1. Pure vector similarity without reranking.
2. Recency-only ranking.

### Metrics

- hit rate on relevant memories
- Precision@k
- Recall@k
- misconception recall
- stale-memory suppression rate
- judge-rated personalization usefulness

### Pass Criteria

1. The current reranking outperforms pure vector retrieval.
2. High-value misconceptions and difficulties are retained.
3. Archived or stale memories are suppressed appropriately.

## T9. End-to-End API and Workflow Tests

### Objective

Verify that the backend works correctly as a system, not only as isolated components.

### Components

- auth routes
- chat routes
- profile routes
- queue triggers
- task dispatch
- agent-specific test endpoints

### Core Flows

1. User authentication flow.
2. Chat creation and message persistence.
3. Explanation request routed to explanation flow.
4. Exercise request routed to question selection and question generation.
5. Student answer routed to grading flow.
6. Hint request routed to hint flow.
7. Profiling trigger after the configured message threshold.

### Negative Flows

1. Missing chat or profile.
2. Unsupported exercise topic.
3. Unsupported question format.
4. Grading request with no pending question.
5. Retrieval returning no useful results.
6. Agent error propagating to safe user-facing fallback.

### Metrics

- HTTP response correctness
- expected database side effects
- queue job creation correctness
- workflow completion rate
- failure-mode correctness

### Pass Criteria

1. All critical flows complete successfully.
2. Error cases fail safely and predictably.
3. Database state matches expected workflow transitions.

## T10. Operational Performance and Cost

### Objective

Verify that chosen models are justified not only by quality, but also by runtime and cost.

### Scope

Measure per task:

- latency
- token usage if available
- estimated API cost
- failure rate
- retry rate if present

### Comparison

Measure these values for each candidate model tested under T1, T4, T5, and T6 at minimum.

### Pass Criteria

1. The chosen model meets minimum quality thresholds.
2. No model is selected purely for quality if a cheaper candidate performs equivalently.
3. Latency remains acceptable for interactive tutoring tasks.

## Software Correctness vs Thesis Evaluation

The thesis must distinguish two kinds of evidence:

### Software Correctness

This includes:

- unit tests for deterministic logic
- integration tests for routes and DB workflows
- contract tests for BAML converters and schemas

These tests prove the backend behaves correctly as software.

### Research Evaluation

This includes:

- offline gold-set evaluation
- baseline comparison
- model comparison
- retrieval usefulness studies
- judge-based qualitative scoring

These tests justify the thesis claims about system design and model choice.

Both are required.

## Suggested Public Interfaces and Types To Verify

The following interfaces deserve explicit contract checks because they connect LLM outputs to backend logic:

- `ActionType`
- `AgentForwardingType`
- `QuestionSelectorResult`
- `QuestionType`
- `QuestionGradeLabel`
- profiling output structure returned from BAML
- conversion functions between app types and BAML types

At minimum, contract tests should verify:

1. enum compatibility
2. required field presence
3. safe parsing of model output
4. behavior on unsupported or malformed values

## Reproducibility Requirements

Every experiment should log:

1. model name
2. temperature
3. prompt version
4. dataset version
5. execution timestamp
6. raw model output
7. parsed output
8. latency
9. token usage or cost estimate

For stochastic tasks, either:

1. fix randomness where possible, or
2. run multiple repetitions and report mean and variance

The thesis should include enough detail that another evaluator could reproduce the comparison.

## Result Tables Required For the Thesis

At the end of the evaluation, produce these summary tables:

1. Per-task metric table.
2. Per-model comparison table.
3. Error taxonomy table.
4. Latency and cost table.
5. Final chosen-model justification table.

### Final Model Justification Table

For each task, include:

- task name
- current production model
- candidate models tested
- main quality metrics
- latency
- estimated cost
- final chosen model
- reason for choice

This table is the main evidence for why each model was selected.

## Minimum Acceptance Standard

The thesis evaluation is only strong enough if all of the following are true:

1. Routing, extraction, and grading are validated against human-labeled gold data.
2. Retrieval is compared against at least one no-retrieval or weak baseline.
3. Model choice is justified using both quality and cost/latency.
4. End-to-end flows are tested beyond isolated agent prompts.
5. The thesis clearly separates prototype evidence from stronger unproven pedagogical claims.

## Immediate Next Steps

1. Create gold datasets for T1, T2, T5, and T6 first.
2. Add a small experiment harness that can run the same dataset against multiple models.
3. Add integration tests for the main API and workflow paths.
4. Store raw outputs and aggregate metrics in versioned result files.
5. Use the final summary tables directly in the thesis methodology and results chapters.
