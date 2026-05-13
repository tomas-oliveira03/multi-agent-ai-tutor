# TASK2: Evidence-Weighted Adaptation Plan

## Goal

Strengthen the adaptation loop so it supports a clearer research claim:

- profiling should be event-driven, not triggered every 10 chat messages
- different kinds of learner evidence should be treated differently
- weak conversational evidence should not be allowed to rewrite mastery as if it were assessed performance
- profile updates should be bounded, validated, and auditable

## Core Idea

Split learner modeling into separate dimensions instead of one fuzzy profile:

- `mastery`: what the student appears able to do academically
- `friction`: where the student seems confused or currently struggling
- `preference`: how the student prefers explanations to be delivered
- `confidence`: how certain the system is about each inference

This makes the system fairer:

- repeated clarification requests are valid evidence of struggle
- but they should mainly affect `friction`, not directly lower `mastery`
- graded answers remain the strongest evidence for `mastery`

## Proposed Event Model

Introduce explicit learning events that are processed one by one.

```ts
type EvidenceStrength = "strong" | "medium" | "weak";

type LearningEventType =
  | "graded_answer"
  | "hint_request"
  | "rephrase_request"
  | "repeat_clarification"
  | "explicit_confusion"
  | "explicit_preference"
  | "topic_switch"
  | "off_topic";

interface LearningEvent {
  type: LearningEventType;
  chatId: string;
  profileId: string;
  topic?: string;
  strength: EvidenceStrength;
  direction?: "positive" | "negative" | "neutral";
  sourceMessageIds: string[];
  createdAt: Date;
  metadata?: Record<string, unknown>;
}
```

## Evidence Semantics

- `graded_answer`
  - strong evidence for `mastery`
  - correctness should influence `globalLevel` and `topicLevels`
- `hint_request`
  - medium evidence for `friction`
  - can indicate local struggle without proving lower mastery
- `rephrase_request`
  - weak-to-medium evidence for `friction`
  - may also indicate preference for more detail or simpler phrasing
- `repeat_clarification`
  - medium evidence for `friction` when repeated on the same topic
- `explicit_confusion`
  - weak evidence for `friction`
  - examples: "I don't get it", "I'm confused"
- `explicit_preference`
  - strong evidence for `preference`
  - examples: "explain more simply", "make it shorter"
- `off_topic`
  - no meaningful learner-model evidence

## Update Rules

Use deterministic or bounded update rules wherever possible.

### Mastery

- `globalLevel`
  - update mainly from `graded_answer`
  - keep bounds `1..5`
  - cap each update cycle to `+/- 1`
  - do not reduce only because the student asks for clarification

- `topicLevels[topic]`
  - update strongly from graded answers on that topic
  - allow only observed or known topics
  - keep bounds `1..5`
  - cap each update cycle to `+/- 1` per topic
  - repeated clarification can weakly nudge confidence down, but should not dominate

### Friction

- update from:
  - repeated clarification
  - hint requests
  - repeated incorrect or partial answers
- this is the right place to record current struggles
- examples:
  - "needs repeated reformulation on Liberal Revolution"
  - "shows confusion distinguishing causes and consequences"

### Preference

- update from explicit user requests and repeated behavior
- examples:
  - repeated requests for simpler explanations -> `preferedDetail = short`
  - repeated requests for guided questioning -> `preferedStyle = socratic`
- use enum validation and fall back to previous values when invalid

### Confidence

- high confidence when multiple strong signals agree
- medium confidence when evidence is limited but coherent
- low confidence when evidence is sparse, mixed, or mostly conversational
- clamp to `0..100`

## Simple Weighting Scheme

Use a small evidence weighting model:

- `strong = 1.0`
- `medium = 0.5`
- `weak = 0.2`

Illustrative topic-level aggregation:

```ts
masteryScoreDelta =
  1.0 * correctGrades
  - 1.0 * incorrectGrades
  - 0.5 * repeatedPartialPatterns
  - 0.2 * repeatedClarifications;
```

Then apply thresholds so not every event causes a state change.

## Validation Rules

The current system only safety-checks `globalLevel`. That should be extended to every persisted field.

Validate and merge profile updates before writing:

- `globalLevel`
  - integer, `1..5`, max delta `+/- 1`
- `confidence`
  - integer, `0..100`
- `topicLevels`
  - only accepted for allowed or observed topics
  - each value integer `1..5`
  - max delta `+/- 1` per topic
- `strengths` and `difficulties`
  - trim, dedupe, cap item count, cap string length
- `preferedStyle`, `preferedDetail`, `preferedTone`
  - enum-only
- `summary`
  - trimmed, bounded length

Important principle:

- raw LLM output should not be written directly into the persistent learner model
- if kept, raw output should be stored separately for audit/debug purposes

## Recommended Division of Responsibility

### Deterministic logic should own

- `globalLevel`
- `topicLevels`
- `confidence` calculation rules
- transition bounds
- accepted topics and enums

### LLM should assist with

- summarizing learner state
- phrasing `strengths` and `difficulties`
- interpreting ambiguous conversational cues

The LLM should not freely rewrite the full student profile.

## Repo Integration Plan

### 1. Replace message-count profiling trigger

Current issue:

- `src/server/services/TaskDispatcher.ts`
- profiling is triggered every 10 messages

Planned change:

- remove the `% 10` trigger
- move to event-driven profiling
- optionally debounce repeated event bursts

### 2. Emit strong evidence from grading

Insertion point:

- `src/agents/GraderAgent.ts`

Planned change:

- after a `ChatQuestion` is graded and marked `ANSWERED`, emit a `graded_answer` learning event
- include:
  - topic
  - grade
  - question type
  - chat/question identifiers

### 3. Emit weak/medium evidence from clarification behavior

Insertion points:

- `src/server/services/TaskDispatcher.ts`
- `src/agents/ExplanationAgent.ts`

Planned change:

- when the orchestrator routes to:
  - `REPHRASING`
  - `HINT`
  - repeated explanation on the same topic
- emit:
  - `rephrase_request`
  - `hint_request`
  - `repeat_clarification`

Optional:

- detect explicit confusion phrases in the latest student message
- detect explicit preference phrases

### 4. Rework profiling input

Current issue:

- `src/agents/ProfilingAgent.ts` mainly consumes a recent chat window and raw LLM profile output

Planned change:

- consume unprocessed `LearningEvent`s since the last profile checkpoint
- aggregate evidence by:
  - topic
  - event type
  - strength
  - recency
- derive bounded updates from those events

### 5. Add profile merge and validation layer

Planned change:

- create a `validateAndMergeProfile(currentProfile, proposedUpdate, evidenceSummary)` helper
- reject or sanitize invalid values
- preserve previous values when evidence is insufficient

### 6. Preserve auditability

Planned change:

- store profile snapshots in `ProfileHistory`
- consider also storing:
  - event counts used for the update
  - previous vs new bounded values
  - raw model proposal if needed for audit/debug

## Suggested Minimal Implementation

If time is limited, implement this in two phases.

### Phase 1

- replace the 10-message trigger
- trigger profiling after `graded_answer`, `hint_request`, and `rephrase_request`
- add validation for:
  - `confidence`
  - `topicLevels`
  - `preferences`
  - `summary`
- keep current profile schema mostly intact

### Phase 2

- introduce a dedicated `LearningEvent` entity/table
- add profile checkpointing by processed event
- derive `mastery` more deterministically from events
- reduce LLM authority over persisted state

## Research Framing

This design supports a stronger claim than the current implementation.

Instead of:

- "the profile is periodically rewritten by an LLM based on recent chat"

You can claim:

- "the learner model is updated continuously from typed learning events"
- "evidence is weighted by reliability"
- "conversational struggle informs friction and support needs"
- "assessed performance drives mastery updates"
- "state transitions are bounded, validated, and auditable"
- "LLM output is used as an interpretive aid, not as unchecked state mutation"

## Practical Fairness Principle

The core fairness rule is:

- asking for clarification is evidence that the student needs support
- it is not by itself proof of low mastery

So:

- clarification updates `friction`
- graded performance updates `mastery`
- mixed evidence lowers `confidence`

That separation is what makes the adaptation logic more scientifically defensible.
