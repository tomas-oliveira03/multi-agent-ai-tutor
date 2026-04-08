# Memory Architecture Study

## Goal

You want memory that behaves more like human memory:

- recent context is easy to recall;
- older context is compressed and theme-based;
- past conversations can be resumed asynchronously;
- agents, especially the explanation agent, get useful memory without being flooded with context.

The right way to do this in this backend is not "store more chat". It is to separate memory into layers and retrieve only the minimum needed for the current agent.

## Current repo findings

The backend already has the beginnings of a memory system:

- `Message` is the raw source of truth for conversation history.
- there is already a `MemoryService` that centralizes recent-message retrieval with agent-specific windows.
- `OrchestratorAgent`, `SocialAgent`, `HintAgent`, and `ProfilingAgent` already use that shared short-term memory service.
- `ExplanationAgent` now also goes through the shared memory layer for recent chat history.
- `Profile` is already a compact long-term semantic memory about the student.
- `ProfileHistory` is already an example of "recent evidence in, compressed durable state out".
- there is now a first episodic memory layer with `MemoryEpisode`, `MemoryCheckpoint`, `MemoryRetrievalService`, and `MemoryConsolidationService`.
- the repo already has `ioredis`, BullMQ workers, and Docker Redis setup, which fits async memory consolidation well.

So the missing part is no longer the first memory layer. The missing part is typed long-term memory and better retrieval quality on top of the current episodic foundation.

## Recommendation in one sentence

Use three memory layers:

1. working memory = last X messages from the current chat;
2. episodic memory = compressed summaries of past conversation segments;
3. semantic memory = durable learner facts, preferences, misconceptions, and recurring themes.

Do not create a new online agent for every request. Create one memory retrieval service and one async memory distillation pipeline.

## What to build

### 1. Short-term memory

Do not create a new table for short-term memory. You already have it in `Message`.

What should change:

- keep the existing `MemoryService` as the single short-term memory entry point;
- finish adoption in any agent still bypassing it, especially `ExplanationAgent`;
- optionally add one higher-level retrieval method later if you want `recentMessages + long-term memory` from the same service boundary.

Suggested defaults:

- `OrchestratorAgent`: 8-10 messages
- `ExplanationAgent`: 6-8 messages
- `SocialAgent`: 4-6 messages
- `HintAgent`: 4-6 messages
- `GraderAgent`: usually only the active question + latest answer
- `ProfilingAgent`: 10-15 messages or last completed segment

Reason: not every agent needs the same memory depth, and the code is already moving in the right direction by treating recent history as infrastructure instead of ad hoc agent logic.

### 2. Long-term memory

Long-term memory should not be the full transcript. It should be compressed and typed.

I recommend two durable layers:

#### A. Episodic memory

This stores rough summaries of past conversation segments.

Use it for:

- "what happened last time we talked about this?"
- resuming old discussions;
- theme-based retrieval across chats.

#### B. Semantic memory

This stores distilled facts about the learner and recurring patterns.

Use it for:

- preferences;
- stable misunderstandings;
- recurring strengths and weaknesses;
- learning goals;
- recurring topic interest.

This fits your "human-like" target well:

- recent messages are exact;
- older memories become short summaries;
- the oldest memories are retrieved mostly as theme-level gist.

## Tables to add

### 1. `memory_episode`

Purpose: compressed summaries of conversation segments.

Suggested fields:

- `id`
- `user_id`
- `chat_id`
- `start_message_id`
- `end_message_id`
- `summary_short`
- `summary_long` nullable
- `theme_key`
- `theme_label`
- `importance`
- `confidence`
- `source_message_count`
- `created_at`

Notes:

- `summary_short` is what agents should usually receive.
- `summary_long` is for debugging or future richer recall.
- one episode should cover a small chunk, not the whole chat.

### 2. `memory_item`

Purpose: durable long-term memories extracted from episodes.

Suggested fields:

- `id`
- `user_id`
- `source_episode_id`
- `kind`
- `theme_key`
- `content`
- `confidence`
- `salience`
- `reinforcement_count`
- `first_seen_at`
- `last_seen_at`
- `created_at`
- `updated_at`
- `archived_at` nullable

Suggested `kind` values:

- `preference`
- `goal`
- `misconception`
- `strength`
- `difficulty`
- `topic_interest`
- `conversation_callback`

Notes:

- `conversation_callback` is useful for "you wanted to return to this later".
- `misconception` is especially valuable for the explanation agent.
- `reinforcement_count` lets repeated patterns become more retrievable over time.

### 3. `memory_theme`

Purpose: group episodes and memory items into themes across chats.

Suggested fields:

- `id`
- `user_id`
- `theme_key`
- `label`
- `summary`
- `memory_count`
- `last_seen_at`
- `created_at`
- `updated_at`

Notes:

- this table is optional for v1, but I would add it if "resume past conversations by theme" is a real product requirement;
- if you want the leanest start, put `theme_key` directly on `memory_episode` and `memory_item` first, then add `memory_theme` later.

### 4. `memory_checkpoint`

Purpose: support asynchronous processing safely.

Suggested fields:

- `id`
- `user_id`
- `chat_id`
- `last_processed_message_id`
- `last_processed_message_created_at`
- `updated_at`

Why it matters:

- the worker needs to know which messages were already consolidated;
- this avoids reprocessing the full chat every time;
- this makes the pipeline idempotent.

Important note:

- because `Message.id` is a UUID, do not rely on it for ordering by itself;
- use `created_at` as the primary cursor, and keep `last_processed_message_id` only as a tie-breaker or reference.

## Do you need new agents?

### Online request path

No, not a new runtime agent in the same sense as `ExplanationAgent` or `HintAgent`.

You need:

- the existing `MemoryService`
- a `MemoryRetrievalService` for long-term recall
- a `MemoryConsolidationWorker`

### Async memory extraction path

Yes, probably one new offline BAML prompt is worth it.

I would add a single memory distillation prompt, something like:

- `MemoryDistillerRequest`

Input:

- recent message segment
- current profile summary
- maybe previous theme candidates

Output:

- episode summary
- theme candidates
- durable memory candidates with `kind`, `content`, `confidence`, `salience`

This should run asynchronously, not on the user-facing request path.

I would not create separate "theme agent", "semantic memory agent", and "episodic memory agent" at the start. That is too much moving parts for this repo.

## Retrieval design

### Core rule

Every agent should ask for memory through one interface.

Example end-state shape:

```ts
MemoryService.getContext({
  userId,
  chatId,
  agent: "explanation",
  query: question,
})
```

Returned context:

- `recentMessages`
- `relevantEpisodes`
- `relevantMemories`
- `profileSnapshot`

### For the explanation agent

This is where long-term memory is most useful.

Recommended prompt budget:

- last 6-8 recent messages
- current question
- current `Profile`
- top 3-5 memory items
- top 1-2 episodic summaries
- external RAG chunks if needed

What to retrieve first:

- misconceptions about the same topic
- preferred explanation style
- unresolved threads from earlier chats
- repeated difficulties from the profile or memory items

Do not inject:

- full past chat summaries
- lots of weakly relevant memories
- memories with low confidence unless you phrase them internally as tentative

### For other agents

- `OrchestratorAgent`: mostly recent messages only; avoid long-term memory at first
- `SocialAgent`: can use a few preference or personal-context memories
- `HintAgent`: should mostly ignore long-term memory except topic difficulty
- `GraderAgent`: should rely on the active question and latest answer, not broad memory

## Async consolidation flow

Recommended flow:

1. user sends a message;
2. tutor replies normally;
3. after the response is stored, enqueue a memory consolidation job;
4. the worker reads messages after `memory_checkpoint`;
5. it chunks them into a small segment;
6. it generates an episode summary and memory candidates;
7. it upserts `memory_episode`, `memory_item`, and maybe `memory_theme`;
8. it advances the checkpoint.

When to consolidate:

- every 4-8 new messages;
- or when a chat has been idle for some time;
- or when a topic shift is detected.

The user-facing request should never wait for this.

Operational note:

- if you enqueue after every response, deduplicate jobs by `chat_id` so multiple fast messages do not create pointless overlapping work;
- Redis is already present in `docker-compose.yml`, so the remaining queue concern is deduplication and operational robustness, not missing infra.

## How to group conversations into themes

Start simple. Do not try to solve perfect topic clustering in v1.

Recommended strategy:

1. let the distiller emit 1-3 normalized theme labels;
2. map them to a stable `theme_key`;
3. if an existing theme for that user is very close, merge into it;
4. otherwise create a new theme.

Example themes:

- `revolucao_francesa`
- `liberalismo_portugal`
- `preference_short_explanations`
- `difficulty_cause_vs_consequence`

For v1, exact or normalized string matching is enough.

For v2, add embedding similarity for:

- matching new episodes to existing themes;
- retrieving semantically related memories.

## Vector search: yes or no?

### Best end-state

The cleanest long-term design is:

- Postgres tables as the source of truth
- vector embeddings for `memory_episode` and `memory_item`

That gives you:

- structured filtering by user, kind, confidence, theme;
- semantic retrieval when wording changes;
- full ownership of the memory state.

### Best fit for this repo right now

Right now the repo already uses Pinecone, but the local Postgres setup in `docker-compose.yml` is plain `postgres:16-alpine` with no pgvector extension.

So you have two good options:

#### Option A: fastest incremental path

- keep memory rows in Postgres
- keep semantic search out of v1
- retrieve by theme, kind, recency, and salience

This is enough to prove the product behavior.

#### Option B: best semantic retrieval without DB infra changes

- keep memory rows in Postgres
- store memory embeddings in Pinecone under a dedicated namespace per user or per memory domain

This works with the current stack, but it splits your memory system across two stores.

#### Option C: cleanest long-term architecture

- add pgvector to Postgres
- keep both memory rows and embeddings in the same database

This is the best end-state if memory becomes a core feature.

My recommendation:

- v1: Postgres only, no vector search yet
- v2: either Pinecone side-index or pgvector
- long-term: prefer pgvector if memory becomes central to the product

## How to make memory feel human

Do not implement fake hallucinated memory first.

The correct sequence is:

### Phase 1: faithful but compressed

- recent memory is exact
- old memory is summarized
- retrieval is sparse

### Phase 2: decayed recall

Add scoring that prefers:

- recent memories
- reinforced memories
- theme-level summaries over raw episodes when memories are old

This creates the effect of "remembering the gist, not the details".

### Phase 3: fuzzy reconstruction

Only if you really want that behavior later:

- allow older memories to be reconstructed from theme summaries instead of exact episode summaries;
- keep confidence low;
- never overwrite the underlying source transcript.

Important:

- do not let the tutor present low-confidence memory as fact;
- in a tutoring system, fake memory can become harmful personalization very quickly.

If you want human-like imperfection, do it through compression and decay first, not through fabricated facts.

## Why this is better than just passing more chat history

Because long context is usually the wrong solution here:

- it increases cost;
- it hurts response quality;
- it makes the model pay attention to stale details;
- it does not create reusable themed recall across chats.

Your current agents already hint at the correct direction: they fetch only a few recent messages. The next step is not "more history". The next step is "better memory objects".

## Where this plugs into the current codebase

The clean integration points in this repo are:

- `src/server/routers/chat.ts`
  - after storing the tutor response, enqueue memory consolidation work;
- `src/server/services/TaskDispatcher.ts`
  - do not put memory logic here beyond passing control to the right agent;
- `src/agents/ExplanationAgent.ts`
  - stop bypassing the shared short-term memory layer;
  - later add episodic-memory retrieval here first, because this is the agent that benefits most from it;
- `src/agents/OrchestratorAgent.ts`
  - already uses `MemoryService`; leave it mostly short-term only;
- `src/agents/ProfilingAgent.ts`
  - already uses `MemoryService`;
  - optionally reuse episodic summaries later instead of always reading raw recent messages;
- `src/agents/SocialAgent.ts` and `src/agents/HintAgent.ts`
  - already use `MemoryService`;
  - keep them short-term first and add long-term retrieval only if there is a strong product reason;
- `src/baml/baml_src/explanation_agent.baml`
  - add a small long-term memory field, not full transcript recall.

For the explanation prompt, I would extend the BAML input with something like:

```ts
relevant_memories: string[]
relevant_episodes: string[]
```

That keeps the prompt surface small and explicit.

## Current baseline

- `MemoryService` exists
- agent-specific short-term windows exist
- `OrchestratorAgent`, `SocialAgent`, `HintAgent`, `ProfilingAgent`, and `ExplanationAgent` already use shared short-term retrieval
- `memory_episode` and `memory_checkpoint` exist
- async consolidation exists and is enqueued after tutor responses
- `ExplanationAgent` already receives 1-2 relevant episodic summaries
- semantic memory as typed `memory_item` rows does not exist yet

## Updated implementation plan

### Phase 1

Completed.

What landed:

- `MemoryService` remains the short-term memory entry point
- `ExplanationAgent` now uses the shared short-term memory path
- `memory_episode` exists
- `memory_checkpoint` exists
- async consolidation is enqueued after tutor responses
- `MemoryDistillerRequest` exists
- a worker summarizes unconsolidated message segments into episodes
- `ExplanationAgent` receives relevant episodic summaries

### Phase 2

- create `memory_item`
- extract typed memory items from episodes
- retrieve top 3-5 memory items for `ExplanationAgent`
- deduplicate memory consolidation jobs by `chat_id`

Notes:

- basic theme normalization already exists on episode write;
- this phase should focus on semantic memory, not on redoing episodic plumbing.

### Phase 3

- optionally add `memory_theme` if theme-based cross-chat resume is a real product requirement
- improve retrieval quality for older memories with recency decay and reinforcement scoring
- consider embedding-based retrieval only after `memory_item` exists and simple retrieval shows real misses

Notes:

- a first version of cross-chat episodic recall already exists through episode retrieval by `user_id`;
- this phase should be about improving retrieval quality, not adding complexity by default.

## My recommendation for this codebase

If I were implementing this here, I would do it this way:

1. keep `Message` as raw short-term memory;
2. keep `Profile` as durable learner profile memory;
3. keep and extend the existing `MemoryService` for short-term retrieval rather than replacing it;
4. add `memory_episode` first for cross-chat resumability;
5. add `memory_item` second for explanation-agent personalization;
6. create one async memory distiller prompt, not many agents;
7. expose long-term memory to agents through a shared retrieval service;
8. avoid vector search until the basic behavior is validated.

That gives you the human-memory shape you want without making the system fragile too early.

## Sources

- LangChain short-term memory overview: https://docs.langchain.com/oss/javascript/langchain/short-term-memory
- LangChain memory overview: https://docs.langchain.com/oss/javascript/concepts/memory
- OpenAI conversations API reference: https://platform.openai.com/docs/api-reference/conversations/list-items
- Mem0 memory types: https://docs.mem0.ai/core-concepts/memory-types
- Mem0 memory operations: https://docs.mem0.ai/core-concepts/memory-operations
- pgvector README: https://github.com/pgvector/pgvector
