# Memory Architecture Plan

This plan describes how to evolve the current memory system into a cleaner and more robust architecture.

The goal is to keep the current layered memory design, but improve long-term retrieval in a way that is both technically sound and easy to justify in the thesis.

The recommended direction is:

- `Pinecone` for RAG content retrieval
- `Postgres` as the source of truth for memory
- `pgvector` inside Postgres for semantic memory retrieval

This keeps external knowledge retrieval separate from user memory retrieval.

## 1. Architectural Goal

Build a memory architecture with clear separation of concerns:

- `Postgres` as the source of truth for structured memory state
- `pgvector` as the semantic retrieval layer for long-term memory
- `Pinecone` as the semantic retrieval layer for external RAG content
- background workers as the consolidation and indexing pipeline
- retrieval services as the ranking and filtering layer
- agents as the memory-aware generation layer

This makes the system easier to explain academically:

- structured persistence lives in the relational database
- semantic memory retrieval stays close to application state
- external factual retrieval remains isolated in the RAG subsystem
- retrieval logic sits between storage and generation

## 2. Why This Separation Is Better

The project has two different retrieval problems:

### External knowledge retrieval

This is classic RAG:

- historical content
- document chunks
- read-heavy retrieval
- large corpus search

This fits `Pinecone` well.

### User memory retrieval

This is not classic RAG.
It is application memory with:

- user ownership
- chat ownership
- relational links
- archival and supersede logic
- reinforcement logic
- transactional consistency needs

This fits `Postgres` much better.

Adding `pgvector` allows semantic search over memory while keeping the memory subsystem inside the main database.

For the thesis, this gives a stronger architecture than putting both concerns into Pinecone.

## 3. Proposed Component Roles

### Postgres

Postgres should continue to own:

- `Profile`
- `memory_checkpoint`
- `memory_episode`
- `memory_item`
- chat and message history

Postgres remains the authoritative source for:

- correctness
- relationships
- lifecycle state
- transactional updates

### pgvector

`pgvector` should support semantic retrieval over:

- `memory_episode`
- `memory_item`

The embeddings should stay attached to the same memory subsystem rather than being moved into a separate external service.

This keeps:

- memory writes simpler
- lifecycle control local
- retrieval consistent with relational state

### Pinecone

`Pinecone` should remain dedicated to RAG over external knowledge content.

It should not be responsible for user memory.

This keeps the RAG subsystem clean and avoids mixing:

- student memory
- tutoring state
- external historical knowledge

### Background Worker

The background worker should:

- consolidate recent raw messages into episodes and memory items
- generate embeddings for new memory entries
- store those embeddings in Postgres with `pgvector`
- keep indexing asynchronous and outside the main response path

### Retrieval Layer

The retrieval layer should be split by concern:

- one service for long-term memory retrieval from Postgres + `pgvector`
- one service for RAG retrieval from Pinecone

Then the explanation agent consumes both outputs in a controlled way.

## 4. Proposed Retrieval Flow

At answer time:

1. Load recent chat history from `Message`
2. Load the student `Profile`
3. Extract the current user question
4. Generate an embedding for that question
5. Query Postgres + `pgvector` for:
   - relevant `memory_item` candidates
   - relevant `memory_episode` candidates
6. Filter memory candidates by metadata:
   - same user
   - not archived
   - optional same-chat preference
7. Rerank memory candidates using application logic:
   - semantic similarity
   - confidence
   - salience
   - reinforcement count
   - freshness
   - type boosts such as `misconception` or `difficulty`
8. Query Pinecone for relevant RAG content
9. Inject into the explanation agent:
   - recent history
   - profile
   - selected semantic memories
   - selected episodic memories
   - selected RAG chunks

This creates a hybrid retrieval model with two parallel semantic sources:

- memory retrieval for personalization and continuity
- RAG retrieval for factual support

## 5. Proposed Write / Indexing Flow

After a tutor interaction completes:

1. Save the student and tutor messages
2. Trigger memory consolidation
3. Read unprocessed messages after the checkpoint
4. Distill them into:
   - one `memory_episode`
   - zero or more `memory_item`s
5. Save those records in Postgres
6. Generate embeddings for the new episode and memory items
7. Store embeddings in Postgres through `pgvector`
8. Advance the checkpoint

This preserves a strong separation:

- relational write path for memory truth
- semantic indexing inside the same memory database
- independent RAG indexing in Pinecone

## 6. Data Model Strategy

### Keep in Postgres

- all canonical memory records
- all relationships
- all lifecycle state
- all update logic
- embeddings for `memory_episode`
- embeddings for `memory_item`

This means the memory subsystem stays self-contained.

### Keep in Pinecone

- RAG document chunk embeddings
- chunk metadata needed for external knowledge retrieval

This means the RAG subsystem also stays self-contained.

## 7. Retrieval Strategy Recommendation

Do not use semantic similarity alone.

Use hybrid retrieval for memory:

- `pgvector` similarity as the primary recall step
- metadata filtering to avoid invalid candidates
- custom reranking to preserve tutoring logic

Recommended reranking factors:

- similarity score
- memory kind
- confidence
- salience
- reinforcement count
- recency
- same-chat bonus for episodes

This is more defensible than either:

- pure keyword search
- pure nearest-neighbor vector search

For RAG, Pinecone can continue using its current semantic retrieval behavior.

## 8. Memory Lifecycle Strategy

The architecture should define how memory changes over time.

Recommended rules:

- active memories can be reinforced by repeated evidence
- stale memories can decay in weight
- contradictory memories can be archived or superseded
- resolved misconceptions should stop being retrieved
- preferences can be updated when newer evidence appears

This is important because good memory retrieval is not only about relevance.
It is also about validity over time.

## 9. Reliability Requirements

Before or during semantic memory adoption, the memory pipeline should become safer.

Required improvements:

- serialize consolidation per chat
- make consolidation idempotent
- prevent duplicate episodes from concurrent jobs
- protect embedding updates from duplicate writes
- add retry-safe upserts

Without this, the semantic memory layer may index noisy or duplicated memory.

## 10. Evaluation Plan

To justify the architecture in the thesis, compare:

- current lexical retrieval
- semantic retrieval with `pgvector`
- hybrid retrieval with reranking

Evaluate using scenarios such as:

- direct topic repetition
- paraphrased follow-up questions
- vague references to previous discussions
- recurring misconceptions
- long-gap recall of old but relevant memory

Useful evaluation criteria:

- retrieval relevance
- personalization quality
- continuity across sessions
- reduction of repeated explanations
- robustness to wording variation

You can also explain why the final architecture uses two semantic retrieval systems:

- one for internal memory
- one for external knowledge

That is a strong architectural argument, not a weakness.

## 11. Suggested Implementation Phases

### Phase 1: Memory Schema Upgrade

- add `pgvector` support
- add embedding columns for `memory_episode`
- add embedding columns for `memory_item`
- keep the current lexical retrieval as fallback

### Phase 2: Embedding and Indexing

- generate embeddings for `memory_episode`
- generate embeddings for `memory_item`
- persist embeddings in Postgres

### Phase 3: Hybrid Memory Retrieval

- query `pgvector` at answer time
- rerank candidates with current business logic
- integrate results into `ExplanationAgent`

### Phase 4: Reliability and Lifecycle

- fix concurrency and idempotency
- add archive/supersede logic
- refine reinforcement and decay rules

### Phase 5: Evaluation

- compare lexical and semantic retrieval
- measure quality improvements
- document tradeoffs and architectural benefits

## 12. Recommended Thesis Positioning

The thesis argument should be:

- the system uses layered memory rather than raw transcript replay
- structured memory is persisted relationally
- semantic access to long-term user memory is handled inside Postgres with `pgvector`
- external knowledge retrieval is handled separately through Pinecone
- retrieval is hybrid, not purely lexical and not purely vector-based
- asynchronous workers decouple memory creation from interactive response generation

This gives a strong architectural narrative:

- persistence layer
- semantic memory retrieval layer
- external knowledge retrieval layer
- generation layer

That is cleaner than collapsing both memory and RAG into the same vector store.

## 13. Final Recommendation

Yes, this is the recommended structure:

- `Pinecone` for RAG
- `Postgres` + `pgvector` for long-term memory

That gives the project a cleaner, more mature, and more defensible architecture.

It also matches the actual nature of the two problems:

- RAG is external knowledge retrieval
- memory is application state plus semantic recall
