# Mastery-Driven Exercise Selection V1

## Summary

Replace the current reactive profile-plus-heuristics flow with a small deterministic tutoring policy layered onto the existing system.

Keep Profile focused on learner preferences and narrative summary. Add separate curriculum and mastery state so exercise selection is driven by:

1. active learning goals,
2. prerequisite readiness,
3. due spaced review,
4. current mastery gap,
5. only then recency/diversity tie-breakers.

This plan targets a pragmatic v1, not a full tutor rewrite.

## Implementation Changes

### 1. Add explicit curriculum and mastery state

- Introduce a CurriculumTopic model with a stable key, display label, and default mastery target.
- Introduce a prerequisite edge model for topic-to-topic dependencies.
- Introduce a per-user TopicMasteryState model keyed by userId + topicKey with:
  - masteryScore 0-100
  - targetMastery default 80
  - status = not_started | diagnosing | learning | mastered | review_due
  - lastAssessedAt
  - nextReviewAt
  - consecutiveCorrect
  - consecutiveIncorrect
  - lastQuestionId
  - lastOutcome
- Introduce a LearningGoal model keyed by userId with:
  - topicKey
  - priority
  - source = student | tutor | inferred
  - status = active | paused | completed
  - targetMastery override nullable
- Keep Profile unchanged for style/detail/tone/summary, but stop treating topicLevels as the selector’s primary control signal. It becomes legacy/backward-
  compatibility data until retired.

### 2. Normalize question-bank linkage to curriculum topics

- Add a stable topicKey association for questions so exercise policy can reason over prerequisites without matching raw topic strings.
- Retain the existing human-readable topic label for prompt rendering and backward compatibility during migration.
- Seed an initial curriculum map from the current question bank topics and add authored prerequisite edges for the supported history curriculum.

### 3. Move policy from heuristics into a tutoring service

- Add a dedicated PedagogicalPolicyService or equivalent internal module that computes nextBestAction for a user.
- Policy order:
  1. If an active goal has unmet prerequisites, select the weakest prerequisite topic first.
  2. If any goal topic has nextReviewAt <= now, schedule review on that topic.
  3. Otherwise advance the highest-priority active goal with the largest mastery gap.
  4. If no goals exist, fall back to recent explicit student interest from memory GOAL or TOPIC_INTEREST, then to general weak-topic remediation.
- Replace the current QuestionAgent.rankQuestions primary logic with:
  - filter to the chosen target topic
  - choose question difficulty from mastery band
  - prefer Bloom progression within band
  - avoid exact repeats unless policy explicitly requests review
  - use recency/diversity only as secondary tie-breakers
- Keep QuestionSelectorAgent only for interpreting the student’s immediate request for topic/type constraints. It should not decide pedagogy.

### 4. Update mastery state from graded outcomes

- Add a post-grading update path that writes to TopicMasteryState whenever an exercise is answered and graded.
- Default update policy:
  - correct: increase mastery modestly, increment consecutive correct, schedule longer review interval
  - partial: small increase or no change, short review interval
  - incorrect: decrease mastery, increment consecutive incorrect, schedule near-term review
- Default spaced review intervals:
  - incorrect: 1 day
  - partial: 3 days
  - first correct after weakness: 7 days
  - repeated correct: 14 then 30 days
- Trigger mastery updates from graded exercise outcomes, not from the periodic profiling task.
- Keep ProfilingAgent for qualitative summary/preferences only; it may read mastery state but should not be the source of truth for instructional progression.

### 5. Use existing memory system only for goal discovery

- Reuse existing GOAL and TOPIC_INTEREST memories as inputs for creating or reprioritizing LearningGoal records.
- Do not use memory retrieval as the source of prerequisite structure.
- Add a small reconciliation job or inline hook that converts high-confidence goal memories into active goals when no explicit goal already exists for that
  topic.

## API / Interface Changes

- GET /profile or equivalent profile payload should include:
  - active learning goals
  - topic mastery states for relevant topics
  - due reviews count
- Internal selector interface should change from “topics/types only” to a richer policy input/output, for example:
  - input: userId, optional requested topics/types, recent attempts
  - output: nextBestAction, topicKey, questionType, difficultyBand, selectionReason
- Grading flow should emit enough structured outcome data to update mastery state deterministically.

## Test Plan

- Migration test: existing users and questions remain usable after seeding curriculum topics and default mastery records.
- Policy tests:
  - active goal with unmet prerequisite selects prerequisite topic
  - due review outranks new-goal progression
  - higher-priority goal outranks lower-priority goal
  - explicit user-requested topic constrains selection without bypassing safety checks for unsupported topics
- Mastery update tests:
  - incorrect answer schedules near-term review and lowers mastery
  - repeated correct answers lengthen review interval and can transition to mastered
  - partial answers do not prematurely mark mastery
- Selection tests:
  - unsupported question type still returns the current fallback response
- Regression tests:
  - explanation/hint/social flows remain unchanged
  - profiling still updates summary/preferences without overwriting mastery state

## Assumptions

- This is a v1 for the existing history tutor and question bank, not a generic curriculum platform.
- Prerequisite structure is author-curated and seeded manually for supported topics.
- Default mastery target is 80/100 unless a goal overrides it.
- Existing topicLevels stays temporarily for compatibility and can be removed in a later cleanup once all consumers switch to TopicMasteryState.
- If no explicit or inferred goal exists, the system falls back to weakest-topic remediation rather than open-ended question sampling.
