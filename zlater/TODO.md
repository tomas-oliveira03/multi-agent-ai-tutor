# Memory TODO

This file lists the main work needed for the memory system to reach its full potential.

## Priority 1: Make Memory Safe and Reliable

- Serialize memory consolidation per chat.
- Add queue deduplication or a per-chat job id for `memory-consolidation`.
- Prevent duplicate episode creation when two jobs read the same checkpoint at the same time.
- Make consolidation idempotent so retries do not create inconsistent state.
- Add tests for checkpoint progression, retries, and concurrent consolidation.

Why this matters:
Right now the overall design is good, but concurrent jobs can still produce duplicate or inconsistent long-term memory.

## Priority 2: Let Memory Age, Change, and Be Corrected

- Add a real memory lifecycle for `memory_item`.
- Archive or decay stale memories instead of keeping them active forever.
- Detect contradictions such as old difficulties that no longer apply.
- Let repeated evidence strengthen a memory, but let newer evidence weaken or replace it when needed.
- Add rules for when a misconception should be resolved or archived.

Why this matters:
The current system remembers, but it does not really forget or revise.

## Priority 3: Improve Retrieval Quality

- Replace or complement lexical token matching with semantic retrieval.
- Consider embedding-based retrieval for `memory_episode` and `memory_item`.
- Improve query handling for vague follow-ups like "can you explain that better?".
- Search beyond only the most recent episodes/items when needed.
- Add ranking tests using realistic student questions and follow-ups.

Why this matters:
The explanation agent already consumes memory correctly, but retrieval can miss relevant memories if wording changes.

## Priority 4: Strengthen Dedupe and Canonicalization

- Reduce dependence on LLM-generated `themeKey` for deduping.
- Add better canonicalization for topic naming.
- Merge semantically equivalent memory items even if phrased slightly differently.
- Review whether dedupe should be based more on item meaning and kind than on theme label variation.

Why this matters:
Repeated facts may currently fragment into separate memories instead of reinforcing one shared memory.

## Priority 5: Align Prompting With Actual Context

- Make prompt wording match the real history window the agent receives.
- Decide whether the explanation agent should keep a larger short-term window, a rolling summary, or both.
- Improve continuity for Socratic flows so the agent does not lose track in longer chats.
- Add guardrails for conflicts between profile memory and episodic memory.

Why this matters:
The prompts assume more continuity than the services always provide.

## Priority 6: Add Better Observability

- Log consolidation inputs and outputs at a safe summary level.
- Track how often memories are retrieved and actually useful.
- Track memory hit rate, retrieval score distribution, and consolidation failures.
- Add debug tooling to inspect why a given memory was retrieved for a question.

Why this matters:
It is hard to improve memory quality if you cannot observe what was stored and why it was selected.

## Priority 7: Improve Product Behavior

- Decide which agents should read long-term memory besides `ExplanationAgent`.
- Consider whether `HintAgent`, `GraderAgent`, or `OrchestratorAgent` should use selected memory too.
- Define clear rules for what belongs in profile memory versus episodic/semantic memory.
- Add evaluation scenarios for personalization, continuity, and non-repetition.

Why this matters:
The architecture is already strong enough to support broader personalization, but the project is only using part of that value today.

## Bottom Line

The current memory system is already a strong base:

- short-term memory exists;
- profile memory exists;
- episodic memory exists;
- semantic memory exists;
- the explanation agent already consumes both profile and retrieved memory.

To reach full potential, the biggest missing pieces are:

- concurrency safety,
- memory lifecycle,
- better retrieval,
- stronger testing and observability.
