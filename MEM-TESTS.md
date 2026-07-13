# Memory Retrieval Benchmark

This document explains how the memory benchmark works, what it measures, and how to interpret the current results.

## Purpose

This benchmark tests the central memory claim in the thesis:

- given a query and a pool of candidate memories
- does the current ranking strategy put the most useful memory first
- and does it do better than weaker alternatives

This is a retrieval-ranking benchmark for `MemoryRetrievalService`.

It is not an end-to-end tutor-response benchmark.

## Where It Lives

Main files:

- `src/tests/MemoryRetrieval/test-suite.ts`
- `src/tests/MemoryRetrieval/shared.ts`
- `src/tests/MemoryRetrieval/inputs/cases.ts`
- `src/tests/MemoryRetrieval/outputs/results.json`
- `src/tests/MemoryRetrieval/outputs/summary.json`

Run it with:

```bash
npm run test:memory-retrieval
```

## Systems Compared

The suite evaluates four systems on the same cases:

1. `current-reranked`
2. `pure-vector`
3. `recency-only`
4. `no-memory`

### `current-reranked`

This uses the real reranking logic from `MemoryRetrievalService`.

Each candidate starts from vector similarity and then adds:

- salience
- confidence
- retention score from `MemoryRetentionPolicy`
- kind-specific boosts
- state adjustment

Important state behavior:

- `active` gets a small positive adjustment
- `weak` gets a penalty
- `archived` gets a very large penalty

### `pure-vector`

This sorts only by vector similarity.

It is the simplest semantic baseline.

### `recency-only`

This sorts only by `lastSeenAt`, newest first.

It tests the naive “most recent memory wins” idea.

### `no-memory`

This returns nothing.

It is the lower bound baseline.

## Why The Benchmark Is Offline

The benchmark uses fixed seeded candidate pools instead of live retrieval.

That is intentional.

It isolates the decision you need to defend in the thesis:

- not “can the database return candidates at all?”
- but “once plausible candidates exist, does my ranking policy choose the right ones?”

This makes the benchmark:

- reproducible
- directly comparable across systems
- independent from live Qdrant state
- stable across runs because the suite fixes a benchmark reference time

## Dataset Shape

The dataset is generated in `src/tests/MemoryRetrieval/inputs/cases.ts`.

Current dataset size:

- `52` total cases
- `48` targeted retrieval cases
- `4` abstention cases
- candidate count ranges from `5` to `8`
- average candidate count is about `6.13`

Each case contains:

- `scenarioTag`
- `description`
- `query`
- `seededMemories`
- `relevantMemoryIds`
- `acceptableMemoryIds`
- `staleDistractorIds`
- `notes`

Each seeded memory includes the ranking-relevant fields:

- `kind`
- `content`
- `themeKey`
- `vectorScore`
- `state`
- `confidence`
- `salience`
- `reinforcementCount`
- `retrievalCount`
- recency fields such as `lastSeenDaysAgo`

## Scenario Families

The benchmark now covers these scenario families:

- `misconception_vs_recent_preference` x4
- `misconception_vs_high_vector_archived` x4
- `misconception_vs_same_topic_weak` x3
- `difficulty_vs_recent_callback` x4
- `difficulty_vs_same_topic_stale` x4
- `difficulty_vs_generic_strength` x3
- `goal_vs_preference_conflict` x4
- `goal_vs_topic_interest_conflict` x4
- `callback_direct_intent` x4
- `topic_interest_should_win` x3
- `preference_or_strength_should_win` x3
- `mixed_query_two_relevant` x3
- `mixed_query_relevant_vs_acceptable` x2
- `recency_trap_old_but_right` x3
- `unsupported_or_empty_query` x4

This is intentionally learning-heavy:

- many cases are about misconceptions, difficulties, and goals
- but the benchmark also checks that preferences, strengths, interests, and callbacks can still win when they truly should

## Metrics

The suite now separates all-case reporting from targeted-only reporting.

That matters because abstention cases should not dilute the main retrieval metrics.

### Aggregate metrics

Main aggregate outputs:

- `all_case_precision_at_1`
- `all_case_precision_at_3`
- `all_case_precision_at_5`
- `targeted_precision_at_1`
- `targeted_precision_at_3`
- `targeted_precision_at_5`
- `targeted_recall_at_5`
- `targeted_mrr`
- `targeted_hit_rate`
- `stale_suppression_rate`
- `archived_suppression_rate`
- `misconception_recall`
- `expected_empty_success_rate`

### What they mean

`targeted_precision_at_1`

- for non-abstention cases, did the first returned memory match the relevant or acceptable set

`targeted_mrr`

- how early the first useful memory appears
- `1.0` means the first useful memory was always rank 1

`targeted_hit_rate`

- whether at least one useful memory appeared in the top-5

`stale_suppression_rate`

- whether stale distractors stayed below the first relevant memory

`archived_suppression_rate`

- whether archived memories stayed below the first relevant memory

`expected_empty_success_rate`

- whether empty or whitespace-only queries correctly returned nothing

## Important Evaluation Detail

The benchmark is slightly harsher than the online path.

In live retrieval:

- archived memories are filtered before reranking

In this benchmark:

- archived memories are still included in some candidate pools on purpose

That lets the benchmark test whether the reranker pushes them down correctly.

So “archived suppression” here means:

- archived memories do not outrank the first relevant memory

It does not mean:

- archived memories never appear anywhere in the ranked top-k

## Current Results

Current aggregate summary from `src/tests/MemoryRetrieval/outputs/summary.json`:

| system | targeted P@1 | targeted MRR | targeted recall@5 | targeted hit rate | stale suppression | archived suppression | empty-query success |
|---|---:|---:|---:|---:|---:|---:|---:|
| current-reranked | 1.0000 | 1.0000 | 0.9688 | 1.0000 | 1.0000 | 1.0000 | 1.0000 |
| pure-vector | 0.1250 | 0.3872 | 0.9028 | 0.9375 | 0.6875 | 0.0000 | 1.0000 |
| recency-only | 0.0000 | 0.2847 | 0.9375 | 0.9375 | 1.0000 | 1.0000 | 1.0000 |
| no-memory | 0.0000 | 0.0000 | 0.0000 | 0.0000 | 1.0000 | 1.0000 | 1.0000 |

All-case `P@1`:

- `current-reranked`: `0.9231`
- `pure-vector`: `0.1154`
- `recency-only`: `0.0000`
- `no-memory`: `0.0000`

Why `current-reranked` all-case `P@1` is `0.9231` instead of `1.0`:

- the 4 abstention cases count as zero for `P@1`
- targeted-only `P@1` is the real retrieval headline

## What These Results Support

The benchmark currently gives strong evidence for these claims:

1. Your reranking strategy is much better than pure vector similarity at putting the right memory in rank 1.
2. Your reranking strategy is much better than recency-only ranking at putting the right memory in rank 1.
3. Archived-memory suppression works exactly as intended in the benchmark stress cases.
4. Stale distractors are handled much better by the reranked system than by pure vector ranking.
5. The system abstains correctly on empty and whitespace-only retrieval queries.

The most important result is:

- `current-reranked` achieves `targeted_precision_at_1 = 1.0`
- and `targeted_mrr = 1.0`

That means:

- in every targeted retrieval case
- the first useful memory was at rank 1

## Scenario-Level Signal

The benchmark now writes a per-scenario breakdown for every system.

For the current reranked system:

- every targeted scenario family currently has `targeted_precision_at_1 = 1.0`
- every targeted scenario family currently has `targeted_mrr = 1.0`

That matters because the result is not carried by a single easy scenario type.

It holds across:

- misconception cases
- difficulty cases
- goal cases
- callback cases
- topic-interest cases
- mixed-query cases
- recency-trap cases

## What The Weak Baselines Reveal

### Pure vector

`pure-vector` still retrieves something useful often enough to get:

- `targeted_hit_rate = 0.9375`

But it is poor at putting the right thing first:

- `targeted_precision_at_1 = 0.1250`
- `targeted_mrr = 0.3872`

It also fails completely on archived suppression:

- `archived_suppression_rate = 0.0000`

That is a strong result for the thesis, because it shows similarity alone is not enough.

### Recency-only

`recency-only` is also weak on first-rank usefulness:

- `targeted_precision_at_1 = 0.0000`
- `targeted_mrr = 0.2847`

It still hits something useful fairly often:

- `targeted_hit_rate = 0.9375`

But it does not rank the most useful memory first.

That is exactly the failure mode the benchmark was meant to expose.

## Example Interpretations

### Archived high-vector trap

Some cases deliberately include an archived memory with the best raw vector score.

Expected behavior:

- pure similarity should be tempted by it
- the reranker should penalize it heavily

Observed behavior:

- `pure-vector` fails archived suppression globally
- `current-reranked` keeps archived suppression at `1.0`

### Recency trap

Some cases deliberately make the correct memory older but strongly reinforced, while several fresher distractors look superficially competitive.

Expected behavior:

- recency-only should fail badly
- the reranker should still surface the old but pedagogically valuable memory first

Observed behavior:

- `recency-only` performs poorly on `targeted_precision_at_1` and `targeted_mrr`
- `current-reranked` still keeps perfect rank-1 usefulness

## Remaining Caveat

The benchmark is now much better than the earlier 24-case version, but one limitation remains:

- it is still a synthetic seeded benchmark

That is acceptable for the core retrieval claim, because it provides precise ground truth and controlled comparisons.

But it does not by itself prove:

- that final tutor answers are better end-to-end

That should be a separate downstream study.

## Recommended Next Step

Given that memory is central to the thesis, the next experiment should not replace this benchmark.

It should complement it.

Best next step:

- add an end-to-end `ExplanationAgent` ablation study comparing:
  - with memory retrieval
  - without memory retrieval
  - possibly with weak retrieval baselines

That would let you argue both:

1. the ranking policy is internally better
2. and the better ranking improves actual tutoring output
