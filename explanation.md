# Memory System: Current Implementation

This document describes only the memory features that are already implemented in the backend.

## Overview

The current system has two memory layers:

1. short-term memory, read directly from the `message` table through `MemoryService`;
2. episodic memory, stored as compressed summaries in `memory_episode`.

There is also a `memory_checkpoint` table used by the async consolidation pipeline so the worker knows which messages were already summarized for each chat.

## 1. Short-term memory

Short-term memory is the recent chat history stored in `Message`.

The shared entry point is:

- `src/server/services/MemoryService.ts`

What it does:

- reads the latest messages for a chat;
- orders them by `createdAt DESC, id DESC` in SQL;
- then re-sorts them into chronological order before returning them;
- applies different window sizes depending on the agent.

Current agent windows:

- `ExplanationAgent`: 8 messages
- `OrchestratorAgent`: 10 messages
- `SocialAgent`: 5 messages
- `HintAgent`: 5 messages
- `ProfilingAgent`: 10 messages

This means recent context is already centralized instead of each agent querying `Message` in its own custom way.

## 2. Explanation agent memory usage

`ExplanationAgent` now uses both short-term memory and episodic memory.

Current flow:

1. it loads the profile;
2. it gets recent messages through `MemoryService`;
3. it treats the last recent message as the active student question;
4. it sends the earlier recent messages as conversation context;
5. it asks `MemoryRetrievalService` for up to 2 relevant episodic summaries;
6. it also retrieves RAG chunks;
7. it sends all of that into the explanation prompt.

Relevant files:

- `src/agents/ExplanationAgent.ts`
- `src/server/services/MemoryRetrievalService.ts`
- `src/baml/baml_src/explanation_agent.baml`

Important detail:

- episodic memory is only injected into `ExplanationAgent` right now;
- the other agents still use short-term memory only.

## 3. Episodic memory storage

Episodic memory is stored in `memory_episode`.

Entity:

- `src/db/entities/MemoryEpisode.ts`

Fields currently stored:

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

Meaning:

- one row represents one summarized chunk of a conversation;
- it keeps a short summary for retrieval;
- it also stores a longer summary for richer recall or debugging;
- it keeps a theme and simple scoring metadata.

This is the only implemented long-term memory object so far. There is no `memory_item` or `memory_theme` yet.

## 4. Checkpointing

Checkpointing is stored in `memory_checkpoint`.

Entity:

- `src/db/entities/MemoryCheckpoint.ts`

Fields currently stored:

- `userId`
- `chatId`
- `lastProcessedMessageId`
- `lastProcessedMessageCreatedAt`
- `updatedAt`

Meaning:

- there is at most one checkpoint per chat;
- it marks the latest message already included in episodic memory;
- ordering is based on `createdAt`, with `id` used as the tie-breaker.

This is what makes the consolidation pipeline incremental instead of reprocessing the full chat every time.

## 5. Async consolidation pipeline

Memory consolidation runs asynchronously through the existing BullMQ task queue.

Relevant files:

- `src/server/routers/chat.ts`
- `src/queues/tasks/memory/send-memory-consolidation.ts`
- `src/server/services/MemoryConsolidationService.ts`

Current runtime flow:

1. the student message is stored;
2. the tutor response is generated and stored;
3. after that, the server enqueues a `memory-consolidation` task;
4. the worker loads the checkpoint for that chat;
5. it fetches only messages after the checkpoint;
6. if there are fewer than 4 pending messages, it does nothing;
7. otherwise it takes up to 8 messages;
8. it sends that segment to the BAML memory distiller;
9. it inserts one `memory_episode`;
10. it creates or updates the checkpoint.

Current batching rules:

- minimum pending messages to consolidate: `4`
- maximum messages per episode: `8`

## 6. Memory distillation prompt

The episodic summaries are produced by a single BAML prompt:

- `src/baml/baml_src/memory_distiller.baml`

Input:

- a chronological message segment;
- the profile summary, if one exists.

Output:

- `summary_short`
- `summary_long`
- `theme_key`
- `theme_label`
- `importance`
- `confidence`

Before saving:

- `theme_key` is normalized to ASCII snake_case;
- `theme_label` is trimmed;
- `importance` and `confidence` are clamped to `0..100`.

## 7. Episode retrieval

Episode retrieval is currently heuristic, not embedding-based.

Service:

- `src/server/services/MemoryRetrievalService.ts`

How it works:

- fetches up to 20 recent episodes for the user;
- tokenizes the question, theme fields, and summaries;
- removes a small set of Portuguese stop words;
- scores overlap between the question and episode theme/summary;
- adds small bonuses for same-chat episodes, recency, importance, and confidence;
- returns up to 2 formatted strings.

Returned format:

- `Tema: <themeLabel>. Confiança alta/moderada. Resumo: <summaryShort>`

This keeps the prompt surface small. The explanation model gets summaries, not raw old transcripts.

## 8. Database shape added for memory

The current phase adds:

- `src/db/entities/MemoryEpisode.ts`
- `src/db/entities/MemoryCheckpoint.ts`
- `src/db/migrations/1773840000000-AddMemoryPhase1.ts`

Relationships currently modeled:

- `User -> memoryEpisodes`
- `User -> memoryCheckpoints`
- `Chat -> memoryEpisodes`
- `Chat -> memoryCheckpoint`
- `MemoryEpisode -> user/chat/startMessage/endMessage`
- `MemoryCheckpoint -> user/chat/lastProcessedMessage`

## 9. What is not implemented yet

The following memory features are not implemented yet:

- semantic memory items such as misconceptions, goals, strengths, or preferences in a dedicated `memory_item` table;
- theme grouping in a `memory_theme` table;
- embedding-based memory retrieval;
- long-term memory injection for agents other than `ExplanationAgent`;
- a single `getContext()` method that returns all memory layers together;
- recency decay or reinforcement scoring beyond the current simple heuristics.

## 10. Current practical behavior

In practice, memory currently behaves like this:

- all major agents already use centralized recent-message memory;
- `ExplanationAgent` additionally gets up to 2 retrieved episodic summaries;
- episodic summaries are created asynchronously after chat responses are stored;
- old chat content is not replayed in full, only summarized and selectively recalled.

That is the current implemented state of memory in this codebase.
