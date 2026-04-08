# Memory System: Current Implementation

This document explains how memory works in the current codebase, based on the actual implementation.

Relevant files:

- `src/server/services/MemoryService.ts`
- `src/server/services/MemoryConsolidationService.ts`
- `src/server/services/MemoryRetrievalService.ts`
- `src/agents/ExplanationAgent.ts`
- `src/agents/ProfilingAgent.ts`
- `src/server/routers/chat.ts`
- `src/db/entities/MemoryCheckpoint.ts`
- `src/db/entities/MemoryEpisode.ts`
- `src/db/entities/MemoryItem.ts`
- `src/db/entities/Profile.ts`
- `src/baml/baml_src/memory_distiller.baml`

## High-level idea

In this backend, memory is split into two practical layers:

1. Short-term memory
   This is the recent raw chat history from the `Message` table.

2. Long-term memory
   This is compressed and persistent memory derived from conversations:
   - `Profile` stores a durable summary of the student.
   - `memory_episode` stores summarized chunks of conversation.
   - `memory_item` stores durable semantic facts extracted from episodes.
   - `memory_checkpoint` tracks how far each chat has already been distilled.

So the system does **not** treat "memory" as one big transcript. It keeps recent messages raw, and older information compressed.

## Short-term memory

Short-term memory is implemented by `MemoryService`.

It reads directly from the `Message` table and returns the most recent messages for a chat. The service fetches rows in descending order for efficiency, then sorts them back into chronological order before returning them.

Per-agent short-term windows:

- `ExplanationAgent`: 8 messages
- `OrchestratorAgent`: 10 messages
- `SocialAgent`: 5 messages
- `HintAgent`: 5 messages
- `ProfilingAgent`: 10 messages

This means short-term memory is:

- exact, because it is raw message text
- chat-scoped, because it is fetched by `chatId`
- intentionally small, because each agent gets only the last few turns it needs

## Long-term memory

There are two different long-term mechanisms in the current code.

### 1. Profile as long-term learner memory

`Profile` is a durable summary of the student. It stores:

- `globalLevel`
- `confidence`
- `topicLevels`
- `strengths`
- `difficulties`
- preferred style, detail, and tone
- `summary`

This is updated by `ProfilingAgent`, which reads the recent chat window from `MemoryService`. The profiling task is triggered every 10 messages in a chat.

This is already a form of long-term memory because it persists across requests and is used to personalize future answers.

### 2. Episodic and semantic memory

The newer long-term memory pipeline uses three tables:

- `memory_checkpoint`
- `memory_episode`
- `memory_item`

These are built asynchronously after chat activity.

## When long-term memory gets created

The flow starts in `src/server/routers/chat.ts`.

When a student sends a message:

1. The student message is inserted into `Message`.
2. The orchestrator chooses the responding agent.
3. The tutor response is generated and inserted into `Message`.
4. `sendMemoryConsolidation({ chatId, userId })` is called.

That enqueues a BullMQ task named `memory-consolidation`.

The worker later runs `MemoryConsolidationService.consolidateChat(chatId, userId)`.

## How the distiller works

The distiller is implemented in two layers:

- orchestration logic in `MemoryConsolidationService`
- LLM prompt/schema in `src/baml/baml_src/memory_distiller.baml`

### Step 1: Find pending messages

`MemoryConsolidationService` checks `memory_checkpoint` for the chat and then loads messages that come **after** the last processed message.

Rules:

- minimum messages to consolidate: `4`
- maximum messages per episode: `8`

If there are fewer than 4 pending messages, consolidation does nothing and returns `false`.

So the system only creates long-term memory when there is enough conversation to summarize meaningfully.

### Step 2: Send the segment to the distiller

The service builds this payload:

- `chatHistory`: the selected message segment
- `profile_summary`: the current student profile summary, if it exists

The LLM is asked to return a `MemoryEpisodeSummary` with:

- `summary_short`
- `summary_long`
- `theme_key`
- `theme_label`
- `importance`
- `confidence`
- `memory_items`

Each `memory_item` candidate has:

- `kind`
- `content`
- `confidence`
- `salience`

Important behavior from the prompt:

- it must only use what is explicit in the segment
- it should produce a short reusable episode summary
- it can emit 0 to 4 semantic memory items
- item kinds are restricted to:
  - `preference`
  - `goal`
  - `misconception`
  - `strength`
  - `difficulty`
  - `topic_interest`
  - `conversation_callback`

So the distiller is not storing the raw chat again. It is compressing the chat into one episode plus a few durable semantic facts.

## `memory_checkpoint` table

`memory_checkpoint` is the progress marker for distillation.

Main fields:

- `userId`
- `chatId`
- `lastProcessedMessageId`
- `lastProcessedMessageCreatedAt`
- `updatedAt`

What it does:

- there is one checkpoint per chat because `chatId` is unique
- it tells the consolidator where to resume
- it prevents already-processed messages from being distilled again as new episodes

How it is used:

- if no checkpoint exists yet, the first successful consolidation creates one
- after each successful consolidation, the checkpoint is moved to the last message of the distilled segment

Without this table, the worker would not know which messages are new and which were already summarized.

## `memory_episode` table

`memory_episode` is the episodic memory layer.

Think of an episode as:

- one summarized chunk of conversation
- for one user
- in one chat
- covering a contiguous block of messages

Main fields:

- `userId`
- `chatId`
- `startMessageId`
- `endMessageId`
- `summaryShort`
- `summaryLong`
- `themeKey`
- `themeLabel`
- `importance`
- `confidence`
- `sourceMessageCount`
- `createdAt`

What each field means:

- `startMessageId` / `endMessageId`: the exact message boundaries that produced this episode
- `summaryShort`: compact summary for retrieval and prompt injection
- `summaryLong`: longer factual summary if needed later
- `themeKey`: normalized machine-friendly topic key
- `themeLabel`: human-readable topic label
- `importance`: how important the segment seems for future recall
- `confidence`: how clear the model thinks the summary/theme are
- `sourceMessageCount`: how many raw messages were compressed into this episode

What this table is for:

- storing a compressed representation of past conversation
- letting the tutor recall prior discussions without replaying full chat logs
- giving retrieval a topic-level unit, not just individual facts

## `memory_item` table

`memory_item` is the semantic memory layer.

If `memory_episode` answers "what happened in that conversation segment?", `memory_item` answers "what durable fact about the student or conversation should be remembered later?"

Main fields:

- `userId`
- `sourceEpisodeId`
- `kind`
- `themeKey`
- `content`
- `dedupeKey`
- `confidence`
- `salience`
- `reinforcementCount`
- `firstSeenAt`
- `lastSeenAt`
- `archivedAt`

What each field means:

- `sourceEpisodeId`: the episode that produced this memory item
- `kind`: the semantic type, like `difficulty` or `misconception`
- `themeKey`: topic grouping
- `content`: the actual memory text
- `dedupeKey`: stable hash used to merge repeated memories
- `confidence`: how reliable the extracted memory seems
- `salience`: how useful or important it is for future recall
- `reinforcementCount`: how many times the same memory was seen again
- `firstSeenAt` / `lastSeenAt`: when it first and last appeared
- `archivedAt`: soft-delete / deactivation field

### How upsert and deduplication work

When the distiller emits memory items, `MemoryConsolidationService` normalizes them:

- invalid `kind` values are rejected
- very short content is rejected
- content is trimmed and capped
- a SHA-1 `dedupeKey` is built from `kind + themeKey + normalized content`

Then:

- if no existing item with the same `(userId, dedupeKey)` exists, a new row is inserted
- if one already exists, it is updated instead of duplicated

On update:

- `reinforcementCount` is incremented
- `lastSeenAt` is refreshed
- `confidence` becomes the max of old/new
- `salience` becomes the max of old/new
- `archivedAt` is cleared

So `memory_item` behaves like reinforced semantic memory, not like an append-only log.

## How long-term memory is retrieved

Long-term retrieval is implemented by `MemoryRetrievalService`.

### Episode retrieval

`getRelevantEpisodes()`:

- loads up to 20 recent episodes for the user
- scores them against the current query
- returns the top matches as formatted strings

Scoring uses:

- token overlap with `themeKey` and `themeLabel`
- token overlap with `summaryShort` and `summaryLong`
- bonus if the episode came from the current chat
- recency bonus
- `importance`
- `confidence`

### Memory item retrieval

`getRelevantMemories()`:

- loads up to 30 active memory items for the user
- ignores archived items
- scores them against the current query
- returns the top matches as formatted strings

Scoring uses:

- token overlap with `themeKey`
- token overlap with `content`
- `salience`
- `confidence`
- `reinforcementCount`
- recency
- a small kind-based boost

Kinds with extra score boost:

- `misconception`
- `difficulty`
- `conversation_callback`
- `goal`
- `topic_interest`

Important detail: retrieval is currently lexical, not vector-based. It uses normalized token overlap plus metadata bonuses.

## Where long-term memory is actually used

Right now, `ExplanationAgent` is the main consumer of long-term memory.

Its flow is:

1. Load recent chat history from `MemoryService`.
2. Treat the last message as the current question.
3. Retrieve:
   - up to 4 relevant `memory_item` summaries
   - up to 2 relevant `memory_episode` summaries
4. Query RAG for additional context chunks.
5. Send all of that into the explanation prompt.

So the explanation model receives:

- short-term conversation context
- student profile
- semantic long-term memories
- episodic long-term memories
- external factual context from RAG

Other agents currently rely only on short-term memory:

- `OrchestratorAgent`
- `SocialAgent`
- `HintAgent`
- `ProfilingAgent`

## Practical mental model

The simplest way to think about the current system is:

- `Message` = raw recent memory
- `Profile` = durable student model
- `memory_checkpoint` = "how far have we already distilled this chat?"
- `memory_episode` = compressed past conversation chunk
- `memory_item` = durable fact worth reusing later

## End-to-end example

Suppose a student has a small exchange about the causes of the French Revolution and shows repeated confusion about economic vs social causes.

What happens:

1. Messages are stored normally in `Message`.
2. After enough new messages accumulate, the worker picks 4 to 8 unprocessed messages.
3. The distiller summarizes that segment into one episode.
4. It may also emit a semantic item like a recurring `difficulty`.
5. The episode is stored in `memory_episode`.
6. The semantic fact is inserted or reinforced in `memory_item`.
7. The checkpoint moves forward to the end of that segment.
8. Later, if the student asks a related question, `ExplanationAgent` can retrieve:
   - the prior episode summary
   - the recurring difficulty memory
9. The tutor can answer in a more personalized way without needing the full old transcript.

## Important current limitations

Based on the current code, these are the main constraints:

- long-term memory is only actively consumed by `ExplanationAgent`
- retrieval is keyword/token based, not embedding based
- consolidation only runs when there are at least 4 unprocessed messages
- each episode is capped at 8 messages
- `memory_item` stores text summaries, not structured embeddings
- memory is appended per chat and retrieved per user

## Bottom line

In this codebase:

- short-term memory is the last few raw `Message` rows, selected per agent
- long-term memory is compressed and persistent
- `Profile` stores a durable student model
- `memory_episode` stores summarized conversation chunks
- `memory_item` stores reusable semantic facts
- `memory_checkpoint` makes the distillation pipeline incremental

That gives the system a layered memory model:

- raw recent context for immediate reasoning
- compact recalled history for older context
- reinforced semantic facts for personalization over time
