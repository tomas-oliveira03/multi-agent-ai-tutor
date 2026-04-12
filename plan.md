# Memory Retrieval Migration Plan

## Goal

Replace the current lexical retrieval logic for `MemoryEpisode` and `MemoryItem` with a Qdrant-based vector retrieval pipeline, while keeping Postgres as the source of truth for writes and relational data.

The target design is:

- one shared Qdrant memory collection: `QDRANT_MEMORY_COLLECTION`
- both episodes and memory items stored in that collection
- `entity_type` payload field used to distinguish `episode` vs `memory_item`
- hard filter by `userId`
- soft boost for same `chatId` on episodic retrieval
- hybrid ranking: vector similarity first, metadata boosts second
- immediate upsert to Qdrant on write
- one-time backfill for existing Postgres memory data

## Current Problems

The current `MemoryRetrievalService` has several structural limits:

- retrieval is lexical only, based on token overlap
- retrieval only considers a recent window instead of the full user memory set
- semantic matches with different wording are likely missed
- memory episodes and memory items are ranked with hand-tuned heuristics before any semantic retrieval step
- nothing written by `MemoryConsolidationService` is embedded or indexed in Qdrant

This means the current memory system is useful but shallow. It favors recent exact-token overlap over durable semantic relevance.

## Target Architecture

### Source of Truth

Postgres remains the source of truth for:

- `MemoryEpisode`
- `MemoryItem`
- dedupe rules
- update history
- foreign keys and relational integrity

Qdrant becomes a retrieval index only.

### Qdrant Collection Shape

Use a single collection: `QDRANT_MEMORY_COLLECTION`.

Each point should contain:

- `id`: UUID
- `vector`: OpenAI `text-embedding-3-small`
- `payload.id`: Postgres row id
- `payload.entity_type`: `"episode"` or `"memory_item"`
- `payload.user_id`
- `payload.chat_id` for episodes, nullable for memory items if needed
- `payload.source_episode_id` for memory items
- `payload.theme_key`
- `payload.kind` for memory items
- `payload.confidence`
- `payload.importance` for episodes
- `payload.salience` for memory items
- `payload.reinforcement_count` for memory items
- `payload.created_at`
- `payload.last_seen_at`
- `payload.archived_at`
- `payload.content_text`: retrieval text used to build the embedding

### Embedding Text Strategy

Define explicit embedding text builders instead of embedding raw fields ad hoc.

For episodes, embed something like:

- `Tema: {themeLabel}`
- `Chave: {themeKey}`
- `Resumo curto: {summaryShort}`
- `Resumo longo: {summaryLong}`

For memory items, embed something like:

- `Tipo: {kind}`
- `Tema: {themeKey}`
- `Conteúdo: {content}`

This should be implemented in one dedicated mapper module so write and backfill paths use the exact same text construction.

## Retrieval Strategy

### Query Flow

For both episodes and memory items:

1. create a query embedding with `text-embedding-3-small`
2. search `QDRANT_MEMORY_COLLECTION`
3. hard-filter by `user_id`
4. hard-filter by `entity_type`
5. apply hybrid reranking in application code
6. return formatted strings to the calling agent

### Hard Filters

Always filter by:

- `user_id`
- `entity_type`

Additionally for memory items:

- exclude `archived_at != null`

Do not hard-filter episodes by `chatId`. That should remain a ranking boost, not a retrieval boundary.

### Hybrid Ranking

Vector similarity should be the primary signal, but not the only one.

Recommended ranking formula:

- base score: Qdrant similarity score
- same `chatId` boost for episodes
- recency boost
- `importance` boost for episodes
- `confidence` boost for both
- `salience` boost for memory items
- `reinforcementCount` boost for memory items
- `kind` boost for memory items, preserving the current preference for misconception/difficulty/callback memories

Important constraint:

- metadata boosts should be small enough that a semantically bad match cannot beat a strong semantic match

### Retrieval Limits

Recommended initial retrieval pattern:

- query Qdrant for a larger candidate pool, e.g. `top 12` or `top 16`
- rerank in application code
- return final `limit` values to callers

This is better than asking Qdrant for exactly the final count because hybrid reranking needs slack.

## Write Path Changes

### Immediate Upsert on Write

`MemoryConsolidationService` should upsert vectors immediately after Postgres write success.

The transaction boundary should be:

1. write episode and memory items in Postgres
2. commit transaction
3. upsert corresponding vectors to Qdrant

Do not put Qdrant network calls inside the DB transaction.

Reason:

- database transactions should stay short
- Qdrant/OpenAI failures should not roll back already-valid Postgres memory writes

### Failure Handling

If Qdrant upsert fails after Postgres commit:

- log the failure clearly
- keep Postgres state intact
- mark the record for retry or rely on a reconciliation/backfill script

This means the migration plan should include a resync mechanism, not assume real-time upserts never fail.

## Backfill and Sync

### One-Time Backfill Script

Create a dedicated script to backfill existing `MemoryEpisode` and `MemoryItem` rows into `QDRANT_MEMORY_COLLECTION`.

The script should:

- page through Postgres rows by user
- build embedding text deterministically
- create embeddings in batches
- upsert points into Qdrant
- skip archived memory items if desired, or include them with payload and filter later
- be resumable

### Stable Point IDs

For memory indexing, use stable deterministic point ids derived from Postgres ids, not random UUIDs.

Reason:

- backfills and retries must be idempotent
- updates to existing episodes/items should replace the same point
- resync logic becomes simple and safe

This is different from the current subject-content hydrator, where random ids were accepted because the collection is only loaded once when empty.

### Reconciliation Script

Add a second script or mode that:

- scans for memory rows missing from Qdrant
- reindexes rows whose content changed
- can be run manually after incidents

This is the safety net for any OpenAI or Qdrant failure during normal writes.

## Implementation Plan

### Phase 1: Shared Vector Mapping Layer

Create a memory-vector mapping module responsible for:

- converting `MemoryEpisode` to embedding text + payload
- converting `MemoryItem` to embedding text + payload
- generating deterministic Qdrant point ids from Postgres ids

Deliverables:

- one mapper for episodes
- one mapper for memory items
- unit-testable pure functions

### Phase 2: Qdrant Memory Index Service

Create a dedicated service, separate from `RagHandler`, for memory indexing and retrieval.

Suggested responsibilities:

- `upsertEpisode`
- `upsertMemoryItem`
- `upsertEpisodeAndItems`
- `searchEpisodes`
- `searchMemoryItems`

Deliverables:

- a `MemoryVectorIndexService`
- shared Qdrant filter builders
- shared embedding helper for memory queries

### Phase 3: Backfill Script

Add a script to index all historical memory data into `QDRANT_MEMORY_COLLECTION`.

Deliverables:

- paginated Postgres reader
- batched embeddings
- batched Qdrant upserts
- progress logging

### Phase 4: Retrieval Migration

Refactor `MemoryRetrievalService` so it:

- stops using token overlap as the primary retrieval mechanism
- calls `MemoryVectorIndexService`
- applies hybrid reranking after Qdrant search
- preserves the current output formatting contract

Deliverables:

- vector-first `getRelevantEpisodes`
- vector-first `getRelevantMemories`
- temporary debug logging for score inspection

### Phase 5: Write-Side Integration

Update `MemoryConsolidationService` so new episodes and memory items are indexed into Qdrant immediately after DB commit.

Deliverables:

- post-commit upsert flow
- logging for success/failure
- retry/reconciliation note in code comments or docs

### Phase 6: Cleanup

After vector retrieval is stable:

- remove old lexical ranking code from `MemoryRetrievalService`
- keep only formatting and any lightweight reranking helpers still needed
- update docs to reflect the new retrieval model

## Recommended Data Model Decisions

### Keep Postgres Fields

Do not add embedding columns to Postgres.

Reason:

- embeddings are already externalized to Qdrant
- storing them in Postgres adds weight without helping the runtime path

### Keep Existing Memory Tables

No major schema redesign is needed to start.

The existing `MemoryEpisode` and `MemoryItem` tables already hold enough information for:

- embedding text construction
- filtering
- reranking
- backfill

Possible future schema additions, only if useful:

- `vectorIndexedAt`
- `vectorContentHash`
- `vectorSyncStatus`

These are optional, not required for the first migration.

## Retrieval Quality Plan

### Baseline Evaluation

Before deleting the lexical code, compare old vs new retrieval on a fixed set of real prompts.

Create a small evaluation set of:

- explanation questions
- follow-up questions on prior confusion
- prompts that should retrieve memory items
- prompts that should retrieve episodic summaries

For each query, inspect:

- whether relevant memory is returned
- ranking quality of top results
- whether same-chat episodes are boosted appropriately
- whether archived memory items stay excluded

### Debug Logging

Temporarily log:

- vector score
- reranked score
- returned entity id
- entity type
- short preview

This should be especially useful during rollout and can later be reduced.

## Risks

### Partial Index Drift

Postgres may succeed while Qdrant/OpenAI fails.

Mitigation:

- post-commit indexing only
- reconciliation script
- clear logs

### Overweight Metadata Boosts

If metadata boosts are too large, semantically weaker matches can outrank better matches.

Mitigation:

- start with small boosts
- validate on real prompts

### Single Shared Collection Complexity

A shared memory collection is the right tradeoff, but payload filters must stay disciplined.

Mitigation:

- centralize payload schema
- centralize filter builders

## Concrete File-Level Work

Expected files to add or change:

- `src/server/services/MemoryRetrievalService.ts`
- `src/server/services/MemoryConsolidationService.ts`
- `src/server/services/MemoryVectorIndexService.ts`
- `src/server/services/memoryVectorMapper.ts`
- `src/lib/qdrant.ts`
- `src/scripts/memoryBackfill.ts`
- `src/config/index.ts` only if new env vars become necessary

## Recommended Order of Execution

1. Add memory vector mapping helpers.
2. Add `MemoryVectorIndexService`.
3. Add backfill script for historical episodes/items.
4. Run backfill into `QDRANT_MEMORY_COLLECTION`.
5. Refactor `MemoryRetrievalService` to use vector search + hybrid reranking.
6. Integrate immediate post-commit upserts into `MemoryConsolidationService`.
7. Evaluate retrieval quality and tune boosts.
8. Remove obsolete lexical retrieval code.

## Success Criteria

The migration is complete when:

- memory retrieval no longer depends on token overlap over recent rows
- both episodes and memory items are searchable through `QDRANT_MEMORY_COLLECTION`
- writes to memory data are reflected in Qdrant automatically
- backfill exists for historical memory data
- retrieval is filtered by `userId`
- episodes receive same-chat soft boosts, not hard filters
- the old lexical path can be safely removed
